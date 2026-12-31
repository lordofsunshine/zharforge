import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Bot,
  ExternalLink,
  Eye,
  EyeOff,
  LockKeyhole,
  Plus,
  ShieldCheck,
  Trash2,
  Workflow,
  Zap
} from 'lucide-react';
import { AppShell } from '../components/AppShell.jsx';
import { Modal } from '../components/Modal.jsx';
import { StatusPill } from '../components/StatusPill.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { useBusy } from '../lib/useBusy.js';
import { botAvatarUrl, timeAgo } from '../lib/utils.js';

function CreateBotModal({ open, onClose, onCreated, policy }) {
  const [name, setName] = useState('');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [submitting, beginSubmitting, endSubmitting, resetSubmitting] = useBusy(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setToken('');
      setShowToken(false);
      resetSubmitting();
      setError('');
    }
  }, [open, resetSubmitting]);

  const handleClose = () => {
    if (!submitting) onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!name.trim()) {
      setError('Give your bot a name so you can find it later.');
      return;
    }
    if (!token.trim()) {
      setError('Paste your Discord bot token to continue.');
      return;
    }
    if (!beginSubmitting()) return;
    setError('');
    try {
      const data = await api('/api/bots', {
        method: 'POST',
        body: { name: name.trim(), token: token.trim() }
      });
      setToken('');
      await endSubmitting();
      onCreated(data.bot);
    } catch (err) {
      await endSubmitting();
      setError(err.message || 'Could not create the bot.');
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title="Create a new bot" subtitle="New bot" size="md" closeOnBackdrop={!submitting}>
      <form className="form-stack" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="bot-name">Bot name</label>
          <input
            id="bot-name"
            className="input"
            type="text"
            placeholder="My Helper"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={48}
            autoFocus
            autoComplete="off"
            disabled={submitting}
          />
          <span className="field-hint">You can rename it later.</span>
        </div>

        <div className="field">
          <div className="field-label-row">
            <label htmlFor="bot-token">Bot token</label>
            <a className="inline-link" href="https://discord.com/developers/applications" target="_blank" rel="noreferrer">
              Open Developer Portal <ExternalLink size={13} />
            </a>
          </div>
          <div className="input-with-action">
            <input
              id="bot-token"
              className="input input-mono"
              type={showToken ? 'text' : 'password'}
              placeholder="Paste your bot token"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              autoComplete="new-password"
              spellCheck={false}
              disabled={submitting}
            />
            <button
              type="button"
              className="input-action"
              onClick={() => setShowToken((value) => !value)}
              aria-label={showToken ? 'Hide token' : 'Show token'}
              tabIndex={-1}
            >
              {showToken ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <span className="field-hint">We log in with this token once to verify it before saving.</span>
        </div>

        <div className="info-box">
          <ShieldCheck size={18} />
          <div>
            <strong>Where to find your token</strong>
            <ol>
              <li>Open your application in the Discord Developer Portal.</li>
              <li>Go to <b>Bot</b>, then click <b>Reset Token</b> and copy it.</li>
              <li>Paste it above. Tokens are encrypted before they touch the database.</li>
            </ol>
          </div>
        </div>

        {policy.restrictedMode && (
          <div className="soft-banner">
            <AlertCircle size={16} />
            <span>Restricted mode is enabled. Bots stop automatically after {policy.restrictedRunMinutes || 15} minutes per session. Users can start another test session at any time.</span>
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={17} />
            <span>{error}</span>
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={handleClose} disabled={submitting}>Cancel</button>
          <button type="submit" className={`btn btn-primary${submitting ? ' is-busy' : ''}`} disabled={submitting}>
            {submitting ? <><span className="spinner spinner-sm" /> Verifying token…</> : 'Verify & create bot'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteBotModal({ bot, onClose, onConfirm, deleting }) {
  return (
    <Modal open={Boolean(bot)} onClose={() => !deleting && onClose()} title="Delete this bot?" subtitle="Careful" size="sm" closeOnBackdrop={!deleting}>
      {bot && (
        <div className="form-stack">
          <p className="modal-text">
            <strong>{bot.name}</strong> will be stopped and removed together with its flows and uploaded files. This cannot be undone.
          </p>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={deleting}>Cancel</button>
            <button type="button" className={`btn btn-danger${deleting ? ' is-busy' : ''}`} onClick={onConfirm} disabled={deleting}>
              {deleting ? <><span className="spinner spinner-sm" /> Deleting…</> : <><Trash2 size={16} /> Delete bot</>}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function BotSkeleton() {
  return (
    <div className="bot-card bot-card-skeleton" aria-hidden="true">
      <div className="skeleton skeleton-avatar" />
      <div className="skeleton skeleton-line skeleton-w60" />
      <div className="skeleton skeleton-line skeleton-w40" />
      <div className="skeleton skeleton-line skeleton-w80" />
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { push } = useToast();
  const [bots, setBots] = useState([]);
  const [limits, setLimits] = useState({ maxBotsPerUser: 3, maxFlowsPerBot: 100 });
  const [policy, setPolicy] = useState({ restrictedMode: false, restrictedRunMinutes: 15 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, beginDeleting, endDeleting] = useBusy(false);

  const load = useCallback(async () => {
    try {
      const data = await api('/api/bots');
      setBots(data.bots);
      if (data.limits) setLimits(data.limits);
      if (data.policy) setPolicy(data.policy);
      setError('');
    } catch (err) {
      if (err.status === 401) {
        navigate('/', { replace: true, viewTransition: true });
        return;
      }
      setError(err.message || 'Could not load your bots.');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    let cancelled = false;
    const refreshStatus = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const result = await api('/api/bots/status');
        if (cancelled) return;
        const statuses = new Map(result.bots.map((bot) => [bot.id, bot]));
        setBots((current) => current.map((bot) => {
          const fresh = statuses.get(bot.id);
          return fresh ? { ...bot, runtime: { ...bot.runtime, ...fresh.runtime }, lastError: fresh.lastError } : bot;
        }));
      } catch (error) {
        if (error.status === 401) navigate('/', { replace: true, viewTransition: true });
      }
    };
    load();
    const timer = window.setInterval(refreshStatus, 5000);
    document.addEventListener('visibilitychange', refreshStatus);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshStatus);
    };
  }, [load, navigate]);

  const handleCreated = (bot) => {
    setCreateOpen(false);
    push(`"${bot.name}" is ready to build.`, 'success');
    navigate(`/app/bots/${bot.id}`, { viewTransition: true });
  };

  const handleDelete = async () => {
    if (!deleteTarget || !beginDeleting()) return;
    try {
      await api(`/api/bots/${deleteTarget.id}`, { method: 'DELETE' });
      await endDeleting();
      setBots((items) => items.filter((item) => item.id !== deleteTarget.id));
      push(`"${deleteTarget.name}" was deleted.`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      await endDeleting();
      push(err.message || 'Could not delete the bot.', 'error');
    }
  };

  const runningCount = bots.filter((bot) => bot.runtime.status === 'running').length;
  const attentionCount = bots.filter((bot) => bot.runtime.status === 'error').length;
  const limitReached = !loading && bots.length >= limits.maxBotsPerUser;
  const limitMessage = `You can have up to ${limits.maxBotsPerUser} bots. Delete one to add another.`;

  return (
    <AppShell onCreate={() => setCreateOpen(true)} createDisabled={limitReached}>
      <div className="page page-dashboard">
        <header className="page-head">
          <div>
            <h1>Your bots</h1>
            <p>Connect a token, shape the flows, and bring your bot online.</p>
          </div>
          <div className="page-head-actions">
            {limitReached && <span className="limit-hint">{bots.length} / {limits.maxBotsPerUser} bots</span>}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setCreateOpen(true)}
              disabled={limitReached}
              title={limitReached ? limitMessage : undefined}
            >
              <Plus size={18} /> New bot
            </button>
          </div>
        </header>

        <div className="stats-row">
          <div className="stat-card">
            <span className="stat-icon"><Bot size={19} /></span>
            <div>
              <span className="stat-label">Total bots</span>
              <strong>{loading ? '—' : bots.length}</strong>
            </div>
          </div>
          <div className="stat-card">
            <span className="stat-icon stat-icon-green"><Activity size={19} /></span>
            <div>
              <span className="stat-label">Running now</span>
              <strong>{loading ? '—' : runningCount}</strong>
            </div>
          </div>
          <div className="stat-card">
            <span className={`stat-icon${attentionCount ? ' stat-icon-red' : ''}`}><AlertTriangle size={19} /></span>
            <div>
              <span className="stat-label">Needs attention</span>
              <strong>{loading ? '—' : attentionCount}</strong>
            </div>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={17} />
            <span>{error}</span>
          </div>
        )}

        {limitReached && (
          <div className="soft-banner">
            <AlertCircle size={16} />
            <span>{limitMessage}</span>
          </div>
        )}

        {loading ? (
          <div className="bots-grid">
            <BotSkeleton />
            <BotSkeleton />
            <BotSkeleton />
          </div>
        ) : bots.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Bot size={30} /></div>
            <h2>No bots yet</h2>
            <p>Connect your first Discord bot token and build something useful in minutes. No code required.</p>
            <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
              <Plus size={18} /> Create your first bot
            </button>
            <span className="empty-hint"><LockKeyhole size={14} /> Tokens are verified and encrypted before they are saved.</span>
          </div>
        ) : (
          <div className="bots-grid">
            {bots.map((bot) => {
              const activeFlows = bot.flows.filter((flow) => flow.enabled).length;
              return (
                <article key={bot.id} className="bot-card">
                  <div className="bot-card-top">
                    <div className="bot-avatar-wrap">
                      <img className="avatar avatar-lg" src={botAvatarUrl(bot, 128)} alt="" />
                      <span className={`avatar-status avatar-status-${bot.runtime.status}`} />
                    </div>
                    <StatusPill status={bot.runtime.status} />
                  </div>

                  <div className="bot-card-title">
                    <h3>{bot.name}</h3>
                    <span>@{bot.botUsername}</span>
                  </div>

                  <div className="bot-card-meta">
                    <span><Workflow size={14} /> {bot.flows.length} {bot.flows.length === 1 ? 'flow' : 'flows'}</span>
                    <span><Zap size={14} /> {activeFlows} active</span>
                  </div>

                  {bot.runtime.status === 'error' && bot.runtime.error && (
                    <div className="bot-card-error">
                      <AlertCircle size={14} />
                      <span>{bot.runtime.error}</span>
                    </div>
                  )}

                  <div className="bot-card-foot">
                    <span className="bot-updated">Updated {timeAgo(bot.updatedAt)}</span>
                    <div className="bot-card-actions">
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        title="Delete bot"
                        aria-label={`Delete ${bot.name}`}
                        onClick={() => setDeleteTarget(bot)}
                      >
                        <Trash2 size={17} />
                      </button>
                      <Link to={`/app/bots/${bot.id}`} viewTransition className="btn btn-secondary btn-sm">
                        Open builder <ArrowUpRight size={15} />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <CreateBotModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={handleCreated} policy={policy} />
      <DeleteBotModal
        bot={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        deleting={deleting}
      />
    </AppShell>
  );
}
