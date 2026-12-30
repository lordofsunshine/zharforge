import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Ban,
  ChevronDown,
  GripVertical,
  Info,
  MessageSquareText,
  ShieldCheck,
  Smile,
  Trash2,
  UserMinus,
  UserPlus,
  UserX
} from 'lucide-react';
import { BAN_DELETE_OPTIONS, EMOJI_PRESETS } from './constants.js';
import { SendMessageFields } from './SendMessageFields.jsx';

const ACTION_META = {
  send_message: {
    label: 'Send message',
    icon: MessageSquareText
  },
  add_reaction: {
    label: 'Add reaction',
    icon: Smile
  },
  add_role: {
    label: 'Add role',
    icon: UserPlus
  },
  remove_role: {
    label: 'Remove role',
    icon: UserMinus
  },
  kick_member: {
    label: 'Kick member',
    icon: UserX
  },
  ban_member: {
    label: 'Ban member',
    icon: Ban
  }
};

function summarizeAction(action) {
  if (action.type === 'send_message') {
    const parts = [];
    if (action.embed?.enabled) parts.push('Embed');
    const buttonCount = action.buttons?.length || 0;
    if (buttonCount) parts.push(`${buttonCount} ${buttonCount === 1 ? 'button' : 'buttons'}`);
    const fileCount = action.attachments?.length || 0;
    if (fileCount) parts.push(`${fileCount} ${fileCount === 1 ? 'file' : 'files'}`);
    return parts.length ? parts.join(', ') : 'Text only';
  }
  if (action.type === 'add_reaction') return action.emoji ? `React with ${action.emoji}` : 'Choose an emoji';
  if (action.type === 'add_role' || action.type === 'remove_role') {
    return action.roleId ? `Role ID ${action.roleId}` : 'Choose a role';
  }
  if (action.type === 'kick_member') {
    return action.reason ? `Reason: ${action.reason}` : 'Remove from server';
  }
  if (action.type === 'ban_member') {
    const parts = [];
    if (action.deleteMessageSeconds > 0) parts.push('Delete recent messages');
    if (action.reason) parts.push(`Reason: ${action.reason}`);
    return parts.length ? parts.join(' · ') : 'Ban from server';
  }
  return 'Configure action';
}

export function ActionCard({
  action,
  index,
  total,
  uploads,
  onChange,
  onMove,
  onRemove,
  onUploadFiles,
  uploading,
  onRemoveAttachment,
  discordOptions
}) {
  const [collapsed, setCollapsed] = useState(false);
  const meta = ACTION_META[action.type] || ACTION_META.send_message;
  const Icon = meta.icon;

  return (
    <article className={`action-card${collapsed ? ' is-collapsed' : ''}`}>
      <header className="action-head">
        <span className="action-grip" aria-hidden="true"><GripVertical size={15} /></span>
        <span className="action-icon"><Icon size={16} /></span>
        <div className="action-title">
          <h3>{meta.label}</h3>
          <p>{summarizeAction(action)}</p>
        </div>
        <div className="action-controls">
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            title="Move action up"
            aria-label="Move action up"
          >
            <ArrowUp size={15} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            title="Move action down"
            aria-label="Move action down"
          >
            <ArrowDown size={15} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn-sm action-collapse-btn"
            onClick={() => setCollapsed((value) => !value)}
            title={collapsed ? 'Expand action' : 'Collapse action'}
            aria-label={collapsed ? 'Expand action' : 'Collapse action'}
            aria-expanded={!collapsed}
          >
            <ChevronDown size={16} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn-sm icon-btn-danger"
            onClick={onRemove}
            title="Delete action"
            aria-label="Delete action"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </header>

      <div className="action-body-wrap">
        <div className="action-body-inner" inert={collapsed ? true : undefined}>
          {action.type === 'send_message' && (
            <SendMessageFields
              action={action}
              uploads={uploads}
              onPatch={(patch) => onChange({ ...action, ...patch })}
              onFiles={onUploadFiles}
              onRemoveAttachment={onRemoveAttachment}
              uploading={uploading}
              discordOptions={discordOptions}
            />
          )}

          {action.type === 'add_reaction' && (
            <div className="action-body">
              <div className="field">
                <label htmlFor={`emoji-${action.id}`}>Emoji</label>
                <div className="emoji-field">
                  <input
                    id={`emoji-${action.id}`}
                    className="input emoji-input"
                    type="text"
                    value={action.emoji}
                    onChange={(event) => onChange({ ...action, emoji: event.target.value.slice(0, 100) })}
                    placeholder="👍"
                    maxLength={100}
                    autoComplete="off"
                  />
                  <div className="emoji-presets" aria-label="Emoji presets">
                    {EMOJI_PRESETS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        className={`emoji-btn${action.emoji === emoji ? ' active' : ''}`}
                        onClick={() => onChange({ ...action, emoji })}
                        aria-label={`Use ${emoji}`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
                <span className="field-hint">You can paste any standard emoji or a custom Discord emoji in the form name:id. With keyword triggers it reacts to the user's message; with slash commands it reacts to the bot's last sent message.</span>
              </div>
            </div>
          )}

          {(action.type === 'add_role' || action.type === 'remove_role') && (
            <div className="action-body">
              <div className="field">
                <label htmlFor={`role-${action.id}`}>Role</label>
                {discordOptions?.roles?.length > 0 && (
                  <select
                    className="select"
                    value={discordOptions.roles.some((role) => role.id === action.roleId) ? action.roleId : ''}
                    onChange={(event) => onChange({ ...action, roleId: event.target.value })}
                  >
                    <option value="">Choose a role from the test server</option>
                    {discordOptions.roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                  </select>
                )}
                <div className="input-icon-wrap">
                  <ShieldCheck size={16} />
                  <input
                    id={`role-${action.id}`}
                    className="input input-mono input-with-icon"
                    type="text"
                    inputMode="numeric"
                    value={action.roleId}
                    onChange={(event) => onChange({ ...action, roleId: event.target.value.replace(/[^\d]/g, '').slice(0, 20) })}
                    placeholder="Enter a Role ID"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </div>
                <span className="field-hint">Right-click a role in Discord with Developer Mode on, then Copy Role ID. The bot's role must sit above the target role, and the bot needs Manage Roles permission.</span>
              </div>
            </div>
          )}

          {(action.type === 'kick_member' || action.type === 'ban_member') && (
            <div className="action-body">
              <div className="field">
                <label htmlFor={`reason-${action.id}`}>Reason (optional)</label>
                <input
                  id={`reason-${action.id}`}
                  className="input"
                  type="text"
                  value={action.reason || ''}
                  onChange={(event) => onChange({ ...action, reason: event.target.value.slice(0, 512) })}
                  placeholder={action.type === 'kick_member' ? 'Repeated rule violations' : 'Serious rule violations'}
                  maxLength={512}
                  autoComplete="off"
                />
                <span className="field-hint">Shown in the Discord audit log. Variables such as {'{user}'} and {'{server}'} work here too. The target is the user who triggered the flow.</span>
              </div>
              {action.type === 'ban_member' && (
                <div className="field">
                  <label htmlFor={`ban-delete-${action.id}`}>Delete recent messages</label>
                  <select
                    id={`ban-delete-${action.id}`}
                    className="select"
                    value={Number(action.deleteMessageSeconds) || 0}
                    onChange={(event) => onChange({ ...action, deleteMessageSeconds: Number(event.target.value) })}
                  >
                    {BAN_DELETE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                  <span className="field-hint">Discord removes messages this user sent in the selected window. This cannot be undone.</span>
                </div>
              )}
              <div className="soft-note soft-note-warn">
                <Info size={16} />
                <span>
                  {action.type === 'kick_member'
                    ? 'The bot needs the Kick Members permission, and its role must be above the target member. Server owners and the bot itself cannot be kicked.'
                    : 'The bot needs the Ban Members permission, and its role must be above the target member. Server owners and the bot itself cannot be banned.'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
