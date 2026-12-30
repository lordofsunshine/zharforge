import { Hash, Info, Terminal, Timer, UserPlus } from 'lucide-react';
import { TRIGGER_OPTIONS } from './constants.js';

const TRIGGER_ICONS = {
  command: Terminal,
  keyword: Hash,
  welcome: UserPlus
};

function createTrigger(type, usedNames) {
  if (type === 'keyword') {
    return { type: 'keyword', keyword: { text: 'hello', match: 'contains', caseSensitive: false, ignoreBots: true } };
  }
  if (type === 'welcome') {
    return { type: 'welcome' };
  }
  let index = 1;
  let name = 'hello';
  while (usedNames.includes(name)) {
    index += 1;
    name = `hello-${index}`;
  }
  return { type: 'command', command: { name, description: 'Say hello to the bot' } };
}

export function TriggerCard({ flow, usedCommandNames, onChange }) {
  const { trigger } = flow;

  const switchType = (type) => {
    if (type === trigger.type) return;
    onChange({ ...flow, trigger: createTrigger(type, usedCommandNames) });
  };

  const updateCommand = (patch) => {
    onChange({ ...flow, trigger: { type: 'command', command: { ...trigger.command, ...patch } } });
  };

  const updateKeyword = (patch) => {
    onChange({ ...flow, trigger: { type: 'keyword', keyword: { ...trigger.keyword, ...patch } } });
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

      <div className="segmented" role="tablist" aria-label="Trigger type">
        {TRIGGER_OPTIONS.map((option) => {
          const Icon = TRIGGER_ICONS[option.type];
          const active = trigger.type === option.type;
          return (
            <button
              key={option.type}
              type="button"
              role="tab"
              aria-selected={active}
              className={`segmented-item${active ? ' active' : ''}`}
              onClick={() => switchType(option.type)}
            >
              <Icon size={16} />
              <span>{option.label}</span>
            </button>
          );
        })}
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
