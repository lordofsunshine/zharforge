import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, BarChart3, Clock, Gauge, RefreshCw, Terminal } from 'lucide-react';
import { api } from '../lib/api.js';

const numberFormat = new Intl.NumberFormat('en-US');

function formatNumber(value) {
  return numberFormat.format(Number(value) || 0);
}

function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (seconds === 0) return '0m';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${rest}s`;
  return `${rest}s`;
}

function hourLabel(ms) {
  return new Date(ms).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function fullLabel(ms) {
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

function PingChart({ points }) {
  const width = 600;
  const height = 180;
  const padX = 14;
  const padY = 18;
  const valid = points.filter((point) => point.averagePing !== null);
  if (valid.length === 0) {
    return (
      <div className="analytics-empty">
        <Gauge size={20} />
        <span>No ping samples yet. Data appears after the bot connects to Discord.</span>
      </div>
    );
  }
  const maxValue = Math.max(10, ...valid.map((point) => point.averagePing));
  const ceiling = Math.ceil((maxValue * 1.2) / 10) * 10;
  const stepX = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0;
  const plotHeight = height - padY * 2;
  const coords = [];
  points.forEach((point, index) => {
    if (point.averagePing === null) return;
    const x = padX + index * stepX;
    const y = padY + plotHeight * (1 - point.averagePing / ceiling);
    coords.push({ x, y, value: point.averagePing, label: fullLabel(point.hour) });
  });
  const polyline = coords.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
  const area = coords.length > 1
    ? `${padX + (coords[0].x - padX).toFixed(1)},${height - padY} ${polyline} ${coords[coords.length - 1].x.toFixed(1)},${height - padY}`
    : '';
  return (
    <div className="analytics-ping-chart">
      <div className="analytics-ping-scale">
        <span>{ceiling} ms</span>
        <span>{Math.round(ceiling / 2)} ms</span>
        <span>0 ms</span>
      </div>
      <div className="analytics-ping-plot">
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Average ping over time">
          <line x1={padX} y1={padY} x2={width - padX} y2={padY} className="analytics-grid-line" />
          <line x1={padX} y1={padY + plotHeight / 2} x2={width - padX} y2={padY + plotHeight / 2} className="analytics-grid-line" />
          <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} className="analytics-grid-line" />
          {area && <polygon points={area} className="analytics-ping-area" />}
          {coords.length > 1 && <polyline points={polyline} className="analytics-ping-line" />}
          {coords.map((point) => (
            <circle key={`${point.label}-${point.x}`} cx={point.x} cy={point.y} r="3" className="analytics-ping-dot">
              <title>{`${point.label}: ${point.value} ms`}</title>
            </circle>
          ))}
        </svg>
      </div>
    </div>
  );
}

export function AnalyticsPanel({ botId, runtime }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [range, setRange] = useState(24);
  const [refreshing, setRefreshing] = useState(false);
  const requestRef = useRef(0);

  const load = useCallback(async ({ silent = false } = {}) => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    if (!silent) setRefreshing(true);
    try {
      const result = await api(`/api/bots/${botId}/analytics`);
      if (requestRef.current !== requestId) return;
      setData(result.analytics);
      setError('');
    } catch (err) {
      if (requestRef.current !== requestId) return;
      setError(err.message || 'Could not load analytics.');
    } finally {
      if (requestRef.current === requestId) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [botId]);

  useEffect(() => {
    setLoading(true);
    setData(null);
    const poll = () => {
      if (document.visibilityState === 'visible') load({ silent: true });
    };
    poll();
    const timer = window.setInterval(poll, 30000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [load, runtime?.status]);

  const visible = useMemo(() => {
    if (!data?.hourly) return [];
    return data.hourly.slice(-range);
  }, [data, range]);

  const rangeCommands = useMemo(() => visible.reduce((sum, point) => sum + (point.commands || 0), 0), [visible]);
  const maxCommands = useMemo(() => Math.max(1, ...visible.map((point) => point.commands || 0)), [visible]);
  const axisPoints = useMemo(() => {
    if (visible.length === 0) return [];
    const indexes = [0, Math.floor(visible.length / 3), Math.floor((visible.length * 2) / 3), visible.length - 1];
    return [...new Set(indexes)].map((index) => visible[index]);
  }, [visible]);

  if (loading && !data) {
    return (
      <div className="analytics-loading">
        <span className="spinner" />
        <span>Loading analytics…</span>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="analytics-error" role="alert">
        <Activity size={20} />
        <div>
          <strong>Analytics unavailable</strong>
          <p>{error}</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => load()}>Try again</button>
      </div>
    );
  }

  if (!data) return null;

  const topCommands = data.commands || [];
  const maxCommandCount = Math.max(1, ...topCommands.map((item) => item.count));
  const pingValid = visible.filter((point) => point.averagePing !== null);
  const rangePing = pingValid.length > 0
    ? Math.round(pingValid.reduce((sum, point) => sum + point.averagePing, 0) / pingValid.length)
    : null;
  const currentPing = runtime?.status === 'running' ? data.currentPing : null;

  return (
    <div className="analytics">
      <div className="analytics-head">
        <div>
          <h1>Analytics</h1>
          <p>Uptime, latency, and command usage for this bot.</p>
        </div>
        <div className="analytics-head-actions">
          <div className="analytics-range" role="group" aria-label="Time range">
            <button
              type="button"
              className={`analytics-range-btn${range === 24 ? ' active' : ''}`}
              onClick={() => setRange(24)}
            >
              24h
            </button>
            <button
              type="button"
              className={`analytics-range-btn${range === 48 ? ' active' : ''}`}
              onClick={() => setRange(48)}
            >
              48h
            </button>
          </div>
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={() => load()}
            disabled={refreshing}
            title="Refresh analytics"
            aria-label="Refresh analytics"
          >
            <RefreshCw size={15} className={refreshing ? 'analytics-spin' : undefined} />
          </button>
        </div>
      </div>

      {error && (
        <div className="analytics-error analytics-error-inline" role="alert">
          <Activity size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="analytics-stats">
        <div className="analytics-stat">
          <span className="analytics-stat-label"><Clock size={14} /> Uptime</span>
          <strong>{formatDuration(data.liveUptimeSeconds)}</strong>
          <small>Total connected time</small>
        </div>
        <div className="analytics-stat">
          <span className="analytics-stat-label"><Activity size={14} /> Average ping</span>
          <strong>{data.averagePing === null ? '—' : `${data.averagePing} ms`}</strong>
          <small>Across all sessions</small>
        </div>
        <div className="analytics-stat">
          <span className="analytics-stat-label"><Gauge size={14} /> Current ping</span>
          <strong>{currentPing === null ? '—' : `${currentPing} ms`}</strong>
          <small>{currentPing === null ? 'Bot is not connected' : 'Live gateway latency'}</small>
        </div>
        <div className="analytics-stat">
          <span className="analytics-stat-label"><Terminal size={14} /> Commands executed</span>
          <strong>{formatNumber(data.commandsTotal)}</strong>
          <small>{formatNumber(rangeCommands)} in the last {range}h</small>
        </div>
      </div>

      <div className="analytics-grid">
        <section className="analytics-card analytics-card-wide">
          <header className="analytics-card-head">
            <div>
              <h2><BarChart3 size={16} /> Command activity</h2>
              <p>Flows triggered per hour over the selected range.</p>
            </div>
            <span className="analytics-card-total">{formatNumber(rangeCommands)} total</span>
          </header>
          {rangeCommands === 0 ? (
            <div className="analytics-empty">
              <BarChart3 size={20} />
              <span>No commands executed in this period yet.</span>
            </div>
          ) : (
            <>
              <div className="analytics-bars" role="img" aria-label={`Command activity for the last ${range} hours`}>
                {visible.map((point) => {
                  const percent = point.commands > 0 ? Math.max(4, Math.round((point.commands / maxCommands) * 100)) : 0;
                  return (
                    <div className="analytics-bar-col" key={point.hour}>
                      <div
                        className={`analytics-bar${point.commands > 0 ? ' has-value' : ''}`}
                        style={{ height: `${percent}%` }}
                      >
                        <span className="analytics-bar-tip">{`${fullLabel(point.hour)} · ${formatNumber(point.commands)} commands`}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="analytics-axis">
                {axisPoints.map((point, index) => (
                  <span key={point.hour} className={index === 0 ? 'is-start' : index === axisPoints.length - 1 ? 'is-end' : undefined}>
                    {hourLabel(point.hour)}
                  </span>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="analytics-card">
          <header className="analytics-card-head">
            <div>
              <h2><Activity size={16} /> Average ping</h2>
              <p>Hourly gateway latency in milliseconds.</p>
            </div>
            <span className="analytics-card-total">{rangePing === null ? 'No data' : `${rangePing} ms avg`}</span>
          </header>
          <PingChart points={visible} />
        </section>

        <section className="analytics-card">
          <header className="analytics-card-head">
            <div>
              <h2><Terminal size={16} /> Command breakdown</h2>
              <p>Which commands and triggers ran most often.</p>
            </div>
            <span className="analytics-card-total">{formatNumber(data.commandsTotal)} all time</span>
          </header>
          {topCommands.length === 0 ? (
            <div className="analytics-empty">
              <Terminal size={20} />
              <span>No command executions recorded yet. Run a slash command, keyword reply, or welcome flow in Discord.</span>
            </div>
          ) : (
            <div className="analytics-breakdown">
              {topCommands.slice(0, 10).map((item, index) => {
                const share = data.commandsTotal > 0 ? Math.round((item.count / data.commandsTotal) * 100) : 0;
                return (
                  <div className="analytics-breakdown-row" key={item.label} title={`${item.label}: ${formatNumber(item.count)} executions`}>
                    <div className="analytics-breakdown-top">
                      <span className="analytics-breakdown-label">
                        <span className={`analytics-rank${index === 0 ? ' is-top' : ''}`}>{index + 1}</span>
                        <code>{item.label}</code>
                      </span>
                      <span className="analytics-breakdown-value">
                        {formatNumber(item.count)} <small>{share}%</small>
                      </span>
                    </div>
                    <div className="analytics-breakdown-track">
                      <span style={{ width: `${Math.max(3, Math.round((item.count / maxCommandCount) * 100))}%` }} />
                    </div>
                  </div>
                );
              })}
              {topCommands.length > 10 && (
                <p className="analytics-breakdown-more">Showing top 10 of {topCommands.length} tracked commands.</p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
