import { useEffect, useRef, useState } from 'react';
import {
  Ban,
  ChevronDown,
  Clock,
  Coins,
  Gift,
  Hash,
  Lightbulb,
  ListChecks,
  ListFilter,
  MessageSquareText,
  MessagesSquare,
  MousePointerClick,
  Plus,
  ShieldCheck,
  Smile,
  Sparkles,
  Terminal,
  TextCursorInput,
  Timer,
  Trash2,
  UserMinus,
  UserPlus,
  UserX,
  Variable,
  Volume2
} from 'lucide-react';
import { ActionCard } from './ActionCard.jsx';
import { TriggerCard } from './TriggerCard.jsx';
import {
  ACTION_GROUPS,
  ACTION_OPTIONS,
  MAX_ATTACHMENTS,
  MAX_FILE_BYTES,
  createAction
} from './constants.js';
import { uploadFile } from '../lib/api.js';
import { settleBusy } from '../lib/useBusy.js';
import { triggerSummary } from '../lib/utils.js';

const ACTION_ICONS = {
  send_message: MessageSquareText,
  add_reaction: Smile,
  add_role: UserPlus,
  remove_role: UserMinus,
  kick_member: UserX,
  ban_member: Ban,
  set_variable: Variable,
  add_xp: Sparkles,
  add_balance: Coins,
  temp_role: Timer,
  timeout_member: Clock,
  temp_channel: Volume2,
  send_poll: ListChecks,
  start_giveaway: Gift,
  send_suggestion: Lightbulb,
  show_modal: TextCursorInput
};

const TRIGGER_ICONS = {
  command: Terminal,
  keyword: Hash,
  welcome: UserPlus,
  leave: UserMinus,
  reaction: Smile,
  button: MousePointerClick,
  select: ListFilter,
  modal: TextCursorInput,
  role: ShieldCheck,
  thread: MessagesSquare,
  voice: Volume2
};

const ACTION_BY_TYPE = Object.fromEntries(ACTION_OPTIONS.map((option) => [option.type, option]));

function flowSubtitle(flow) {
  const type = flow.trigger.type;
  const summary = triggerSummary(flow);
  if (type === 'command') return `Runs on ${summary}`;
  if (type === 'keyword') return `Runs when a message matches ${summary}`;
  return `Runs on ${summary.charAt(0).toLowerCase()}${summary.slice(1)}`;
}

export function FlowEditor({
  flow,
  uploads,
  usedCommandNames,
  onFlowChange,
  onDeleteFlow,
  botId,
  onUploaded,
  onUploadingDelta,
  push,
  discordOptions
}) {
  const [uploadingCount, setUploadingCount] = useState(0);
  const uploadingRef = useRef(0);
  const aliveRef = useRef(true);
  const actionsEndRef = useRef(null);
  const previousCountRef = useRef(flow.actions.length);
  const uploadingDeltaRef = useRef(onUploadingDelta);
  uploadingDeltaRef.current = onUploadingDelta;
  const TriggerIcon = TRIGGER_ICONS[flow.trigger.type] || Terminal;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (uploadingRef.current > 0) {
        uploadingDeltaRef.current(-uploadingRef.current);
        uploadingRef.current = 0;
      }
    };
  }, []);

  useEffect(() => {
    if (flow.actions.length > previousCountRef.current) {
      actionsEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    previousCountRef.current = flow.actions.length;
  }, [flow.actions.length]);

  const updateAction = (actionId, updater) => {
    onFlowChange((previous) => ({
      ...previous,
      actions: previous.actions.map((action) => (
        action.id === actionId ? (typeof updater === 'function' ? updater(action) : updater) : action
      ))
    }));
  };

  const addAction = (type) => {
    onFlowChange((previous) => ({ ...previous, actions: [...previous.actions, createAction(type)] }));
  };

  const removeAction = (actionId) => {
    onFlowChange((previous) => ({ ...previous, actions: previous.actions.filter((action) => action.id !== actionId) }));
  };

  const moveAction = (index, direction) => {
    const target = index + direction;
    onFlowChange((previous) => {
      if (target < 0 || target >= previous.actions.length) return previous;
      const next = [...previous.actions];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...previous, actions: next };
    });
  };

  const handleFiles = async (actionId, fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    const target = flow.actions.find((action) => action.id === actionId);
    let count = target?.attachments?.length || 0;
    const batchStartedAt = performance.now();

    for (const file of files) {
      if (count >= MAX_ATTACHMENTS) {
        push(`Maximum ${MAX_ATTACHMENTS} attachments per message.`, 'error');
        break;
      }
      if (file.size > MAX_FILE_BYTES) {
        push(`"${file.name}" is larger than 10 MB.`, 'error');
        continue;
      }
      if (file.size === 0) {
        push(`"${file.name}" is empty.`, 'error');
        continue;
      }

      uploadingRef.current += 1;
      setUploadingCount(uploadingRef.current);
      onUploadingDelta(1);

      try {
        const data = await uploadFile(botId, file);
        await settleBusy(batchStartedAt);
        count += 1;
        if (aliveRef.current) onUploaded(data.upload);
        updateAction(actionId, (action) => (
          action.attachments.includes(data.upload.id)
            ? action
            : { ...action, attachments: [...action.attachments, data.upload.id].slice(0, MAX_ATTACHMENTS) }
        ));
      } catch (error) {
        await settleBusy(batchStartedAt);
        if (aliveRef.current) {
          push(error.message || `Could not upload "${file.name}".`, 'error');
        }
      } finally {
        uploadingRef.current = Math.max(0, uploadingRef.current - 1);
        if (aliveRef.current) {
          setUploadingCount(uploadingRef.current);
          onUploadingDelta(-1);
        }
      }
    }
  };

  const removeAttachment = (actionId, uploadId) => {
    updateAction(actionId, (action) => ({
      ...action,
      attachments: action.attachments.filter((id) => id !== uploadId)
    }));
  };

  return (
    <div className="flow-editor">
      <div className="flow-head">
        <div className="flow-title-wrap">
          <div className="flow-title-row">
            <span className="flow-title-icon"><TriggerIcon size={18} /></span>
            <input
              className="flow-name-input"
              value={flow.name}
              onChange={(event) => onFlowChange({ ...flow, name: event.target.value.slice(0, 60) })}
              maxLength={60}
              placeholder="Flow name"
              aria-label="Flow name"
            />
          </div>
          <div className="flow-subtitle">{flowSubtitle(flow)}</div>
        </div>

        <div className="flow-head-actions">
          <button
            type="button"
            role="switch"
            aria-checked={flow.enabled}
            className={`toggle-with-label${flow.enabled ? ' on' : ''}`}
            onClick={() => onFlowChange({ ...flow, enabled: !flow.enabled })}
          >
            <span className={`switch${flow.enabled ? ' on' : ''}`}><span /></span>
            {flow.enabled ? 'Enabled' : 'Disabled'}
          </button>
          <button type="button" className="icon-btn icon-btn-danger" onClick={onDeleteFlow} title="Delete flow" aria-label="Delete flow">
            <Trash2 size={18} />
          </button>
        </div>
      </div>

      {!flow.enabled && (
        <div className="disabled-note">
          This flow is disabled. It will stay saved with the bot, but it will not run until you enable it.
        </div>
      )}

      <section className="builder-card flow-execution-card">
        <div className="card-head">
          <div className="card-head-text">
            <h2>Execution</h2>
            <p>Choose how this flow handles errors and independent message steps.</p>
          </div>
        </div>
        <div className="settings-card-body field-row">
          <label className="check-row">
            <input
              type="checkbox"
              checked={flow.stopOnError !== false}
              onChange={(event) => onFlowChange({ ...flow, stopOnError: event.target.checked })}
            />
            <span>
              <strong>Stop after an action fails</strong>
              <small>Later actions will not run after an earlier step fails.</small>
            </span>
          </label>
          <label className="check-row">
            <input
              type="checkbox"
              checked={Boolean(flow.parallelActions)}
              disabled={flow.actions.length < 2 || !flow.actions.every((action) => action.type === 'send_message' && action.destination !== 'ephemeral')}
              onChange={(event) => onFlowChange({ ...flow, parallelActions: event.target.checked })}
            />
            <span>
              <strong>Run message steps in parallel</strong>
              <small>Only available when every action sends a non-ephemeral message. The order of messages is not guaranteed.</small>
            </span>
          </label>
        </div>
      </section>

      <TriggerCard
        flow={flow}
        usedCommandNames={usedCommandNames}
        discordOptions={discordOptions}
        onChange={(nextFlow) => onFlowChange(nextFlow)}
      />

      <div className="actions-heading">
        <div>
          <div className="eyebrow">Step 2</div>
          <h2>Actions</h2>
          <p>Steps run from top to bottom every time the trigger fires.</p>
        </div>
        <span className="count-badge">{flow.actions.length} {flow.actions.length === 1 ? 'action' : 'actions'}</span>
      </div>

      {flow.actions.length === 0 ? (
        <div className="empty-actions">
          <p>No actions yet. Add one below. The flow will do nothing until you do.</p>
        </div>
      ) : (
        <div className="actions-list">
          {flow.actions.map((action, index) => (
            <ActionCard
              key={action.id}
              action={action}
              index={index}
              total={flow.actions.length}
              uploads={uploads}
              discordOptions={discordOptions}
              onChange={(nextAction) => updateAction(action.id, nextAction)}
              onMove={(direction) => moveAction(index, direction)}
              onRemove={() => removeAction(action.id)}
              onUploadFiles={(files) => handleFiles(action.id, files)}
              uploading={uploadingCount > 0}
              onRemoveAttachment={(uploadId) => removeAttachment(action.id, uploadId)}
            />
          ))}
          <div ref={actionsEndRef} />
        </div>
      )}

      <div className="action-palette">
        <div className="action-palette-label"><Plus size={16} /> Add action</div>
        <div className="action-palette-grid">
          {ACTION_GROUPS[0].types.map((type) => {
            const option = ACTION_BY_TYPE[type];
            const Icon = ACTION_ICONS[type];
            return (
              <button
                key={type}
                type="button"
                className="palette-btn"
                onClick={() => addAction(type)}
              >
                <span className="palette-icon"><Icon size={18} /></span>
                <span>
                  <strong>{option.label}</strong>
                  <small>{option.hint}</small>
                </span>
                <Plus size={16} className="palette-plus" />
              </button>
            );
          })}
        </div>
        {ACTION_GROUPS.slice(1).map((group) => (
          <details key={group.id} className="action-palette-more">
            <summary>
              <span><span className="action-palette-more-label">{group.label}</span><span className="action-palette-more-count">{group.types.length}</span></span>
              <ChevronDown size={16} />
            </summary>
            <div className="action-palette-grid action-palette-more-grid">
              {group.types.map((type) => {
                const option = ACTION_BY_TYPE[type];
                const Icon = ACTION_ICONS[type];
                return (
                  <button
                    key={type}
                    type="button"
                    className="palette-btn palette-btn-more"
                    onClick={() => addAction(type)}
                  >
                    <span className="palette-icon"><Icon size={18} /></span>
                    <span>
                      <strong>{option.label}</strong>
                      <small>{option.hint}</small>
                    </span>
                    <Plus size={16} className="palette-plus" />
                  </button>
                );
              })}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
