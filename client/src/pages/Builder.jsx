import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  ChevronDown,
  Copy,
  Download,
  Hash,
  Play,
  Plus,
  Save,
  Settings,
  Square,
  Terminal,
  Trash2,
  Upload,
  UserPlus
} from 'lucide-react';
import { Logo } from '../components/Logo.jsx';
import { Modal } from '../components/Modal.jsx';
import { LogsPanel } from '../builder/LogsPanel.jsx';
import { SettingsPanel } from '../builder/SettingsPanel.jsx';
import { AnalyticsPanel } from '../builder/AnalyticsPanel.jsx';
import { FlowEditor } from '../builder/FlowEditor.jsx';
import { MessagePreview } from '../builder/MessagePreview.jsx';
import { TRIGGER_OPTIONS, createEmptyFlow } from '../builder/constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { botAvatarUrl, displayName, triggerSummary } from '../lib/utils.js';

const TRIGGER_ICONS = {
  command: Terminal,
  keyword: Hash,
  welcome: UserPlus
};

function normalizeUploads(list) {
  return Object.fromEntries((list || []).map((upload) => [upload.id, upload]));
}

export default function Builder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { push } = useToast();
  const { user } = useAuth();

  const [bot, setBot] = useState(null);
  const [draft, setDraft] = useState(null);
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [uploads, setUploads] = useState({});
  const [limits, setLimits] = useState({ maxBotsPerUser: 3, maxFlowsPerBot: 100 });
  const [policy, setPolicy] = useState({ restrictedMode: false, restrictedRunMinutes: 15 });
  const [discordOptions, setDiscordOptions] = useState({ channels: [], roles: [], guildId: '' });
  const [runtime, setRuntime] = useState({ status: 'stopped', error: null, logs: [], startedAt: null });
  const [view, setView] = useState('commands');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionBusy, setActionBusy] = useState(null);
  const [uploading, setUploading] = useState(0);
  const [logsOpen, setLogsOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const contentRef = useRef(null);
  const importInputRef = useRef(null);
  const draftRevisionRef = useRef(0);
  const latestLogIdRef = useRef(0);

  const dirty = Boolean(draft) && (JSON.stringify({ name: draft.name, settings: draft.settings, flows: draft.flows }) !== savedSnapshot || Boolean(draft.token.trim()));
  const nickname = user ? displayName(user) : 'there';
  const flowLimitReached = Boolean(draft) && draft.flows.length >= limits.maxFlowsPerBot;

  const hydrate = useCallback((nextBot, { resetView = false } = {}) => {
    const nextDraft = {
      name: nextBot.name,
      settings: nextBot.settings,
      flows: nextBot.flows,
      token: ''
    };
    setBot(nextBot);
    setDraft(nextDraft);
    setSavedSnapshot(JSON.stringify({ name: nextDraft.name, settings: nextDraft.settings, flows: nextDraft.flows }));
    setRuntime(nextBot.runtime);
    setUploads(normalizeUploads(nextBot.uploads));
    draftRevisionRef.current = 0;
    latestLogIdRef.current = Math.max(0, ...(nextBot.runtime.logs || []).map((entry) => Number(entry.id) || 0));
    if (resetView) {
      setView(nextBot.flows[0]?.id || 'commands');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    setBot(null);
    setDraft(null);
    setLogsOpen(false);
    setAddMenuOpen(false);
    setUploading(0);

    api(`/api/bots/${id}`)
      .then((data) => {
        if (cancelled) return;
        if (data.limits) setLimits(data.limits);
        if (data.policy) setPolicy(data.policy);
        hydrate(data.bot, { resetView: true });
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.status === 401) {
          navigate('/', { replace: true });
          return;
        }
        if (error.status === 404) {
          navigate('/app', { replace: true });
          return;
        }
        setLoadError(error.message || 'Could not load this bot.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, navigate, hydrate]);

  useEffect(() => {
    if (loading) return undefined;
    let cancelled = false;
    const poll = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const result = await api(`/api/bots/${id}/runtime`);
        if (cancelled) return;
        setRuntime((previous) => ({ ...previous, ...result.runtime }));
        if (logsOpen) {
          const logs = await api(`/api/bots/${id}/logs?since=${latestLogIdRef.current}&limit=100`);
          if (cancelled) return;
          if (logs.logs?.length) {
            latestLogIdRef.current = Math.max(latestLogIdRef.current, ...logs.logs.map((entry) => Number(entry.id) || 0));
            setRuntime((previous) => ({ ...previous, logs: [...(previous.logs || []), ...logs.logs].slice(-250) }));
          }
        }
      } catch (error) {
        if (error.status === 401) navigate('/', { replace: true });
        if (error.status === 404) navigate('/app', { replace: true });
      }
    };
    poll();
    const timer = window.setInterval(poll, logsOpen ? 3000 : 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [id, loading, logsOpen, navigate]);

  useEffect(() => {
    const guildId = draft?.settings?.testGuildId || '';
    if (!guildId) {
      setDiscordOptions({ channels: [], roles: [], guildId: '' });
      return undefined;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const result = await api(`/api/bots/${id}/discord-options`);
        if (!cancelled) setDiscordOptions(result);
      } catch (error) {
        if (!cancelled) {
          setDiscordOptions({ channels: [], roles: [], guildId });
          if (error.status !== 400) push(error.message || 'Could not load Discord channels and roles.', 'error');
        }
      }
    }, 500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [id, draft?.settings?.testGuildId, push]);

  useEffect(() => {
    if (!draft) return;
    if (view !== 'settings' && view !== 'commands' && view !== 'analytics' && !draft.flows.some((flow) => flow.id === view)) {
      setView(draft.flows[0]?.id || 'commands');
    }
  }, [draft, view]);

  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }, [view]);

  useEffect(() => {
    if (!dirty) return undefined;
    const popstate = () => {
      const leave = window.confirm('You have unsaved changes. Leave the builder without saving?');
      if (!leave) window.history.pushState({ zharforgeGuard: true }, '', window.location.href);
    };
    window.history.pushState({ zharforgeGuard: true }, '', window.location.href);
    window.addEventListener('popstate', popstate);
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => {
      window.removeEventListener('beforeunload', handler);
      window.removeEventListener('popstate', popstate);
    };
  }, [dirty]);

  const updateDraft = useCallback((updater) => {
    draftRevisionRef.current += 1;
    setDraft((previous) => {
      if (!previous) return previous;
      return typeof updater === 'function' ? updater(previous) : updater;
    });
  }, []);

  const updateFlow = useCallback((flowId, updater) => {
    draftRevisionRef.current += 1;
    setDraft((previous) => {
      if (!previous) return previous;
      let changed = false;
      const flows = previous.flows.map((flow) => {
        if (flow.id !== flowId) return flow;
        changed = true;
        return typeof updater === 'function' ? updater(flow) : updater;
      });
      return changed ? { ...previous, flows } : previous;
    });
  }, []);

  const handleUploadingDelta = useCallback((delta) => {
    setUploading((previous) => Math.max(0, previous + delta));
  }, []);

  const handleUploaded = useCallback((upload) => {
    setUploads((previous) => ({ ...previous, [upload.id]: upload }));
  }, []);

  const saveDraft = async ({ quiet = false } = {}) => {
    if (!draft || saving) return null;
    const submittedRevision = draftRevisionRef.current;
    const submittedToken = draft.token.trim();
    setSaving(true);
    try {
      const body = { name: draft.name, settings: draft.settings, flows: draft.flows, version: bot.version };
      if (submittedToken) body.token = submittedToken;
      const data = await api(`/api/bots/${id}`, { method: 'PUT', body });
      const fresh = data.bot;
      const nextDraft = { name: fresh.name, settings: fresh.settings, flows: fresh.flows, token: '' };
      setBot(fresh);
      setSavedSnapshot(JSON.stringify({ name: nextDraft.name, settings: nextDraft.settings, flows: nextDraft.flows }));
      if (draftRevisionRef.current === submittedRevision) setDraft(nextDraft);
      else if (submittedToken) {
        setDraft((current) => current ? { ...current, token: current.token === submittedToken ? '' : current.token } : current);
      }
      setRuntime(fresh.runtime);
      setUploads(normalizeUploads(fresh.uploads));
      setView((previous) => (
        previous === 'settings' || previous === 'commands' || previous === 'analytics' || fresh.flows.some((flow) => flow.id === previous)
          ? previous
          : (fresh.flows[0]?.id || 'commands')
      ));

      if (!quiet) {
        if (fresh.runtime.status === 'error') {
          push('Saved, but the bot could not restart. Check the logs.', 'error');
        } else if (fresh.runtime.status === 'running') {
          push('Saved. Bot restarted with the new setup.', 'success');
        } else {
          push('Changes saved.', 'success');
        }
      }
      return fresh;
    } catch (error) {
      if (error.status === 401) {
        navigate('/', { replace: true });
        return null;
      }
      if (error.status === 404) {
        navigate('/app', { replace: true });
        return null;
      }
      push(error.message || 'Could not save changes.', 'error');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (saving || actionBusy) return;
    if (uploading > 0) {
      push('Wait for uploads to finish before saving.', 'error');
      return;
    }
    await saveDraft();
  };

  const handleStart = async () => {
    if (actionBusy || saving) return;
    if (uploading > 0) {
      push('Wait for uploads to finish before starting the bot.', 'error');
      return;
    }
    setActionBusy('start');
    try {
      if (dirty) {
        const saved = await saveDraft({ quiet: true });
        if (!saved) return;
        if (saved.runtime.status === 'running') {
          setLogsOpen(true);
          push('Saved and restarted. Bot is running.', 'success');
          return;
        }
        if (saved.runtime.status === 'error') {
          setLogsOpen(true);
          push(saved.runtime.error || 'Bot could not restart. Check the logs.', 'error');
          return;
        }
      }

      const data = await api(`/api/bots/${id}/start`, { method: 'POST' });
      const fresh = data.bot;
      setRuntime(fresh.runtime);
      setBot((previous) => (
        previous
          ? {
              ...previous,
              runtime: fresh.runtime,
              lastError: fresh.lastError,
              tokenHint: fresh.tokenHint,
              botUsername: fresh.botUsername,
              botAvatar: fresh.botAvatar,
              applicationId: fresh.applicationId,
              inviteUrl: fresh.inviteUrl,
              updatedAt: fresh.updatedAt
            }
          : fresh
      ));
      setLogsOpen(true);
      if (fresh.runtime.status === 'running') {
        push('Bot is running.', 'success');
      } else {
        push(fresh.runtime.error || 'Bot could not start. Check the logs.', 'error');
      }
    } catch (error) {
      if (error.status === 401) {
        navigate('/', { replace: true });
        return;
      }
      setLogsOpen(true);
      push(error.message || 'Could not start the bot.', 'error');
    } finally {
      setActionBusy(null);
    }
  };

  const handleStop = async () => {
    if (actionBusy) return;
    setActionBusy('stop');
    try {
      const data = await api(`/api/bots/${id}/stop`, { method: 'POST' });
      const fresh = data.bot;
      setRuntime(fresh.runtime);
      setBot((previous) => (previous ? { ...previous, runtime: fresh.runtime, lastError: fresh.lastError } : fresh));
      push('Bot stopped.', 'success');
    } catch (error) {
      if (error.status === 401) {
        navigate('/', { replace: true });
        return;
      }
      push(error.message || 'Could not stop the bot.', 'error');
    } finally {
      setActionBusy(null);
    }
  };

  const handleBack = () => {
    if (dirty && !window.confirm('You have unsaved changes. Leave the builder without saving?')) return;
    navigate('/app');
  };

  const handleAddFlow = (type) => {
    if (!draft) return;
    if (draft.flows.length >= limits.maxFlowsPerBot) {
      push(`A bot can have at most ${limits.maxFlowsPerBot} flows.`, 'error');
      return;
    }
    const newFlow = createEmptyFlow(type, draft.flows);
    updateDraft((previous) => ({ ...previous, flows: [...previous.flows, newFlow] }));
    setView(newFlow.id);
    setAddMenuOpen(false);
  };

  const handleDeleteFlow = (flowId) => {
    if (!draft) return;
    const target = draft.flows.find((flow) => flow.id === flowId);
    if (!target) return;
    if (!window.confirm(`Delete the flow "${target.name}"? You can still cancel by not saving.`)) return;
    const remaining = draft.flows.filter((flow) => flow.id !== flowId);
    updateDraft((previous) => ({ ...previous, flows: previous.flows.filter((flow) => flow.id !== flowId) }));
    if (view === flowId) {
      setView(remaining[0]?.id || 'commands');
    }
  };

  const makeId = () => globalThis.crypto?.randomUUID?.() || `zf-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

  const duplicateFlow = (flowId) => {
    if (!draft || draft.flows.length >= limits.maxFlowsPerBot) {
      push(`A bot can have at most ${limits.maxFlowsPerBot} flows.`, 'error');
      return;
    }
    const source = draft.flows.find((flow) => flow.id === flowId);
    if (!source) return;
    const usedNames = new Set(draft.flows.filter((flow) => flow.trigger.type === 'command').map((flow) => flow.trigger.command.name));
    const copy = JSON.parse(JSON.stringify(source));
    copy.id = makeId();
    copy.name = `${source.name} copy`.slice(0, 60);
    if (copy.trigger.type === 'command') {
      const base = `${copy.trigger.command.name.slice(0, 26)}-copy`;
      let candidate = base;
      let index = 2;
      while (usedNames.has(candidate)) {
        const suffix = `-${index++}`;
        candidate = `${base.slice(0, 32 - suffix.length)}${suffix}`;
      }
      copy.trigger.command.name = candidate;
    }
    copy.actions = (copy.actions || []).map((action) => ({
      ...action,
      id: makeId(),
      buttons: (action.buttons || []).map((button) => ({ ...button, id: makeId() }))
    }));
    updateDraft((previous) => ({ ...previous, flows: [...previous.flows, copy] }));
    setView(copy.id);
    push('Flow duplicated.', 'success');
  };

  const exportFlows = () => {
    if (!draft) return;
    const selected = draft.flows.find((flow) => flow.id === view);
    const payload = {
      format: 'zharforge-flows',
      version: 1,
      exportedAt: new Date().toISOString(),
      flows: selected ? [selected] : draft.flows
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${(bot.name || 'zharforge').replace(/[^a-z0-9-_]+/gi, '-')}-flows.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importFlows = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !draft) return;
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = Array.isArray(parsed) ? parsed : Array.isArray(parsed.flows) ? parsed.flows : parsed.flow ? [parsed.flow] : [parsed];
      if (!incoming.length || incoming.some((flow) => !flow || typeof flow !== 'object' || !flow.trigger || !Array.isArray(flow.actions))) {
        throw new Error('The JSON file does not contain valid flows.');
      }
      const capacity = limits.maxFlowsPerBot - draft.flows.length;
      const accepted = incoming.slice(0, Math.max(0, capacity)).map((rawFlow) => {
        const flow = JSON.parse(JSON.stringify(rawFlow));
        flow.id = makeId();
        flow.actions = flow.actions.map((action) => ({
          ...action,
          id: makeId(),
          attachments: (action.attachments || []).filter((uploadId) => Boolean(uploads[uploadId])),
          buttons: (action.buttons || []).map((button) => ({ ...button, id: makeId() }))
        }));
        return flow;
      });
      if (!accepted.length) throw new Error('The bot has reached its flow limit.');
      const usedNames = new Set(draft.flows.filter((flow) => flow.trigger.type === 'command').map((flow) => flow.trigger.command.name));
      for (const flow of accepted) {
        if (flow.trigger.type !== 'command') continue;
        let base = String(flow.trigger.command.name || 'imported').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32) || 'imported';
        let candidate = base;
        let index = 2;
        while (usedNames.has(candidate)) {
          const suffix = `-${index++}`;
          candidate = `${base.slice(0, 32 - suffix.length)}${suffix}`;
        }
        flow.trigger.command.name = candidate;
        usedNames.add(candidate);
      }
      updateDraft((previous) => ({ ...previous, flows: [...previous.flows, ...accepted] }));
      setView(accepted[0].id);
      const skipped = incoming.length - accepted.length;
      push(skipped ? `Imported ${accepted.length} flows. ${skipped} exceeded the bot limit.` : `Imported ${accepted.length} flows.`, 'success');
    } catch (error) {
      push(error.message || 'Could not import this JSON file.', 'error');
    }
  };

  const handleDeleteBot = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await api(`/api/bots/${id}`, { method: 'DELETE' });
      push(`"${bot?.name || 'Bot'}" was deleted.`, 'success');
      navigate('/app');
    } catch (error) {
      if (error.status === 401) {
        navigate('/', { replace: true });
        return;
      }
      push(error.message || 'Could not delete the bot.', 'error');
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  const usedCommandNames = useMemo(() => {
    if (!draft) return [];
    return draft.flows
      .filter((flow) => flow.id !== view && flow.trigger.type === 'command')
      .map((flow) => flow.trigger.command.name);
  }, [draft, view]);

  if (loading) {
    return (
      <div className="full-loader">
        <Logo />
        <span className="spinner" />
      </div>
    );
  }

  if (loadError || !bot || !draft) {
    return (
      <div className="builder-error-page">
        <Logo />
        <div className="empty-icon"><AlertCircle size={28} /></div>
        <h1>Could not open this bot</h1>
        <p>{loadError || 'The bot may have been deleted.'}</p>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/app')}>Back to your bots</button>
      </div>
    );
  }

  const selectedFlow = view !== 'settings' && view !== 'commands' && view !== 'analytics'
    ? draft.flows.find((flow) => flow.id === view)
    : null;
  const isRunning = runtime.status === 'running' || runtime.status === 'starting';
  const isStopping = runtime.status === 'stopping';
  const hasErrorLogs = runtime.logs.some((entry) => entry.level === 'error');
  const startDisabled = Boolean(actionBusy) || saving || uploading > 0;

  return (
    <div className="builder-root">
      <aside className="builder-sidebar">
        <a
          href="/app"
          className="builder-brand"
          aria-label="Back to dashboard"
          onClick={(event) => {
            event.preventDefault();
            handleBack();
          }}
        >
          <Logo />
        </a>

        <button type="button" className="back-link" onClick={handleBack}>
          <ArrowLeft size={15} /> All bots
        </button>

        <div className="builder-bot-card">
          <div className="bot-avatar-wrap">
            <img className="avatar avatar-md" src={botAvatarUrl(bot, 96)} alt="" />
            <span className={`avatar-status avatar-status-${runtime.status}`} />
          </div>
          <div className="builder-bot-info">
            <strong title={draft.name}>{draft.name || 'Untitled bot'}</strong>
            <span>@{bot.botUsername}</span>
          </div>
        </div>

        <div className="builder-nav">
          <div className="sidebar-label">Commands</div>
          {draft.flows.length > 0 && (
            <div className="flow-list">
              {draft.flows.map((flow) => {
                const Icon = TRIGGER_ICONS[flow.trigger.type] || Terminal;
                return (
                  <button
                    key={flow.id}
                    type="button"
                    className={`flow-item${view === flow.id ? ' active' : ''}${!flow.enabled ? ' is-disabled' : ''}`}
                    onClick={() => setView(flow.id)}
                  >
                    <span className="flow-item-icon"><Icon size={15} /></span>
                    <span className="flow-item-text">
                      <strong>{flow.name || 'Untitled flow'}</strong>
                      <small>{triggerSummary(flow)}</small>
                    </span>
                    {!flow.enabled && <span className="flow-off">Off</span>}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            className={`add-flow-btn${addMenuOpen ? ' open' : ''}`}
            onClick={() => setAddMenuOpen((value) => !value)}
            disabled={flowLimitReached}
            title={flowLimitReached ? `Limit: ${limits.maxFlowsPerBot} flows per bot` : undefined}
          >
            <Plus size={16} /> Add flow <ChevronDown size={15} className="add-flow-chevron" />
          </button>

          {addMenuOpen && (
            <div className="add-flow-menu">
              {TRIGGER_OPTIONS.map((option) => {
                const Icon = TRIGGER_ICONS[option.type];
                return (
                  <button key={option.type} type="button" className="add-flow-option" onClick={() => handleAddFlow(option.type)}>
                    <span className="add-flow-option-icon"><Icon size={15} /></span>
                    <span>
                      <strong>{option.label}</strong>
                      <small>{option.hint}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="nav-divider" />
          <div className="sidebar-label">Configuration</div>

          <button
            type="button"
            className={`flow-item settings-item${view === 'settings' ? ' active' : ''}`}
            onClick={() => setView('settings')}
          >
            <span className="flow-item-icon"><Settings size={15} /></span>
            <span className="flow-item-text">
              <strong>Bot settings</strong>
              <small>Presence, sync, token</small>
            </span>
          </button>

          <button
            type="button"
            className={`flow-item settings-item${view === 'analytics' ? ' active' : ''}`}
            onClick={() => setView('analytics')}
          >
            <span className="flow-item-icon"><BarChart3 size={15} /></span>
            <span className="flow-item-text">
              <strong>Analytics</strong>
              <small>Uptime, ping, commands</small>
            </span>
          </button>
        </div>

        <div className="builder-sidebar-bottom">
          <button
            type="button"
            className={`sidebar-logs-btn${logsOpen ? ' active' : ''}`}
            onClick={() => setLogsOpen((value) => !value)}
            title="Toggle live logs"
            aria-expanded={logsOpen}
          >
            <Terminal size={16} />
            <span>Live logs</span>
            {runtime.logs.length > 0 && <span className="count-badge">{runtime.logs.length}</span>}
            {(runtime.error || hasErrorLogs) && <span className="logs-alert-dot" />}
          </button>
        </div>
      </aside>

      <main className="builder-main">
        <header className="builder-topbar">
          <div className="topbar-title">
            <span className="topbar-eyebrow">Builder</span>
            <strong>
              {view === 'settings'
                ? 'Bot settings'
                : view === 'analytics'
                  ? 'Analytics'
                  : view === 'commands'
                    ? 'Commands'
                    : (selectedFlow?.name || 'Commands')}
            </strong>
            {dirty && <span className="unsaved-dot" title="Unsaved changes" />}
          </div>
          <div className="topbar-actions">
            <a className="btn btn-ghost btn-sm docs-link" href="/docs" target="_blank" rel="noreferrer" title="Developer documentation" aria-label="Open developer documentation">
              <BookOpen size={15} />
              <span>Docs</span>
            </a>
            {selectedFlow && (
              <button type="button" className="icon-btn icon-btn-sm" onClick={() => duplicateFlow(selectedFlow.id)} disabled={flowLimitReached || saving} title="Duplicate flow" aria-label="Duplicate flow">
                <Copy size={15} />
              </button>
            )}
            <button type="button" className="icon-btn icon-btn-sm" onClick={exportFlows} disabled={!draft.flows.length} title={selectedFlow ? 'Export this flow' : 'Export all flows'} aria-label="Export flows">
              <Download size={15} />
            </button>
            <button type="button" className="icon-btn icon-btn-sm" onClick={() => importInputRef.current?.click()} disabled={flowLimitReached || saving} title="Import flows from JSON" aria-label="Import flows">
              <Upload size={15} />
            </button>
            <input ref={importInputRef} type="file" accept="application/json,.json" hidden onChange={importFlows} />
            {isRunning || isStopping ? (
              <button
                type="button"
                className="btn btn-stop btn-sm"
                onClick={handleStop}
                disabled={Boolean(actionBusy) || isStopping}
              >
                {actionBusy === 'stop' || isStopping ? <><span className="spinner spinner-sm" /> Stopping…</> : <><Square size={13} fill="currentColor" /> Stop bot</>}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleStart}
                disabled={startDisabled}
              >
                {actionBusy === 'start' ? <><span className="spinner spinner-sm" /> Starting…</> : <><Play size={15} fill="currentColor" /> Start bot</>}
              </button>
            )}
          </div>
        </header>

        <div className={`builder-content${selectedFlow ? ' has-preview' : ''}`} ref={contentRef}>
          <div className={`builder-content-inner${selectedFlow ? ' with-preview' : ''}`}>
            {policy.restrictedMode && (
              <div className="soft-banner">
                <AlertCircle size={16} />
                <span>Restricted mode is enabled. Each bot run ends automatically after {policy.restrictedRunMinutes || 15} minutes. You can start another test session at any time.</span>
              </div>
            )}

            {runtime.status === 'error' && runtime.error && (
              <div className="runtime-banner" role="alert">
                <AlertCircle size={19} />
                <div>
                  <strong>Bot needs attention</strong>
                  <p>{runtime.error}</p>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLogsOpen(true)}>View logs</button>
              </div>
            )}

            {view === 'analytics' ? (
              <AnalyticsPanel botId={id} runtime={runtime} />
            ) : view === 'settings' ? (
              <SettingsPanel
                draft={draft}
                bot={bot}
                onChange={updateDraft}
                onRequestDelete={() => setDeleteOpen(true)}
                push={push}
                discordOptions={discordOptions}
              />
            ) : selectedFlow ? (
              <div className="flow-workspace">
                <FlowEditor
                  key={view}
                  flow={selectedFlow}
                  uploads={uploads}
                  usedCommandNames={usedCommandNames}
                  onFlowChange={(updater) => updateFlow(view, updater)}
                  onDeleteFlow={() => handleDeleteFlow(view)}
                  botId={id}
                  onUploaded={handleUploaded}
                  onUploadingDelta={handleUploadingDelta}
                  push={push}
                  discordOptions={discordOptions}
                />
                <MessagePreview
                  flow={selectedFlow}
                  bot={bot}
                  uploads={uploads}
                  discordOptions={discordOptions}
                />
              </div>
            ) : (
              <div className="commands-empty">
                <div className="commands-empty-icon"><Terminal size={26} /></div>
                <h1>Want to create a command, {nickname}?</h1>
                <p>Pick how this bot should react. You can add more slash commands, keyword replies, and welcome messages at any time.</p>
                <div className="commands-empty-actions">
                  <button type="button" className="btn btn-primary" onClick={() => handleAddFlow('command')}>
                    <Terminal size={16} /> Slash command
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => handleAddFlow('keyword')}>
                    <Hash size={16} /> Keyword reply
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => handleAddFlow('welcome')}>
                    <UserPlus size={16} /> Welcome message
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <LogsPanel logs={runtime.logs} open={logsOpen} onClose={() => setLogsOpen(false)} />

        {dirty && (
          <div className={`save-bar${logsOpen ? ' raised' : ''}`} role="status">
            <span className="save-bar-dot" />
            <span className="save-bar-text">You have unsaved changes.</span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleSave}
              disabled={saving || Boolean(actionBusy) || uploading > 0}
            >
              {saving ? <><span className="spinner spinner-sm" /> Saving…</> : <><Save size={15} /> Save</>}
            </button>
          </div>
        )}
      </main>

      <Modal
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        title="Delete this bot?"
        subtitle="Careful"
        size="sm"
        closeOnBackdrop={!deleting}
      >
        <div className="form-stack">
          <p className="modal-text">
            <strong>{draft.name || bot.botUsername}</strong> will be stopped and removed together with its flows, uploaded files, and encrypted token. This cannot be undone.
          </p>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setDeleteOpen(false)} disabled={deleting}>Cancel</button>
            <button type="button" className="btn btn-danger" onClick={handleDeleteBot} disabled={deleting}>
              {deleting ? <><span className="spinner spinner-sm" /> Deleting…</> : <><Trash2 size={16} /> Delete bot</>}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
