import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  RefreshCw,
  Send,
  Star,
  UserRound
} from 'lucide-react';
import { ACTIVITY_OPTIONS, STATUS_OPTIONS } from './constants.js';
import { botAvatarUrl } from '../lib/utils.js';
import { api } from '../lib/api.js';
import { useBusy } from '../lib/useBusy.js';

export function SettingsPanel({ draft, bot, onChange, onRequestDelete, push, discordOptions }) {
  const [showToken, setShowToken] = useState(false);
  const [testChannelId, setTestChannelId] = useState('');
  const [testing, beginTesting, endTesting] = useBusy(false);
  const [copiedKey, setCopiedKey] = useState('');
  const settings = draft.settings;
  const textChannels = (discordOptions?.channels || []).filter((channel) => channel.type !== 2);

  useEffect(() => {
    if (!testChannelId && textChannels.length) setTestChannelId(textChannels[0].id);
  }, [discordOptions, testChannelId]);

  useEffect(() => {
    if (!copiedKey) return undefined;
    const timer = window.setTimeout(() => setCopiedKey(''), 1600);
    return () => window.clearTimeout(timer);
  }, [copiedKey]);

  const patchSettings = (patch) => {
    onChange((previous) => ({ ...previous, settings: { ...previous.settings, ...patch } }));
  };

  const copy = async (text, label, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      push(`${label} copied to clipboard.`, 'success');
    } catch {
      push('Could not copy to clipboard. Your browser blocked access.', 'error');
    }
  };

  const activityPreview = settings.activityText.trim()
    ? `${settings.activityType} ${settings.activityText.trim()}`
    : 'No activity text';

  return (
    <div className="settings-view">
      <div className="flow-head settings-head">
        <div className="flow-title-wrap">
          <h1>Bot settings</h1>
          <p>Presence, command sync, starboard, invite link, and token security.</p>
        </div>
      </div>

      <div className="settings-grid">
        <section className="builder-card">
          <div className="card-head">
            <span className="card-icon"><UserRound size={19} /></span>
            <div className="card-head-text">
              <h2>Bot details</h2>
              <p>How this bot appears inside Zharforge.</p>
            </div>
          </div>
          <div className="settings-card-body">
            <div className="settings-bot-row">
              <img className="avatar avatar-lg" src={botAvatarUrl(bot, 128)} alt="" />
              <div>
                <strong>@{bot.botUsername}</strong>
                <span>App ID {bot.applicationId}</span>
              </div>
              <button
                type="button"
                className={`icon-btn${copiedKey === 'app' ? ' is-copied' : ''}`}
                title="Copy application ID"
                aria-label="Copy application ID"
                onClick={() => copy(bot.applicationId, 'Application ID', 'app')}
              >
                {copiedKey === 'app' ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
            <div className="field">
              <label htmlFor="settings-bot-name">Bot name</label>
              <input
                id="settings-bot-name"
                className="input"
                type="text"
                value={draft.name}
                onChange={(event) => onChange((previous) => ({ ...previous, name: event.target.value.slice(0, 48) }))}
                maxLength={48}
                placeholder="My Helper"
                autoComplete="off"
              />
              <span className="field-hint">Shown in your workspace and in the builder sidebar.</span>
            </div>
          </div>
        </section>

        <section className="builder-card">
          <div className="card-head">
            <span className="card-icon"><Activity size={19} /></span>
            <div className="card-head-text">
              <h2>Presence</h2>
              <p>What members see under the bot's name.</p>
            </div>
          </div>
          <div className="settings-card-body">
            <div className="field-row">
              <div className="field">
                <label htmlFor="settings-status">Status</label>
                <select
                  id="settings-status"
                  className="select"
                  value={settings.status}
                  onChange={(event) => patchSettings({ status: event.target.value })}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="settings-activity-type">Activity type</label>
                <select
                  id="settings-activity-type"
                  className="select"
                  value={settings.activityType}
                  onChange={(event) => patchSettings({ activityType: event.target.value })}
                >
                  {ACTIVITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <div className="field-label-row">
                <label htmlFor="settings-activity-text">Activity text</label>
                <span className="char-count">{settings.activityText.length} / 128</span>
              </div>
              <input
                id="settings-activity-text"
                className="input"
                type="text"
                value={settings.activityText}
                onChange={(event) => patchSettings({ activityText: event.target.value.slice(0, 128) })}
                placeholder="with my community"
                maxLength={128}
                autoComplete="off"
              />
              <span className="field-hint">Leave empty to show no activity. Preview: <b>{activityPreview}</b></span>
            </div>
          </div>
        </section>

        <section className="builder-card">
          <div className="card-head">
            <span className="card-icon"><RefreshCw size={19} /></span>
            <div className="card-head-text">
              <h2>Command sync</h2>
              <p>Choose where slash commands are published.</p>
            </div>
          </div>
          <div className="settings-card-body">
            <div className="field">
              <label htmlFor="settings-test-guild">Test server ID</label>
              <input
                id="settings-test-guild"
                className="input input-mono"
                type="text"
                inputMode="numeric"
                value={settings.testGuildId}
                onChange={(event) => patchSettings({ testGuildId: event.target.value.replace(/[^\d]/g, '').slice(0, 20) })}
                placeholder="Optional"
                autoComplete="off"
                spellCheck={false}
              />
              <span className="field-hint">With a server ID, commands appear there instantly. Leave empty to publish globally, which can take a few minutes. The bot must be in that server.</span>
            </div>
          </div>
        </section>

        <section className="builder-card">
          <div className="card-head">
            <span className="card-icon"><Send size={19} /></span>
            <div className="card-head-text">
              <h2>Test message</h2>
              <p>Send a message through Discord REST without keeping the bot online.</p>
            </div>
          </div>
          <div className="settings-card-body">
            <div className="field">
              <label htmlFor="settings-test-channel">Discord channel</label>
              {textChannels.length > 0 && (
                <select className="select" value={testChannelId} onChange={(event) => setTestChannelId(event.target.value)}>
                  {textChannels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
                </select>
              )}
              <input
                id="settings-test-channel"
                className="input input-mono"
                type="text"
                inputMode="numeric"
                value={testChannelId}
                onChange={(event) => setTestChannelId(event.target.value.replace(/[^\d]/g, '').slice(0, 20))}
                placeholder="Enter a Channel ID"
              />
              <span className="field-hint">The bot needs permission to view the channel and send messages.</span>
            </div>
            <button
              type="button"
              className={`btn btn-secondary btn-sm${testing ? ' is-busy' : ''}`}
              disabled={testing || !/^\d{17,20}$/.test(testChannelId)}
              onClick={async () => {
                if (!beginTesting()) return;
                try {
                  await api(`/api/bots/${bot.id}/test`, { method: 'POST', body: { channelId: testChannelId } });
                  await endTesting();
                  push('Test message sent.', 'success');
                } catch (error) {
                  await endTesting();
                  push(error.message || 'Could not send the test message.', 'error');
                }
              }}
            >
              {testing ? <><span className="spinner spinner-sm" /> Sending…</> : <><Send size={15} /> Send test message</>}
            </button>
          </div>
        </section>

        <section className="builder-card">
          <div className="card-head">
            <span className="card-icon"><Star size={19} /></span>
            <div className="card-head-text">
              <h2>Starboard</h2>
              <p>Repost popular messages when they reach enough reactions.</p>
            </div>
          </div>
          <div className="settings-card-body">
            <div className="field">
              <label htmlFor="settings-starboard-channel">Starboard channel</label>
              {textChannels.length > 0 && (
                <select
                  className="select"
                  aria-label="Starboard channel from the test server"
                  value={textChannels.some((channel) => channel.id === settings.starboardChannelId) ? settings.starboardChannelId : ''}
                  onChange={(event) => patchSettings({ starboardChannelId: event.target.value })}
                >
                  <option value="">Choose a channel</option>
                  {textChannels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
                </select>
              )}
              <input
                id="settings-starboard-channel"
                className="input input-mono"
                type="text"
                inputMode="numeric"
                value={settings.starboardChannelId || ''}
                onChange={(event) => patchSettings({ starboardChannelId: event.target.value.replace(/[^\d]/g, '').slice(0, 20) })}
                placeholder="Enter a Channel ID to enable"
                autoComplete="off"
                spellCheck={false}
              />
              <span className="field-hint">Leave empty to turn starboard off. Only public source channels are reposted. Enable Message Content Intent in the Discord Developer Portal. The bot needs permission to view the starboard channel and send messages.</span>
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="settings-starboard-emoji">Reaction emoji</label>
                <input
                  id="settings-starboard-emoji"
                  className="input"
                  type="text"
                  value={settings.starboardEmoji ?? '⭐'}
                  onChange={(event) => patchSettings({ starboardEmoji: event.target.value.slice(0, 100) })}
                  placeholder="⭐"
                  maxLength={100}
                  autoComplete="off"
                />
                <span className="field-hint">Use any standard emoji or custom format name:id.</span>
              </div>
              <div className="field">
                <label htmlFor="settings-starboard-threshold">Reaction threshold</label>
                <input
                  id="settings-starboard-threshold"
                  className="input"
                  type="number"
                  min="1"
                  max="20"
                  step="1"
                  value={settings.starboardThreshold ?? 3}
                  onChange={(event) => {
                    const parsed = Number(event.target.value);
                    patchSettings({ starboardThreshold: Number.isFinite(parsed) ? Math.min(20, Math.max(1, Math.round(parsed))) : 3 });
                  }}
                />
                <span className="field-hint">How many reactions a message needs to be posted.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="builder-card">
          <div className="card-head">
            <span className="card-icon"><KeyRound size={19} /></span>
            <div className="card-head-text">
              <h2>Bot token</h2>
              <p>Rotate the token without recreating the bot.</p>
            </div>
          </div>
          <div className="settings-card-body">
            <div className="token-current">
              <span>Current token</span>
              <code>{bot.tokenHint}</code>
            </div>
            <div className="field">
              <label htmlFor="settings-token">New token</label>
              <div className="input-with-action">
                <input
                  id="settings-token"
                  className="input input-mono"
                  type={showToken ? 'text' : 'password'}
                  value={draft.token}
                  onChange={(event) => onChange((previous) => ({ ...previous, token: event.target.value }))}
                  placeholder="Leave blank to keep current"
                  autoComplete="new-password"
                  spellCheck={false}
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
              <span className="field-hint">A new token is verified with Discord when you save. If the bot is running, it restarts automatically.</span>
            </div>
          </div>
        </section>
      </div>

      <section className="builder-card invite-card">
        <div className="card-head">
          <span className="card-icon"><Link2 size={19} /></span>
          <div className="card-head-text">
            <h2>Add @{bot.botUsername} to a Discord server<br />with the permissions it needs.</h2>
          </div>
        </div>
        <div className="invite-body">
          <code className="invite-url">{bot.inviteUrl}</code>
          <div className="invite-actions">
            <button type="button" className={`btn btn-secondary btn-sm${copiedKey === 'invite' ? ' is-copied' : ''}`} onClick={() => copy(bot.inviteUrl, 'Invite link', 'invite')}>
              {copiedKey === 'invite' ? <Check size={15} /> : <Copy size={15} />} {copiedKey === 'invite' ? 'Copied' : 'Copy link'}
            </button>
            <a className="btn btn-primary btn-sm" href={bot.inviteUrl} target="_blank" rel="noreferrer">
              <ExternalLink size={15} /> Add to server
            </a>
          </div>
        </div>
      </section>

      <section className="danger-zone">
        <div>
          <div className="danger-title"><AlertTriangle size={18} /> Danger zone</div>
          <p>Deleting this bot stops it immediately and removes its flows, uploaded files, and encrypted token. This cannot be undone.</p>
        </div>
        <button type="button" className="btn btn-danger-outline" onClick={onRequestDelete}>
          Delete bot
        </button>
      </section>
    </div>
  );
}
