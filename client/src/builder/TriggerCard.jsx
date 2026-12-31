import { Hash, Info, Terminal, Timer, UserPlus } from 'lucide-react';
import {
  EMOJI_PRESETS,
  TRIGGER_GROUPS,
  TRIGGER_OPTIONS,
  createTrigger
} from './constants.js';

const TRIGGER_LABELS = Object.fromEntries(TRIGGER_OPTIONS.map((option) => [option.type, option.label]));

export function TriggerCard({ flow, usedCommandNames, onChange, discordOptions }) {
  const { trigger } = flow;
  const option = TRIGGER_OPTIONS.find((item) => item.type === trigger.type);
  const roles = discordOptions?.roles || [];
  const voiceChannels = (discordOptions?.channels || []).filter((channel) => channel.type === 2);

  const switchType = (type) => {
    if (!type || type === trigger.type) return;
    onChange({ ...flow, trigger: createTrigger(type, usedCommandNames) });
  };

  const setTrigger = (nextTrigger) => {
    onChange({ ...flow, trigger: nextTrigger });
  };

  const updateCommand = (patch) => {
    setTrigger({ type: 'command', command: { ...trigger.command, ...patch } });
  };

  const updateKeyword = (patch) => {
    setTrigger({ type: 'keyword', keyword: { ...trigger.keyword, ...patch } });
  };

  const updateReaction = (patch) => {
    setTrigger({ type: 'reaction', reaction: { ...trigger.reaction, ...patch } });
  };

  const updateCustom = (key, patch) => {
    setTrigger({ type: key, [key]: { ...trigger[key], ...patch } });
  };

  const updateRole = (patch) => {
    setTrigger({ type: 'role', role: { ...trigger.role, ...patch } });
  };

  const updateVoice = (patch) => {
    setTrigger({ type: 'voice', voice: { ...trigger.voice, ...patch } });
  };

  const setCooldown = (value) => {
    const parsed = Number(value);
    onChange({ ...flow, cooldown: Number.isFinite(parsed) ? Math.min(3600, Math.max(0, Math.round(parsed))) : 0 });
  };

  return (
    <section className="builder-card trigger-card">
      <div className="card-head">
        <span className="card-icon"><Terminal size={19} /></span>
        <div className="card-head-text">
          <h2>Trigger</h2>
          <p>Choose what starts this flow.</p>
        </div>
        <span className="card-step">Step 1</span>
      </div>

      <div className="trigger-picker">
        <label htmlFor={`trigger-type-${flow.id}`}>Trigger type</label>
        <select
          id={`trigger-type-${flow.id}`}
          className="select trigger-type-select"
          value={trigger.type}
          onChange={(event) => switchType(event.target.value)}
        >
          {TRIGGER_GROUPS.map((group) => (
            <optgroup key={group.id} label={group.label}>
              {group.types.map((type) => (
                <option key={type} value={type}>{TRIGGER_LABELS[type]}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <span className="field-hint">{option?.hint || 'Choose how this flow starts.'}</span>
      </div>

      {trigger.type === 'command' && (
        <div className="trigger-fields">
          <div className="field-row">
            <div className="field">
              <label htmlFor="command-name">Command name</label>
              <div className="input-prefix-wrap">
                <span className="input-prefix">/</span>
                <input
                  id="command-name"
                  className="input input-with-prefix input-mono"
                  type="text"
                  value={trigger.command.name}
                  onChange={(event) => updateCommand({ name: event.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32) })}
                  placeholder="hello"
                  maxLength={32}
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              <span className="field-hint">Lowercase letters, numbers, hyphens, underscores. 1–32 characters.</span>
            </div>
            <div className="field">
              <label htmlFor="command-description">Command description</label>
              <input
                id="command-description"
                className="input"
                type="text"
                value={trigger.command.description}
                onChange={(event) => updateCommand({ description: event.target.value.slice(0, 100) })}
                placeholder="Say hello to the bot"
                maxLength={100}
                autoComplete="off"
              />
              <span className="field-hint">Shown in Discord's command picker. Up to 100 characters.</span>
            </div>
          </div>
          <div className="soft-note">
            <Info size={16} />
            <span>Global slash commands can take a few minutes to appear in Discord. Add a <b>Test Server ID</b> in Bot settings to publish them instantly to one server.</span>
          </div>
        </div>
      )}

      {trigger.type === 'keyword' && (
        <div className="trigger-fields">
          <div className="field-row">
            <div className="field">
              <label htmlFor="keyword-text">Keyword or phrase</label>
              <input
                id="keyword-text"
                className="input"
                type="text"
                value={trigger.keyword.text}
                onChange={(event) => updateKeyword({ text: event.target.value.slice(0, 200) })}
                placeholder="hello"
                maxLength={200}
                autoComplete="off"
              />
              <span className="field-hint">The bot replies when a message matches this text.</span>
            </div>
            <div className="field">
              <label htmlFor="keyword-match">Match rule</label>
              <select
                id="keyword-match"
                className="select"
                value={trigger.keyword.match}
                onChange={(event) => updateKeyword({ match: event.target.value })}
              >
                <option value="contains">Message contains keyword</option>
                <option value="exact">Message equals keyword</option>
                <option value="starts_with">Message starts with keyword</option>
              </select>
              <span className="field-hint">Useful for greetings, FAQs, and simple auto-replies.</span>
            </div>
          </div>
          <div className="toggle-row">
            <label className="check-row">
              <input
                type="checkbox"
                checked={trigger.keyword.caseSensitive}
                onChange={(event) => updateKeyword({ caseSensitive: event.target.checked })}
              />
              <span>
                <strong>Case sensitive</strong>
                <small>Match "Hello" and "hello" differently.</small>
              </span>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={trigger.keyword.ignoreBots}
                onChange={(event) => updateKeyword({ ignoreBots: event.target.checked })}
              />
              <span>
                <strong>Ignore other bots</strong>
                <small>Prevents bot-to-bot reply loops.</small>
              </span>
            </label>
          </div>
          <div className="soft-note soft-note-warn">
            <Info size={16} />
            <span>Keyword triggers need the <b>Message Content Intent</b> enabled in your application's Bot settings in the <a href="https://discord.com/developers/applications" target="_blank" rel="noreferrer">Discord Developer Portal</a>. Without it, the bot will report an intents error on start.</span>
          </div>
        </div>
      )}

      {trigger.type === 'welcome' && (
        <div className="trigger-fields">
          <div className="soft-note">
            <Info size={16} />
            <span>Runs whenever a new member joins your server. The message goes to the server's system channel, the first available text channel, or a specific <b>Channel ID</b> set in the Send message action.</span>
          </div>
          <div className="soft-note soft-note-warn">
            <Info size={16} />
            <span>Welcome triggers need the <b>Server Members Intent</b> enabled in your application's Bot settings in the <a href="https://discord.com/developers/applications" target="_blank" rel="noreferrer">Discord Developer Portal</a>.</span>
          </div>
        </div>
      )}

      {trigger.type === 'leave' && (
        <div className="trigger-fields">
          <div className="soft-note">
            <Info size={16} />
            <span>Runs when a member leaves or is removed from the server. Use {'{user}'}, {'{username}'}, and {'{server}'} in messages.</span>
          </div>
          <div className="soft-note soft-note-warn">
            <Info size={16} />
            <span>Member leave triggers need the <b>Server Members Intent</b> enabled in your application's Bot settings in the <a href="https://discord.com/developers/applications" target="_blank" rel="noreferrer">Discord Developer Portal</a>.</span>
          </div>
        </div>
      )}

      {trigger.type === 'reaction' && (
        <div className="trigger-fields">
          <div className="field-row">
            <div className="field">
              <label htmlFor="trigger-reaction-emoji">Emoji (optional)</label>
              <input
                id="trigger-reaction-emoji"
                className="input"
                type="text"
                value={trigger.reaction.emoji}
                onChange={(event) => updateReaction({ emoji: event.target.value.slice(0, 100) })}
                placeholder="Leave empty to match any emoji"
                maxLength={100}
                autoComplete="off"
              />
              <span className="field-hint">Paste an emoji, or use custom format name:id. Empty matches every reaction.</span>
              <div className="emoji-presets trigger-emoji-presets" aria-label="Emoji presets">
                {EMOJI_PRESETS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className={`emoji-btn${trigger.reaction.emoji === emoji ? ' active' : ''}`}
                    onClick={() => updateReaction({ emoji })}
                    aria-label={`Use ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label htmlFor="trigger-reaction-action">When it happens</label>
              <select
                id="trigger-reaction-action"
                className="select"
                value={trigger.reaction.action}
                onChange={(event) => updateReaction({ action: event.target.value })}
              >
                <option value="both">Added or removed</option>
                <option value="add">Reaction added</option>
                <option value="remove">Reaction removed</option>
              </select>
              <span className="field-hint">Runs every time a member adds or removes a matching reaction.</span>
              <label className="check-row trigger-check-row">
                <input
                  type="checkbox"
                  checked={trigger.reaction.ignoreBots}
                  onChange={(event) => updateReaction({ ignoreBots: event.target.checked })}
                />
                <span>
                  <strong>Ignore bots</strong>
                  <small>Skip reactions from other bot accounts.</small>
                </span>
              </label>
            </div>
          </div>
          <div className="soft-note">
            <Info size={16} />
            <span>Starboard in Bot settings also uses reactions. No privileged intent is needed for reaction triggers.</span>
          </div>
        </div>
      )}

      {(trigger.type === 'button' || trigger.type === 'select' || trigger.type === 'modal') && (
        <div className="trigger-fields">
          <div className="field">
            <label htmlFor={`trigger-${trigger.type}-custom-id`}>Custom ID (optional)</label>
            <input
              id={`trigger-${trigger.type}-custom-id`}
              className="input input-mono"
              type="text"
              value={trigger[trigger.type]?.customId || ''}
              onChange={(event) => updateCustom(trigger.type, { customId: event.target.value.slice(0, 100) })}
              placeholder="Leave empty to match any"
              maxLength={100}
              autoComplete="off"
              spellCheck={false}
            />
            <span className="field-hint">
              {trigger.type === 'button' && 'Match a button custom ID. Flow buttons use the ID shown after clicking them. Empty matches any button click.'}
              {trigger.type === 'select' && 'Match a select menu custom ID. Select menus created by Send message use a generated ID. Empty matches any select menu.'}
              {trigger.type === 'modal' && 'Match the modal custom ID. Show modal actions without a custom ID open a modal with a generated ID. Empty matches any modal submit.'}
            </span>
          </div>
          <div className="soft-note">
            <Info size={16} />
            <span>When a matching flow exists, it runs instead of the default button reply or component acknowledgment. Use {'{values}'} for selected values and {'{modal.fieldId}'} for form fields.</span>
          </div>
        </div>
      )}

      {trigger.type === 'role' && (
        <div className="trigger-fields">
          <div className="field-row">
            <div className="field">
              <label htmlFor="trigger-role-action">Role change</label>
              <select
                id="trigger-role-action"
                className="select"
                value={trigger.role.action}
                onChange={(event) => updateRole({ action: event.target.value })}
              >
                <option value="both">Added or removed</option>
                <option value="add">Role added</option>
                <option value="remove">Role removed</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="trigger-role-id">Role (optional)</label>
              {roles.length > 0 && (
                <select
                  className="select"
                  aria-label="Role from the test server"
                  value={roles.some((role) => role.id === trigger.role.roleId) ? trigger.role.roleId : ''}
                  onChange={(event) => updateRole({ roleId: event.target.value })}
                >
                  <option value="">Any role</option>
                  {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                </select>
              )}
              <input
                id="trigger-role-id"
                className="input input-mono"
                type="text"
                inputMode="numeric"
                value={trigger.role.roleId}
                onChange={(event) => updateRole({ roleId: event.target.value.replace(/[^\d]/g, '').slice(0, 20) })}
                placeholder="Leave empty for any role"
                autoComplete="off"
                spellCheck={false}
              />
              <span className="field-hint">Use {'{role}'} and {'{roleName}'} in actions to reference the changed role.</span>
            </div>
          </div>
          <div className="soft-note soft-note-warn">
            <Info size={16} />
            <span>Role change triggers need the <b>Server Members Intent</b> enabled in your application's Bot settings in the <a href="https://discord.com/developers/applications" target="_blank" rel="noreferrer">Discord Developer Portal</a>.</span>
          </div>
        </div>
      )}

      {trigger.type === 'thread' && (
        <div className="trigger-fields">
          <div className="soft-note">
            <Info size={16} />
            <span>Runs when a new thread is created in the server. The thread channel is used as {'{channel}'}, and the flow posts there when the destination is Current channel.</span>
          </div>
        </div>
      )}

      {trigger.type === 'voice' && (
        <div className="trigger-fields">
          <div className="field-row">
            <div className="field">
              <label htmlFor="trigger-voice-action">Voice activity</label>
              <select
                id="trigger-voice-action"
                className="select"
                value={trigger.voice.action}
                onChange={(event) => updateVoice({ action: event.target.value })}
              >
                <option value="join">Member joins voice</option>
                <option value="leave">Member leaves voice</option>
                <option value="move">Member moves between channels</option>
                <option value="both">Join or leave</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="trigger-voice-channel">Voice channel (optional)</label>
              {voiceChannels.length > 0 && (
                <select
                  className="select"
                  aria-label="Voice channel from the test server"
                  value={voiceChannels.some((channel) => channel.id === trigger.voice.channelId) ? trigger.voice.channelId : ''}
                  onChange={(event) => updateVoice({ channelId: event.target.value })}
                >
                  <option value="">Any voice channel</option>
                  {voiceChannels.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}
                </select>
              )}
              <input
                id="trigger-voice-channel"
                className="input input-mono"
                type="text"
                inputMode="numeric"
                value={trigger.voice.channelId}
                onChange={(event) => updateVoice({ channelId: event.target.value.replace(/[^\d]/g, '').slice(0, 20) })}
                placeholder="Leave empty for any voice channel"
                autoComplete="off"
                spellCheck={false}
              />
              <span className="field-hint">Use {'{voiceChannel}'} in messages to mention the channel.</span>
            </div>
          </div>
          <div className="soft-note">
            <Info size={16} />
            <span>Voice triggers use the voice state gateway. Add a text channel in Send message if the flow should post somewhere other than the server's default channel.</span>
          </div>
        </div>
      )}

      {trigger.type !== 'welcome' && (
        <div className="cooldown-block">
          <div className="cooldown-head">
            <div>
              <label htmlFor="cooldown">Cooldown</label>
              <span className="field-hint">Seconds a single user must wait before triggering this flow again. Use 0 for none.</span>
            </div>
            <div className="cooldown-control">
              <Timer size={16} />
              <input
                id="cooldown"
                className="input cooldown-input"
                type="number"
                min="0"
                max="3600"
                value={flow.cooldown}
                onChange={(event) => setCooldown(event.target.value)}
              />
              <span>sec</span>
            </div>
          </div>
          <div className="chip-row">
            {[0, 5, 30, 60].map((value) => (
              <button
                key={value}
                type="button"
                className={`chip-btn${flow.cooldown === value ? ' active' : ''}`}
                onClick={() => setCooldown(value)}
              >
                {value === 0 ? 'No cooldown' : `${value}s`}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
