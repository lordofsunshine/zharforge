import { useId } from 'react';
import { Info, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import {
  MAX_MODAL_FIELDS,
  MAX_POLL_ANSWERS,
  createModalField
} from './constants.js';
import { MemberActionFields } from './MemberActionFields.jsx';

function DestinationFields({ action, onPatch, discordOptions, allowDm = false, label = 'Send to' }) {
  const channels = (discordOptions?.channels || []).filter((channel) => channel.type !== 2);
  const destinations = [
    { value: 'current', label: 'Current channel' },
    { value: 'channel', label: 'Specific channel' },
    ...(allowDm ? [{ value: 'dm', label: 'Direct message' }] : [])
  ];
  return (
    <div className="extra-destination">
      <div className="field">
        <label htmlFor={`extra-destination-${action.id}`}>{label}</label>
        <select
          id={`extra-destination-${action.id}`}
          className="select"
          value={action.destination || 'current'}
          onChange={(event) => onPatch({ destination: event.target.value })}
        >
          {destinations.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
      </div>
      {action.destination === 'channel' && (
        <div className="extra-channel-fields">
          {channels.length > 0 && (
            <div className="field">
              <label htmlFor={`extra-channel-select-${action.id}`}>Channel from test server</label>
              <select
                id={`extra-channel-select-${action.id}`}
                className="select"
                value={channels.some((channel) => channel.id === action.channelId) ? action.channelId : ''}
                onChange={(event) => onPatch({ channelId: event.target.value })}
              >
                <option value="">Choose a channel</option>
                {channels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
              </select>
            </div>
          )}
          <div className="field">
            <label htmlFor={`extra-channel-id-${action.id}`}>Channel ID</label>
            <input
              id={`extra-channel-id-${action.id}`}
              className="input input-mono"
              type="text"
              inputMode="numeric"
              value={action.channelId || ''}
              onChange={(event) => onPatch({ channelId: event.target.value.replace(/[^\d]/g, '').slice(0, 20) })}
              placeholder="Channel ID"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        </div>
      )}
      <span className="field-hint">
        {action.destination === 'dm'
          ? 'The user receives this privately from the bot.'
          : action.destination === 'channel'
            ? 'The bot must be able to view and send messages in this channel.'
            : 'Uses the channel where the trigger happened.'}
      </span>
    </div>
  );
}

function ChannelFields(props) {
  return <DestinationFields {...props} />;
}

function RoleFields({ action, onPatch, discordOptions, idPrefix, requiredLabel = 'Role' }) {
  const roles = discordOptions?.roles || [];
  return (
    <>
      {roles.length > 0 && (
        <div className="field">
          <label htmlFor={`${idPrefix}-select-${action.id}`}>Role from test server</label>
          <select
            id={`${idPrefix}-select-${action.id}`}
            className="select"
            value={roles.some((role) => role.id === action.roleId) ? action.roleId : ''}
            onChange={(event) => onPatch({ roleId: event.target.value })}
          >
            <option value="">Choose a role</option>
            {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
          </select>
        </div>
      )}
      <div className="field">
        <label htmlFor={`${idPrefix}-${action.id}`}>{requiredLabel} ID</label>
        <div className="input-icon-wrap">
          <ShieldCheck size={16} />
          <input
            id={`${idPrefix}-${action.id}`}
            className="input input-mono input-with-icon"
            type="text"
            inputMode="numeric"
            value={action.roleId || ''}
            onChange={(event) => onPatch({ roleId: event.target.value.replace(/[^\d]/g, '').slice(0, 20) })}
            placeholder="Enter a Role ID"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <span className="field-hint">The bot needs Manage Roles, and its role must be above the selected role.</span>
      </div>
    </>
  );
}

function numberPatch(value, key, min, max, onPatch) {
  const parsed = Number(value);
  onPatch({ [key]: Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : min });
}

export function ExtraActionEditor({ action, onPatch, discordOptions }) {
  const uid = useId().replace(/:/g, '');
  const patch = (next) => onPatch(next);

  if (action.type === 'set_variable') {
    return (
      <div className="action-body">
        <div className="extra-grid extra-grid-two">
          <div className="field">
            <label htmlFor={`var-scope-${action.id}`}>Scope</label>
            <select
              id={`var-scope-${action.id}`}
              className="select"
              value={action.scope || 'user'}
              onChange={(event) => patch({ scope: event.target.value })}
            >
              <option value="user">Each user separately</option>
              <option value="server">Whole server</option>
            </select>
            <span className="field-hint">User variables are tracked per server. Server variables are shared by everyone.</span>
          </div>
          <div className="field">
            <label htmlFor={`var-op-${action.id}`}>Operation</label>
            <select
              id={`var-op-${action.id}`}
              className="select"
              value={action.operation || 'set'}
              onChange={(event) => patch({ operation: event.target.value })}
            >
              <option value="set">Set value</option>
              <option value="add">Add to number</option>
              <option value="delete">Delete variable</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor={`var-key-${action.id}`}>Variable key</label>
          <input
            id={`var-key-${action.id}`}
            className="input input-mono"
            type="text"
            value={action.key || ''}
            onChange={(event) => patch({ key: event.target.value.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 48) })}
            placeholder="points"
            maxLength={48}
            autoComplete="off"
            spellCheck={false}
          />
          <span className="field-hint">Letters, numbers, dots, hyphens, underscores. Read it in messages with {'{userVar:key}'} or {'{serverVar:key}'}.</span>
        </div>
        {action.operation !== 'delete' && (
          <div className="field">
            <label htmlFor={`var-value-${action.id}`}>{action.operation === 'add' ? 'Amount to add' : 'Value'}</label>
            <input
              id={`var-value-${action.id}`}
              className="input"
              type={action.operation === 'add' ? 'number' : 'text'}
              step={action.operation === 'add' ? 'any' : undefined}
              value={action.value || ''}
              onChange={(event) => patch({ value: event.target.value.slice(0, 2000) })}
              placeholder={action.operation === 'add' ? '1' : 'Hello {username}'}
              maxLength={2000}
              autoComplete="off"
            />
            <span className="field-hint">Variables and modal fields are inserted at runtime. Use Add to number for counters and XP-style values.</span>
          </div>
        )}
      </div>
    );
  }

  if (action.type === 'add_xp') {
    return (
      <div className="action-body">
        <div className="field">
          <label htmlFor={`xp-amount-${action.id}`}>XP amount</label>
          <input
            id={`xp-amount-${action.id}`}
            className="input"
            type="number"
            min="1"
            max="100000"
            step="1"
            value={action.amount ?? 10}
            onChange={(event) => numberPatch(event.target.value, 'amount', 1, 100000, patch)}
          />
          <span className="field-hint">Adds XP to the user who triggered the flow. Level is calculated from total XP. Use {'{xp}'} and {'{level}'} in messages.</span>
        </div>
      </div>
    );
  }

  if (action.type === 'add_balance') {
    return (
      <div className="action-body">
        <div className="field">
          <label htmlFor={`balance-amount-${action.id}`}>Balance change</label>
          <input
            id={`balance-amount-${action.id}`}
            className="input"
            type="number"
            min="-1000000000"
            max="1000000000"
            step="1"
            value={action.amount ?? 10}
            onChange={(event) => numberPatch(event.target.value, 'amount', -1000000000, 1000000000, patch)}
          />
          <span className="field-hint">Use a negative number to subtract. Balance never drops below zero. Read it with {'{balance}'}.</span>
        </div>
      </div>
    );
  }

  if (action.type === 'temp_role') {
    return (
      <div className="action-body">
        <RoleFields action={action} onPatch={patch} discordOptions={discordOptions} idPrefix="temp-role" requiredLabel="Role" />
        <MemberActionFields action={action} onPatch={patch} discordOptions={discordOptions} idPrefix="temp-role" />
        <div className="field">
          <label htmlFor={`temp-role-duration-${action.id}`}>Remove after (minutes)</label>
          <input
            id={`temp-role-duration-${action.id}`}
            className="input"
            type="number"
            min="1"
            max="43200"
            step="1"
            value={action.durationMinutes ?? 60}
            onChange={(event) => numberPatch(event.target.value, 'durationMinutes', 1, 43200, patch)}
          />
          <span className="field-hint">The role is added right away and removed automatically after this delay. Schedules are saved across bot restarts.</span>
        </div>
      </div>
    );
  }

  if (action.type === 'timeout_member') {
    return (
      <div className="action-body">
        <MemberActionFields action={action} onPatch={patch} discordOptions={discordOptions} idPrefix="timeout" />
        <div className="field">
          <label htmlFor={`timeout-duration-${action.id}`}>Timeout duration (minutes)</label>
          <input
            id={`timeout-duration-${action.id}`}
            className="input"
            type="number"
            min="1"
            max="40320"
            step="1"
            value={action.durationMinutes ?? 10}
            onChange={(event) => numberPatch(event.target.value, 'durationMinutes', 1, 40320, patch)}
          />
          <span className="field-hint">Discord removes the timeout automatically when it expires. Up to 28 days. The bot needs Moderate Members and a role above the target.</span>
        </div>
        <div className="field">
          <label htmlFor={`timeout-reason-${action.id}`}>Reason (optional)</label>
          <input
            id={`timeout-reason-${action.id}`}
            className="input"
            type="text"
            value={action.reason || ''}
            onChange={(event) => patch({ reason: event.target.value.slice(0, 512) })}
            placeholder="Cool down and read the rules"
            maxLength={512}
            autoComplete="off"
          />
          <span className="field-hint">Shown in the audit log. Variables work here.</span>
        </div>
        <div className="soft-note soft-note-warn">
          <Info size={16} />
          <span>Server owners and the bot itself cannot be timed out.</span>
        </div>
      </div>
    );
  }

  if (action.type === 'temp_channel') {
    return (
      <div className="action-body">
        <div className="field">
          <label htmlFor={`temp-channel-name-${action.id}`}>Channel name</label>
          <input
            id={`temp-channel-name-${action.id}`}
            className="input"
            type="text"
            value={action.name || ''}
            onChange={(event) => patch({ name: event.target.value.slice(0, 90) })}
            placeholder="temp-{username}"
            maxLength={90}
            autoComplete="off"
          />
          <span className="field-hint">Variables are supported. The bot needs Manage Channels.</span>
        </div>
        <div className="extra-grid extra-grid-two">
          <div className="field">
            <label htmlFor={`temp-channel-kind-${action.id}`}>Channel type</label>
            <select
              id={`temp-channel-kind-${action.id}`}
              className="select"
              value={action.kind || 'text'}
              onChange={(event) => patch({ kind: event.target.value })}
            >
              <option value="text">Text channel</option>
              <option value="voice">Voice channel</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor={`temp-channel-duration-${action.id}`}>Delete after (minutes)</label>
            <input
              id={`temp-channel-duration-${action.id}`}
              className="input"
              type="number"
              min="1"
              max="43200"
              step="1"
              value={action.durationMinutes ?? 60}
              onChange={(event) => numberPatch(event.target.value, 'durationMinutes', 1, 43200, patch)}
            />
          </div>
        </div>
        <label className="send-check">
          <input
            type="checkbox"
            checked={Boolean(action.private)}
            onChange={(event) => patch({ private: event.target.checked })}
          />
          <span>Private channel: only the bot and the user who triggered the flow can view it</span>
        </label>
      </div>
    );
  }

  if (action.type === 'send_poll') {
    const answers = Array.isArray(action.answers) ? action.answers : [];
    const updateAnswer = (index, value) => {
      patch({ answers: answers.map((answer, answerIndex) => (answerIndex === index ? value.slice(0, 55) : answer)) });
    };
    const addAnswer = () => {
      if (answers.length >= MAX_POLL_ANSWERS) return;
      patch({ answers: [...answers, ''] });
    };
    const removeAnswer = (index) => {
      if (answers.length <= 2) return;
      patch({ answers: answers.filter((_, answerIndex) => answerIndex !== index) });
    };
    return (
      <div className="action-body">
        <ChannelFields action={action} onPatch={patch} discordOptions={discordOptions} allowDm label="Poll destination" />
        <div className="field">
          <label htmlFor={`poll-question-${action.id}`}>Question</label>
          <input
            id={`poll-question-${action.id}`}
            className="input"
            type="text"
            value={action.question || ''}
            onChange={(event) => patch({ question: event.target.value.slice(0, 300) })}
            placeholder="What should we build next?"
            maxLength={300}
            autoComplete="off"
          />
        </div>
        <div className="field">
          <span className="extra-label">Answers ({answers.length} of {MAX_POLL_ANSWERS})</span>
          <div className="extra-list">
            {answers.map((answer, index) => (
              <div key={index} className="extra-row">
                <span className="extra-row-index">{index + 1}</span>
                <input
                  className="input"
                  type="text"
                  value={answer}
                  onChange={(event) => updateAnswer(index, event.target.value)}
                  placeholder={`Answer ${index + 1}`}
                  maxLength={55}
                  aria-label={`Poll answer ${index + 1}`}
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="icon-btn icon-btn-sm icon-btn-danger"
                  onClick={() => removeAnswer(index)}
                  disabled={answers.length <= 2}
                  title="Remove answer"
                  aria-label={`Remove answer ${index + 1}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="send-add-button" onClick={addAnswer} disabled={answers.length >= MAX_POLL_ANSWERS}>
            <Plus size={14} /> Add answer
          </button>
        </div>
        <div className="extra-grid extra-grid-two">
          <div className="field">
            <label htmlFor={`poll-duration-${action.id}`}>Duration (hours)</label>
            <input
              id={`poll-duration-${action.id}`}
              className="input"
              type="number"
              min="1"
              max="768"
              step="1"
              value={action.durationHours ?? 24}
              onChange={(event) => numberPatch(event.target.value, 'durationHours', 1, 768, patch)}
            />
          </div>
          <label className="send-check extra-check-align">
            <input
              type="checkbox"
              checked={Boolean(action.allowMultiselect)}
              onChange={(event) => patch({ allowMultiselect: event.target.checked })}
            />
            <span>Allow multiple answers</span>
          </label>
        </div>
      </div>
    );
  }

  if (action.type === 'start_giveaway') {
    return (
      <div className="action-body">
        <ChannelFields action={action} onPatch={patch} discordOptions={discordOptions} label="Giveaway destination" />
        <div className="field">
          <label htmlFor={`giveaway-prize-${action.id}`}>Prize</label>
          <input
            id={`giveaway-prize-${action.id}`}
            className="input"
            type="text"
            value={action.prize || ''}
            onChange={(event) => patch({ prize: event.target.value.slice(0, 200) })}
            placeholder="Nitro Classic"
            maxLength={200}
            autoComplete="off"
          />
        </div>
        <div className="field">
          <label htmlFor={`giveaway-description-${action.id}`}>Description (optional)</label>
          <textarea
            id={`giveaway-description-${action.id}`}
            className="textarea"
            rows={2}
            value={action.description || ''}
            onChange={(event) => patch({ description: event.target.value.slice(0, 1000) })}
            placeholder="How winners are picked or when prizes are sent."
            maxLength={1000}
          />
        </div>
        <div className="extra-grid extra-grid-two">
          <div className="field">
            <label htmlFor={`giveaway-duration-${action.id}`}>Duration (minutes)</label>
            <input
              id={`giveaway-duration-${action.id}`}
              className="input"
              type="number"
              min="1"
              max="43200"
              step="1"
              value={action.durationMinutes ?? 60}
              onChange={(event) => numberPatch(event.target.value, 'durationMinutes', 1, 43200, patch)}
            />
          </div>
          <div className="field">
            <label htmlFor={`giveaway-winners-${action.id}`}>Winners</label>
            <input
              id={`giveaway-winners-${action.id}`}
              className="input"
              type="number"
              min="1"
              max="20"
              step="1"
              value={action.winners ?? 1}
              onChange={(event) => numberPatch(event.target.value, 'winners', 1, 20, patch)}
            />
          </div>
        </div>
        <div className="soft-note">
          <Info size={16} />
          <span>Members click the entry button to join or leave. Winners are drawn and announced automatically when the timer ends, even after a restart.</span>
        </div>
      </div>
    );
  }

  if (action.type === 'send_suggestion') {
    return (
      <div className="action-body">
        <ChannelFields action={action} onPatch={patch} discordOptions={discordOptions} label="Suggestion destination" />
        <div className="field">
          <label htmlFor={`suggestion-text-${action.id}`}>Suggestion text</label>
          <textarea
            id={`suggestion-text-${action.id}`}
            className="textarea"
            rows={3}
            value={action.text || ''}
            onChange={(event) => patch({ text: event.target.value.slice(0, 1000) })}
            placeholder="Add a suggestions channel or a movie night event."
            maxLength={1000}
          />
          <span className="field-hint">Posted as an embed with upvote and downvote buttons. Members can change or remove their vote.</span>
        </div>
      </div>
    );
  }

  if (action.type === 'show_modal') {
    const fields = Array.isArray(action.fields) ? action.fields : [];
    const updateField = (index, patchField) => {
      patch({
        fields: fields.map((field, fieldIndex) => (
          fieldIndex === index ? { ...field, ...patchField } : field
        ))
      });
    };
    const addField = () => {
      if (fields.length >= MAX_MODAL_FIELDS) return;
      patch({ fields: [...fields, createModalField(fields)] });
    };
    const removeField = (index) => {
      if (fields.length <= 1) return;
      patch({ fields: fields.filter((_, fieldIndex) => fieldIndex !== index) });
    };
    return (
      <div className="action-body">
        <div className="extra-grid extra-grid-two">
          <div className="field">
            <label htmlFor={`modal-title-${action.id}`}>Modal title</label>
            <input
              id={`modal-title-${action.id}`}
              className="input"
              type="text"
              value={action.title || ''}
              onChange={(event) => patch({ title: event.target.value.slice(0, 45) })}
              placeholder="Feedback form"
              maxLength={45}
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label htmlFor={`modal-custom-id-${action.id}`}>Custom ID (optional)</label>
            <input
              id={`modal-custom-id-${action.id}`}
              className="input input-mono"
              type="text"
              value={action.customId || ''}
              onChange={(event) => patch({ customId: event.target.value.replace(/[^a-zA-Z0-9_:-]/g, '').slice(0, 100) })}
              placeholder="Generated automatically"
              maxLength={100}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        </div>
        <div className="field">
          <span className="extra-label">Fields ({fields.length} of {MAX_MODAL_FIELDS})</span>
          <div className="extra-list">
            {fields.map((field, index) => (
              <div key={`${field.id}-${index}`} className="extra-option-card">
                <div className="extra-option-head">
                  <strong>Field {index + 1}</strong>
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm icon-btn-danger"
                    onClick={() => removeField(index)}
                    disabled={fields.length <= 1}
                    title="Remove field"
                    aria-label={`Remove field ${index + 1}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="extra-grid extra-grid-two">
                  <div className="field">
                    <label htmlFor={`modal-field-id-${action.id}-${index}`}>Field ID</label>
                    <input
                      id={`modal-field-id-${action.id}-${index}`}
                      className="input input-mono"
                      type="text"
                      value={field.id || ''}
                      onChange={(event) => updateField(index, { id: event.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) })}
                      placeholder={`field${index + 1}`}
                      maxLength={32}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`modal-field-label-${action.id}-${index}`}>Label</label>
                    <input
                      id={`modal-field-label-${action.id}-${index}`}
                      className="input"
                      type="text"
                      value={field.label || ''}
                      onChange={(event) => updateField(index, { label: event.target.value.slice(0, 45) })}
                      placeholder="Your answer"
                      maxLength={45}
                      autoComplete="off"
                    />
                  </div>
                </div>
                <div className="extra-grid extra-grid-two">
                  <div className="field">
                    <label htmlFor={`modal-field-style-${action.id}-${index}`}>Input type</label>
                    <select
                      id={`modal-field-style-${action.id}-${index}`}
                      className="select"
                      value={field.style || 'short'}
                      onChange={(event) => updateField(index, { style: event.target.value })}
                    >
                      <option value="short">Short text</option>
                      <option value="paragraph">Paragraph</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`modal-field-max-${action.id}-${index}`}>Max length (0 = default)</label>
                    <input
                      id={`modal-field-max-${action.id}-${index}`}
                      className="input"
                      type="number"
                      min="0"
                      max="4000"
                      step="1"
                      value={field.maxLength ?? 0}
                      onChange={(event) => numberPatch(event.target.value, 'maxLength', 0, 4000, updateField.bind(null, index))}
                    />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor={`modal-field-placeholder-${action.id}-${index}`}>Placeholder (optional)</label>
                  <input
                    id={`modal-field-placeholder-${action.id}-${index}`}
                    className="input"
                    type="text"
                    value={field.placeholder || ''}
                    onChange={(event) => updateField(index, { placeholder: event.target.value.slice(0, 100) })}
                    placeholder="Hint shown inside the input"
                    maxLength={100}
                    autoComplete="off"
                  />
                </div>
                <label className="send-check">
                  <input
                    type="checkbox"
                    checked={field.required !== false}
                    onChange={(event) => updateField(index, { required: event.target.checked })}
                  />
                  <span>Required field</span>
                </label>
              </div>
            ))}
          </div>
          <button type="button" className="send-add-button" onClick={addField} disabled={fields.length >= MAX_MODAL_FIELDS}>
            <Plus size={14} /> Add field
          </button>
        </div>
        <div className="soft-note">
          <Info size={16} />
          <span>A modal must be the first action in a slash command or component flow. Read submitted values later with {'{modal.fieldId}'}. Only 1-5 text inputs are supported per form.</span>
        </div>
      </div>
    );
  }

  return null;
}
