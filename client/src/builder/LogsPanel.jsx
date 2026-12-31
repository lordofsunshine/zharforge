import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Terminal, X } from 'lucide-react';
import { useToast } from '../context/ToastContext.jsx';
import { formatClock } from '../lib/utils.js';

export function LogsPanel({ logs, open, onClose }) {
  const scrollRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const { push } = useToast();

  useEffect(() => {
    if (!open) return;
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [logs, open]);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!open) return null;

  const copyLogs = async () => {
    if (logs.length === 0) return;
    const text = logs.map((entry) => `${formatClock(entry.ts)} [${entry.level.toUpperCase()}] ${entry.message}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      push('Could not copy logs. Your browser blocked clipboard access.', 'error');
    }
  };

  return (
    <section className="logs-panel" aria-label="Live logs">
      <header className="logs-head">
        <div className="logs-title">
          <span className="logs-title-icon"><Terminal size={16} /></span>
          <strong>Live logs</strong>
          <span className="count-badge">{logs.length}</span>
        </div>
        <div className="logs-actions">
          <button type="button" className={`icon-btn icon-btn-sm${copied ? ' is-copied' : ''}`} onClick={copyLogs} disabled={logs.length === 0} title="Copy logs" aria-label="Copy logs">
            {copied ? <Check size={15} /> : <Copy size={15} />}
          </button>
          <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} title="Close logs" aria-label="Close logs">
            <X size={16} />
          </button>
        </div>
      </header>
      <div className="logs-body" ref={scrollRef}>
        {logs.length === 0 ? (
          <div className="logs-empty">
            <span className="logs-empty-dot" />
            No logs yet. Start the bot to see connection and activity messages here.
          </div>
        ) : (
          logs.map((entry) => (
            <div key={entry.id} className={`log-line log-${entry.level}`}>
              <span className="log-time">{formatClock(entry.ts)}</span>
              <span className="log-level">{entry.level === 'success' ? 'OK' : entry.level.toUpperCase()}</span>
              <span className="log-message">{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
