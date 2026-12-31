import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  Hash,
  ListFilter,
  MessagesSquare,
  MoreHorizontal,
  MousePointerClick,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  Save,
  Settings,
  ShieldCheck,
  Smile,
  Square,
  Terminal,
  TextCursorInput,
  Trash2,
  Upload,
  UserMinus,
  UserPlus,
  Volume2
} from 'lucide-react';
import { Logo } from '../components/Logo.jsx';
import { Modal } from '../components/Modal.jsx';
import { LogsPanel } from '../builder/LogsPanel.jsx';
import { SettingsPanel } from '../builder/SettingsPanel.jsx';
import { AnalyticsPanel } from '../builder/AnalyticsPanel.jsx';
import { FlowEditor } from '../builder/FlowEditor.jsx';
import { BuilderSidebar } from '../builder/BuilderSidebar.jsx';
import { MessagePreview } from '../builder/MessagePreview.jsx';
import { TRIGGER_GROUPS, TRIGGER_OPTIONS, createEmptyFlow } from '../builder/constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { useBusy } from '../lib/useBusy.js';
import { botAvatarUrl, displayName, triggerSummary } from '../lib/utils.js';

const TRIGGER_BY_TYPE = Object.fromEntries(TRIGGER_OPTIONS.map((option) => [option.type, option]));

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
  const [saving, beginSaving, endSaving] = useBusy(false);
  const [actionBusy, beginAction, endAction] = useBusy(null);
  const [uploading, setUploading] = useState(0);
  const [importing, beginImporting, endImporting] = useBusy(false);
  const [logsOpen, setLogsOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [collapsedFlowGroups, setCollapsedFlowGroups] = useState(() => ({
    ...Object.fromEntries(TRIGGER_OPTIONS.map((option) => [option.type, true])),
    other: true
  }));
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, beginDeleting, endDeleting] = useBusy(false);
  const contentRef = useRef(null);
  const importInputRef = useRef(null);
  const actionsMenuRef = useRef(null);
  const draftRevisionRef = useRef(0);
  const latestLogIdRef = useRef(0);
  const allowLeaveRef = useRef(false);

  const dirty = Boolean(draft) && (JSON.stringify({ name: draft.name, settings: draft.settings, flows: draft.flows }) !== savedSnapshot || Boolean(draft.token.trim()));
  const nickname = user ? displayName(user) : 'there';
  const flowLimitReached = Boolean(draft) && draft.flows.length >= limits.maxFlowsPerBot;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => (
    dirty && !allowLeaveRef.current && currentLocation.pathname !== nextLocation.pathname
  ));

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
          navigate('/', { replace: true, viewTransition: true });
          return;
        }
        if (error.status === 404) {
          navigate('/app', { replace: true, viewTransition: true });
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
        if (error.status === 401) navigate('/', { replace: true, viewTransition: true });
        if (error.status === 404) navigate('/app', { replace: true, viewTransition: true });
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
        const result = await api(`/api/bots/${id}/discord-options?guildId=${encodeURIComponent(guildId)}`);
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
    const handler = (event) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => {
      window.removeEventListener('beforeunload', handler);
    };
  }, [dirty]);

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    const leave = window.confirm('You have unsaved changes. Leave the builder without saving?');
    if (leave) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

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
    if (!draft || !beginSaving()) return null;
    const submittedRevision = draftRevisionRef.current;
    const submittedToken = draft.token.trim();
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
        navigate('/', { replace: true, viewTransition: true });
        return null;
      }
      if (error.status === 404) {
        navigate('/app', { replace: true, viewTransition: true });
        return null;
      }
      push(error.message || 'Could not save changes.', 'error');
      return null;
    } finally {
      await endSaving();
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
    if (!beginAction('start')) return;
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
        navigate('/', { replace: true, viewTransition: true });
        return;
      }
      setLogsOpen(true);
      push(error.message || 'Could not start the bot.', 'error');
    } finally {
      await endAction(null);
    }
  };

  const handleStop = async () => {
    if (actionBusy) return;
    if (!beginAction('stop')) return;
    try {
      const data = await api(`/api/bots/${id}/stop`, { method: 'POST' });
      const fresh = data.bot;
      setRuntime(fresh.runtime);
      setBot((previous) => (previous ? { ...previous, runtime: fresh.runtime, lastError: fresh.lastError } : fresh));
      push('Bot stopped.', 'success');
    } catch (error) {
      if (error.status === 401) {
        navigate('/', { replace: true, viewTransition: true });
        return;
      }
      push(error.message || 'Could not stop the bot.', 'error');
    } finally {
      await endAction(null);
    }
  };

  const handleBack = () => {
    navigate('/app', { viewTransition: true });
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
    if (!file || !draft || !beginImporting()) return;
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
    } finally {
      await endImporting();
    }
  };

  const handleDeleteBot = async () => {
    if (deleting) return;
    beginDeleting();
    try {
      await api(`/api/bots/${id}`, { method: 'DELETE' });
      await endDeleting();
      push(`"${bot?.name || 'Bot'}" was deleted.`, 'success');
      allowLeaveRef.current = true;
      navigate('/app', { viewTransition: true });
    } catch (error) {
      if (error.status === 401) {
        await endDeleting();
        navigate('/', { replace: true, viewTransition: true });
        return;
      }
      await endDeleting();
      push(error.message || 'Could not delete the bot.', 'error');
      setDeleteOpen(false);
    }
  };

  const usedCommandNames = useMemo(() => {
    if (!draft) return [];
    return draft.flows
      .filter((flow) => flow.id !== view && flow.trigger.type === 'command')
      .map((flow) => flow.trigger.command.name);
  }, [draft, view]);

  const flowGroups = useMemo(() => {
    if (!draft) return [];
    const byType = new Map();
    for (const flow of draft.flows) {
      const type = flow.trigger.type;
      if (!byType.has(type)) byType.set(type, []);
      byType.get(type).push(flow);
    }
    const orderedTypes = TRIGGER_OPTIONS.map((option) => option.type);
    const singleGroups = [];
    const groups = [];
    for (const type of orderedTypes) {
      if (!byType.has(type)) continue;
      const flows = byType.get(type);
      if (flows.length === 1) {
        singleGroups.push({ type, flows });
        continue;
      }
      groups.push({
        type,
        label: TRIGGER_BY_TYPE[type]?.label || type,
        flows
      });
    }
    for (const [type, flows] of byType) {
      if (orderedTypes.includes(type)) continue;
      groups.push({ type, label: type, flows });
    }
    if (singleGroups.length > 1) {
      groups.push({
        type: 'other',
        label: 'Other',
        flows: singleGroups.flatMap((group) => group.flows)
      });
    } else if (singleGroups.length === 1) {
      groups.push({
        type: singleGroups[0].type,
        label: TRIGGER_BY_TYPE[singleGroups[0].type]?.label || singleGroups[0].type,
        flows: singleGroups[0].flows
      });
    }
    return groups;
  }, [draft]);

  const activeGroupKey = flowGroups.find((group) => group.flows.some((flow) => flow.id === view))?.type || '';

  useEffect(() => {
    if (!activeGroupKey) return;
    setCollapsedFlowGroups((previous) => (
      previous[activeGroupKey] ? { ...previous, [activeGroupKey]: false } : previous
    ));
  }, [activeGroupKey]);

  useEffect(() => {
    if (!actionsMenuOpen) return;
    const close = (event) => {
      if (!actionsMenuRef.current?.contains(event.target)) setActionsMenuOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [actionsMenuOpen]);

  const closeActionsMenu = () => setActionsMenuOpen(false);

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
        <button type="button" className="btn btn-primary" onClick={() => navigate('/app', { viewTransition: true })}>Back to your bots</button>
      </div>
    );
  }

  const selectedFlow = view !== 'settings' && view !== 'commands' && view !== 'analytics'
    ? draft.flows.find((flow) => flow.id === view)
    : null;
  const toggleFlowGroup = (type) => {
    setCollapsedFlowGroups((previous) => ({ ...previous, [type]: !previous[type] }));
  };
  const isRunning = runtime.status === 'running' || runtime.status === 'starting';
  const isStopping = runtime.status === 'stopping';
  const hasErrorLogs = runtime.logs.some((entry) => entry.level === 'error');
  const startDisabled = Boolean(actionBusy) || saving || uploading > 0;

  return (
    <div className={`builder-root${sidebarHidden ? ' sidebar-hidden' : ''}`}>
      <BuilderSidebar
        bot={bot}
        draft={draft}
        runtime={runtime}
        view={view}
        flowGroups={flowGroups}
        collapsedFlowGroups={collapsedFlowGroups}
        toggleFlowGroup={toggleFlowGroup}
        setView={setView}
        handleAddFlow={handleAddFlow}
        addMenuOpen={addMenuOpen}
        setAddMenuOpen={setAddMenuOpen}
        flowLimitReached={flowLimitReached}
        limits={limits}
        logsOpen={logsOpen}
        setLogsOpen={setLogsOpen}
        hasErrorLogs={hasErrorLogs}
        handleBack={handleBack}
      />

      <main className="builder-main">
        <header className="builder-topbar">
          <div className="topbar-title">
            <button
              type="button"
              className="icon-btn icon-btn-sm sidebar-toggle"
              onClick={() => setSidebarHidden((value) => !value)}
              title={sidebarHidden ? 'Show sidebar' : 'Hide sidebar'}
              aria-label={sidebarHidden ? 'Show sidebar' : 'Hide sidebar'}
              aria-pressed={sidebarHidden}
            >
              {sidebarHidden ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
            </button>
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
            {selectedFlow && (
              <button
                type="button"
                className={`btn btn-ghost btn-sm preview-toggle${previewOpen ? ' active' : ''}`}
                onClick={() => setPreviewOpen((value) => !value)}
                title={previewOpen ? 'Hide live preview' : 'Show live preview'}
                aria-pressed={previewOpen}
              >
                {previewOpen ? <EyeOff size={15} /> : <Eye size={15} />}
                <span>Preview</span>
              </button>
            )}
            <div className="topbar-more" ref={actionsMenuRef}>
              <button
                type="button"
                className={`icon-btn icon-btn-sm${actionsMenuOpen ? ' active' : ''}`}
                onClick={() => setActionsMenuOpen((value) => !value)}
                title="More actions"
                aria-label="More actions"
                aria-expanded={actionsMenuOpen}
              >
                <MoreHorizontal size={16} />
              </button>
              {actionsMenuOpen && (
                <div className="topbar-more-menu" role="menu">
                  <a className="topbar-more-item" href="/docs" target="_blank" rel="noreferrer" role="menuitem" onClick={closeActionsMenu}>
                    <BookOpen size={15} />
                    <span>Docs</span>
                  </a>
                  {selectedFlow && (
                    <button
                      type="button"
                      className="topbar-more-item"
                      role="menuitem"
                      onClick={() => { duplicateFlow(selectedFlow.id); closeActionsMenu(); }}
                      disabled={flowLimitReached || saving}
                    >
                      <Copy size={15} />
                      <span>Duplicate flow</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="topbar-more-item"
                    role="menuitem"
                    onClick={() => { exportFlows(); closeActionsMenu(); }}
                    disabled={!draft.flows.length}
                  >
                    <Download size={15} />
                    <span>{selectedFlow ? 'Export this flow' : 'Export all flows'}</span>
                  </button>
                  <button
                    type="button"
                    className={`topbar-more-item${importing ? ' is-busy' : ''}`}
                    role="menuitem"
                    onClick={() => { closeActionsMenu(); importInputRef.current?.click(); }}
                    disabled={flowLimitReached || saving || importing}
                  >
                    <Upload size={15} />
                    <span>Import flows</span>
                  </button>
                </div>
              )}
            </div>
            <input ref={importInputRef} type="file" accept="application/json,.json" hidden onChange={importFlows} />
            {isRunning || isStopping ? (
              <button
                type="button"
                className={`btn btn-stop btn-sm${actionBusy === 'stop' || isStopping ? ' is-busy' : ''}`}
                onClick={handleStop}
                disabled={Boolean(actionBusy) || isStopping}
              >
                {actionBusy === 'stop' || isStopping ? <><span className="spinner spinner-sm" /> Stopping…</> : <><Square size={13} fill="currentColor" /> Stop bot</>}
              </button>
            ) : (
              <button
                type="button"
                className={`btn btn-primary btn-sm${actionBusy === 'start' ? ' is-busy' : ''}`}
                onClick={handleStart}
                disabled={startDisabled}
              >
                {actionBusy === 'start' ? <><span className="spinner spinner-sm" /> Starting…</> : <><Play size={15} fill="currentColor" /> Start bot</>}
              </button>
            )}
          </div>
        </header>

        <div className={`builder-content${selectedFlow && previewOpen ? ' has-preview' : ''}`} ref={contentRef}>
          <div className={`builder-content-inner${selectedFlow && previewOpen ? ' with-preview' : ''}`}>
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
                <span className="runtime-banner-actions">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLogsOpen(true)}>View logs</button>
                  <button
                    type="button"
                    className={`btn btn-stop btn-sm${actionBusy === 'stop' ? ' is-busy' : ''}`}
                    onClick={handleStop}
                    disabled={Boolean(actionBusy)}
                  >
                    {actionBusy === 'stop' ? <><span className="spinner spinner-sm" /> Stopping…</> : <><Square size={13} fill="currentColor" /> Stop bot</>}
                  </button>
                </span>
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
              <div className={`flow-workspace${previewOpen ? ' has-preview' : ''}`}>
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
                {previewOpen && (
                  <MessagePreview
                    flow={selectedFlow}
                    bot={bot}
                    uploads={uploads}
                    discordOptions={discordOptions}
                  />
                )}
              </div>
            ) : (
              <div className="commands-empty">
                <div className="commands-empty-icon"><Terminal size={26} /></div>
                <h1>Want to create a command, {nickname}?</h1>
                <p>Pick how this bot should react. Add slash commands, keyword replies, welcome messages, reactions, buttons, and more at any time.</p>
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
              className={`btn btn-primary btn-sm${saving ? ' is-busy' : ''}`}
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
            <button type="button" className={`btn btn-danger${deleting ? ' is-busy' : ''}`} onClick={handleDeleteBot} disabled={deleting}>
              {deleting ? <><span className="spinner spinner-sm" /> Deleting…</> : <><Trash2 size={16} /> Delete bot</>}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
