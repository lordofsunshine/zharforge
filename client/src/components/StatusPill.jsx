const LABELS = {
  running: 'Running',
  starting: 'Starting',
  stopping: 'Stopping',
  stopped: 'Stopped',
  error: 'Error'
};

export function StatusPill({ status = 'stopped', size = 'md' }) {
  const safe = LABELS[status] ? status : 'stopped';
  return (
    <span className={`status-pill status-${safe} status-${size}`}>
      <span className="status-pill-dot" />
      {LABELS[safe]}
    </span>
  );
}
