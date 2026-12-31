import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  ChevronRight,
  Clock,
  Gauge,
  RefreshCw,
  Server,
  Terminal,
  Users
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useBusy } from '../lib/useBusy.js';

const numberFormat = new Intl.NumberFormat('en-US');

const TABS = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'commands', label: 'Commands', icon: Terminal },
  { id: 'servers', label: 'Servers', icon: Server },
  { id: 'latency', label: 'Latency', icon: Gauge }
];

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

function formatJoined(value) {
  if (!value) return 'Unknown';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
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
    ? `${coords[0].x.toFixed(1)},${height - padY} ${polyline} ${coords[coords.length - 1].x.toFixed(1)},${height - padY}`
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

function ServerAvatar({ server }) {
  const [failed, setFailed] = useState(false);
  const src = server.iconUrl || (server.icon && server.id ? `https://cdn.discordapp.com/icons/${server.id}/${server.icon}.png?size=128` : '');
  const initial = (server.name || 'S').charAt(0).toUpperCase();
  return (
    <span className="analytics-server-avatar">
      {src && !failed ? (
        <img src={src} alt="" onError={() => setFailed(true)} />
      ) : (
        <span>{initial}</span>
      )}
    </span>
  );
}

export function AnalyticsPanel({ botId, runtime }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [range, setRange] = useState(24);
  const [tab, setTab] = useState('overview');
  const [refreshing, beginRefreshing, endRefreshing] = useBusy(false);
  const requestRef = useRef(0);

  const load = useCallback(async ({ silent = false } = {}) => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    const busy = !silent && beginRefreshing();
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
        if (busy) await endRefreshing();
      } else if (busy) {
        endRefreshing();
      }
    }
  }, [botId, beginRefreshing, endRefreshing]);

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
        <button type="button" className={`btn btn-secondary btn-sm${refreshing ? ' is-busy' : ''}`} onClick={() => load()} disabled={refreshing}>Try again</button>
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
  const servers = data.servers || { total: 0, totalMembers: 0, recent: [] };
  const recentServers = servers.recent || [];
  const rangeLabel = `${range}h`;

  const renderCommandActivity = () => (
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
  );

  const renderCommandBreakdown = (limit = 10) => (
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
          {topCommands.slice(0, limit).map((item, index) => {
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
          {topCommands.length > limit && (
            <p className="analytics-breakdown-more">Showing top {limit} of {topCommands.length} tracked commands.</p>
          )}
        </div>
      )}
    </section>
  );

  const renderServersList = (limit = recentServers.length) => (
    <div className="analytics-server-list">
      {recentServers.slice(0, limit).map((server) => (
        <div className="analytics-server-row" key={server.id}>
          <ServerAvatar server={server} />
          <div className="analytics-server-main">
            <strong>{server.name || 'Unnamed server'}</strong>
            <span>Joined {formatJoined(server.joinedAt)}</span>
          </div>
          <span className="analytics-server-members">
            <Users size={14} /> {formatNumber(server.memberCount)} <small>{Number(server.memberCount) === 1 ? 'member' : 'members'}</small>
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <div className="analytics">
      <div className="analytics-head">
        <div>
          <h1>Analytics</h1>
          <p>Uptime, latency, command usage, and connected servers for this bot.</p>
        </div>
        <div className="analytics-head-actions">
          {tab !== 'servers' && (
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
          )}
          <button
            type="button"
            className={`icon-btn icon-btn-sm${refreshing ? ' is-busy' : ''}`}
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

      <div className="analytics-tabs" role="tablist" aria-label="Analytics sections">
        {TABS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`analytics-tab${tab === item.id ? ' active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              <Icon size={15} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <>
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
              <small>{formatNumber(rangeCommands)} in the last {rangeLabel}</small>
            </div>
          </div>

          <div className="analytics-overview-grid">
            <section className="analytics-card analytics-quick-card">
              <header className="analytics-card-head">
                <div>
                  <h2><Terminal size={16} /> Commands</h2>
                  <p>{formatNumber(rangeCommands)} runs in the last {rangeLabel}</p>
                </div>
              </header>
              {topCommands.length === 0 ? (
                <div className="analytics-empty analytics-empty-sm">
                  <Terminal size={18} />
                  <span>Nothing tracked yet.</span>
                </div>
              ) : (
                <div className="analytics-breakdown">
                  {topCommands.slice(0, 3).map((item, index) => (
                    <div className="analytics-breakdown-row" key={item.label}>
                      <div className="analytics-breakdown-top">
                        <span className="analytics-breakdown-label">
                          <span className={`analytics-rank${index === 0 ? ' is-top' : ''}`}>{index + 1}</span>
                          <code>{item.label}</code>
                        </span>
                        <span className="analytics-breakdown-value">{formatNumber(item.count)}</span>
                      </div>
                      <div className="analytics-breakdown-track">
                        <span style={{ width: `${Math.max(3, Math.round((item.count / maxCommandCount) * 100))}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <button type="button" className="analytics-link-btn" onClick={() => setTab('commands')}>
                Open commands <ChevronRight size={14} />
              </button>
            </section>

            <section className="analytics-card analytics-quick-card">
              <header className="analytics-card-head">
                <div>
                  <h2><Server size={16} /> Servers</h2>
                  <p>{formatNumber(servers.total)} {Number(servers.total) === 1 ? 'server' : 'servers'} · {formatNumber(servers.totalMembers)} members</p>
                </div>
              </header>
              {recentServers.length === 0 ? (
                <div className="analytics-empty analytics-empty-sm">
                  <Server size={18} />
                  <span>No servers reported yet.</span>
                </div>
              ) : (
                renderServersList(3)
              )}
              <button type="button" className="analytics-link-btn" onClick={() => setTab('servers')}>
                Open servers <ChevronRight size={14} />
              </button>
            </section>

            <section className="analytics-card analytics-quick-card">
              <header className="analytics-card-head">
                <div>
                  <h2><Gauge size={16} /> Latency</h2>
                  <p>Average over the last {rangeLabel}</p>
                </div>
                <span className="analytics-card-total">{rangePing === null ? 'No data' : `${rangePing} ms avg`}</span>
              </header>
              <div className="analytics-quick-metrics">
                <div>
                  <span>Current</span>
                  <strong>{currentPing === null ? '—' : `${currentPing} ms`}</strong>
                </div>
                <div>
                  <span>All time</span>
                  <strong>{data.averagePing === null ? '—' : `${data.averagePing} ms`}</strong>
                </div>
              </div>
              <button type="button" className="analytics-link-btn" onClick={() => setTab('latency')}>
                Open latency <ChevronRight size={14} />
              </button>
            </section>
          </div>
        </>
      )}

      {tab === 'commands' && (
        <div className="analytics-grid">
          {renderCommandActivity()}
          {renderCommandBreakdown(10)}
        </div>
      )}

      {tab === 'servers' && (
        <>
          <div className="analytics-stats analytics-stats-two">
            <div className="analytics-stat">
              <span className="analytics-stat-label"><Server size={14} /> Connected servers</span>
              <strong>{formatNumber(servers.total)}</strong>
              <small>Servers the bot is in right now</small>
            </div>
            <div className="analytics-stat">
              <span className="analytics-stat-label"><Users size={14} /> Total members</span>
              <strong>{formatNumber(servers.totalMembers)}</strong>
              <small>Combined member count across servers</small>
            </div>
          </div>

          <section className="analytics-card">
            <header className="analytics-card-head">
              <div>
                <h2><Server size={16} /> Recent servers</h2>
                <p>The last 5 servers the bot joined or reported.</p>
              </div>
              <span className="analytics-card-total">{recentServers.length} shown</span>
            </header>
            {recentServers.length === 0 ? (
              <div className="analytics-empty">
                <Server size={20} />
                <span>No servers reported yet. Start the bot and add it to a Discord server.</span>
              </div>
            ) : (
              renderServersList()
            )}
            <p className="analytics-footnote">Member counts refresh while the bot is connected to Discord.</p>
          </section>
        </>
      )}

      {tab === 'latency' && (
        <>
          <div className="analytics-stats analytics-stats-two">
            <div className="analytics-stat">
              <span className="analytics-stat-label"><Activity size={14} /> Average ping ({rangeLabel})</span>
              <strong>{rangePing === null ? '—' : `${rangePing} ms`}</strong>
              <small>{pingValid.length} hourly {pingValid.length === 1 ? 'sample' : 'samples'}</small>
            </div>
            <div className="analytics-stat">
              <span className="analytics-stat-label"><Gauge size={14} /> Current ping</span>
              <strong>{currentPing === null ? '—' : `${currentPing} ms`}</strong>
              <small>{currentPing === null ? 'Bot is not connected' : 'Live gateway latency'}</small>
            </div>
          </div>
          <section className="analytics-card analytics-card-wide">
            <header className="analytics-card-head">
              <div>
                <h2><Activity size={16} /> Average ping</h2>
                <p>Hourly gateway latency in milliseconds.</p>
              </div>
              <span className="analytics-card-total">{rangePing === null ? 'No data' : `${rangePing} ms avg`}</span>
            </header>
            <PingChart points={visible} />
          </section>
        </>
      )}
    </div>
  );
}
