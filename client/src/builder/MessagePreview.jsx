import {
  ArrowUpRight,
  File,
  FileArchive,
  FileAudio,
  FileText,
  Film,
  Hash,
  Image as ImageIcon,
  Mail,
  MessageSquareText,
  Sparkles
} from 'lucide-react';
import { Markdown } from '../lib/markdown.jsx';
import { botAvatarUrl, fileKind, formatBytes } from '../lib/utils.js';

const FILE_ICONS = {
  image: ImageIcon,
  video: Film,
  audio: FileAudio,
  pdf: FileText,
  archive: FileArchive,
  file: File
};

const BUTTON_STYLES = new Set(['primary', 'secondary', 'success', 'danger', 'link']);

function currentChannelName(flow) {
  if (flow.trigger?.type === 'command') {
    return flow.trigger.command?.name || 'general';
  }
  if (flow.trigger?.type === 'welcome') return 'welcome';
  if (flow.trigger?.type === 'leave') return 'goodbye';
  return 'general';
}

function channelInfo(action, flow, discordOptions) {
  const destination = action.destination || 'current';
  const currentChannel = currentChannelName(flow);
  const specificChannel = destination === 'channel'
    ? discordOptions?.channels?.find((channel) => channel.id === action.channelId)
    : null;
  const targetChannel = destination === 'channel'
    ? (specificChannel?.name || 'selected-channel')
    : currentChannel;
  const channelLabel = destination === 'dm'
    ? 'Direct message'
    : destination === 'channel'
      ? (specificChannel ? `#${specificChannel.name}` : 'selected channel')
      : `#${targetChannel}`;
  const inputLabel = destination === 'dm' ? 'Message @user' : `Message #${targetChannel}`;
  const info = destination === 'dm'
    ? {
        title: 'Sent as a direct message',
        text: 'The user receives this message privately from the bot.'
      }
    : destination === 'channel'
      ? {
          title: specificChannel ? `Posted in #${specificChannel.name}` : 'Posted in the selected channel',
          text: action.channelId ? 'The bot posts in this channel when the flow runs.' : 'Choose a channel or enter its ID in the editor.'
        }
      : destination === 'ephemeral'
        ? {
            title: 'Only visible to the user',
            text: 'Nobody else in the channel sees this reply.'
          }
        : {
            title: `Posted in #${targetChannel}`,
            text: 'Members can see and use the components right away.'
          };
  return { destination, targetChannel, channelLabel, inputLabel, info, specificChannel };
}

export function MessagePreview({ flow, bot, uploads, discordOptions }) {
  const sendAction = flow.actions.find((item) => item.type === 'send_message');
  const pollAction = !sendAction ? flow.actions.find((item) => item.type === 'send_poll') : null;
  const giveawayAction = !sendAction && !pollAction ? flow.actions.find((item) => item.type === 'start_giveaway') : null;
  const suggestionAction = !sendAction && !pollAction && !giveawayAction ? flow.actions.find((item) => item.type === 'send_suggestion') : null;
  const modalAction = !sendAction && !pollAction && !giveawayAction && !suggestionAction ? flow.actions.find((item) => item.type === 'show_modal') : null;
  const action = sendAction || pollAction || giveawayAction || suggestionAction || modalAction;
  const enabled = Boolean(flow.enabled);
  const botName = bot?.botUsername || 'MyBot';
  const avatarSrc = bot ? botAvatarUrl(bot, 96) : '';
  const initial = botName.charAt(0).toUpperCase();
  const tokens = {
    user: { label: '@new_member', mention: true },
    username: { label: 'new_member' },
    displayName: { label: 'New Member' },
    server: { label: 'Your Server' },
    memberCount: { label: '1,284' },
    channel: { label: '#general', mention: true },
    bot: { label: botName },
    xp: { label: '120' },
    level: { label: '2' },
    balance: { label: '250' },
    values: { label: 'Option A' },
    role: { label: '@Member', mention: true },
    roleName: { label: 'Member' },
    voiceChannel: { label: '#Voice', mention: true },
    userVarKey: { label: 'value' },
    serverVarKey: { label: 'value' }
  };

  if (!action) {
    return (
      <aside className="message-preview" aria-label="Live message preview">
        <div className="preview-head">
          <div>
            <h2>Discord message preview</h2>
          </div>
        </div>
        <div className="preview-empty">
          <MessageSquareText size={20} />
          <strong>No message to preview yet</strong>
          <span>Add a Send message, poll, giveaway, or suggestion action to see how it will look in Discord.</span>
        </div>
      </aside>
    );
  }

  const target = channelInfo(action, flow, discordOptions);
  const { destination, targetChannel, channelLabel, inputLabel } = target;
  const info = action === modalAction
    ? {
        title: 'Popup form',
        text: 'The form opens for the user who triggered the flow.'
      }
    : target.info;

  const embed = sendAction ? (action.embed || {}) : {};
  const embedTitle = embed.title?.trim() || '';
  const embedDescription = embed.description?.trim() || '';
  const embedFooter = embed.footer?.trim() || '';
  const embedImage = Boolean(embed.imageUrl && /^https:\/\//i.test(embed.imageUrl.trim()));
  const hasEmbedContent = Boolean(embedTitle || embedDescription || embedFooter || embedImage);
  const attachments = sendAction
    ? (action.attachments || []).map((uploadId) => uploads[uploadId]).filter(Boolean)
    : [];
  const buttons = sendAction ? (action.buttons || []) : [];
  const select = sendAction ? action.select : null;
  const hasSelect = Boolean(select?.enabled && select.options?.length);
  const hasMessage = Boolean(sendAction && action.content?.trim());
  const pollQuestion = pollAction ? (pollAction.question?.trim() || 'Poll question') : '';
  const pollAnswers = pollAction ? (pollAction.answers || []).filter((answer) => answer.trim()).slice(0, 10) : [];

  return (
    <aside className="message-preview" aria-label="Live message preview">
      <div className="preview-head">
        <div>
          <h2>Live preview</h2>
          <p>Discord, {channelLabel}</p>
        </div>
        <span className={`preview-badge${enabled ? '' : ' paused'}`}>
          <Sparkles size={13} />
          {enabled ? 'Live' : 'Paused'}
        </span>
      </div>

      <div className="preview-stage">
        <div className="discord-window">
          <div className="discord-top">
            {destination === 'dm' ? <Mail size={13} /> : <Hash size={14} />}
            <span>{destination === 'dm' ? 'Direct message' : targetChannel}</span>
            <span className="discord-topic">{flow.name || 'Flow preview'}</span>
          </div>

          <div className="discord-body">
            <div className="discord-message">
              <span className="preview-avatar-wrap">
                {avatarSrc && (
                  <img
                    className="preview-avatar"
                    src={avatarSrc}
                    alt=""
                    onError={(event) => {
                      event.currentTarget.style.display = 'none';
                      event.currentTarget.nextElementSibling.style.display = 'inline-flex';
                    }}
                  />
                )}
                <span className="preview-avatar-fallback" style={avatarSrc ? { display: 'none' } : undefined}>{initial}</span>
              </span>

              <div className="discord-copy">
                <div className="discord-meta">
                  <strong>{botName}</strong>
                  <span className="discord-app-tag">APP</span>
                  <time>Today at 12:00</time>
                </div>

                {sendAction && (
                  <>
                    <div className="discord-text">
                      {hasMessage ? <Markdown value={action.content} tokens={tokens} /> : <span className="preview-placeholder">Your message will appear here.</span>}
                    </div>

                    {embed.enabled && (
                      <div className="preview-embed" style={{ '--preview-embed-color': embed.color || '#ff3b3f' }}>
                        {embedTitle && <strong><Markdown value={embed.title} tokens={tokens} /></strong>}
                        {embedDescription && <p><Markdown value={embed.description} tokens={tokens} /></p>}
                        {embedImage && (
                          <img
                            className="preview-embed-image"
                            src={embed.imageUrl.trim()}
                            alt=""
                            loading="lazy"
                            onError={(event) => { event.currentTarget.style.display = 'none'; }}
                          />
                        )}
                        {embedFooter && <footer><Markdown value={embed.footer} tokens={tokens} /></footer>}
                        {!hasEmbedContent && <span className="preview-embed-empty">Embed content will appear here.</span>}
                      </div>
                    )}

                    {attachments.length > 0 && (
                      <div className="preview-attachments">
                        {attachments.map((upload) => {
                          const kind = fileKind(upload.mime, upload.filename);
                          const Icon = FILE_ICONS[kind] || File;
                          const isImage = kind === 'image' && upload.mime !== 'image/svg+xml';
                          return (
                            <div key={upload.id} className="preview-attachment">
                              {isImage ? (
                                <img className="preview-attachment-thumb" src={upload.url} alt="" />
                              ) : (
                                <Icon size={14} />
                              )}
                              <span className="preview-attachment-name">{upload.filename}</span>
                              <span className="preview-attachment-size">{formatBytes(upload.size)}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {buttons.length > 0 && (
                      <div className="preview-buttons">
                        {buttons.map((button, index) => {
                          const isLink = button.style === 'link';
                          const style = isLink ? 'link' : BUTTON_STYLES.has(button.style) ? button.style : 'primary';
                          return (
                            <span key={button.id || index} className={`preview-button preview-button-${style}`}>
                              <Markdown value={button.label || 'Button'} tokens={tokens} />
                              {isLink && <ArrowUpRight size={12} />}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {hasSelect && (
                      <div className="preview-select">
                        <span className="preview-select-placeholder">
                          {select.placeholder?.trim() || 'Choose an option'}
                        </span>
                        <span className="preview-select-list">
                          {select.options.slice(0, 25).map((option, index) => (
                            <span key={`${option.value || option.label}-${index}`} className="preview-select-option">
                              <span className="preview-select-label">
                                <Markdown value={option.label || `Option ${index + 1}`} tokens={tokens} />
                              </span>
                              {option.description?.trim() && (
                                <small><Markdown value={option.description} tokens={tokens} /></small>
                              )}
                            </span>
                          ))}
                        </span>
                        <span className="preview-select-hint">
                          {Number(select.maxValues) > 1 ? `Choose ${select.minValues || 1}-${select.maxValues}` : 'Select one option'}
                        </span>
                      </div>
                    )}
                  </>
                )}

                {pollAction && (
                  <div className="preview-poll">
                    <strong><Markdown value={pollQuestion} tokens={tokens} /></strong>
                    <div className="preview-poll-answers">
                      {(pollAnswers.length >= 2 ? pollAnswers : ['Yes', 'No']).map((answer, index) => (
                        <span key={`${answer}-${index}`} className="preview-poll-answer">
                          <span className="preview-poll-radio" />
                          <span><Markdown value={answer} tokens={tokens} /></span>
                        </span>
                      ))}
                    </div>
                    <span className="preview-poll-foot">
                      {pollAction.allowMultiselect ? 'Select multiple answers' : 'Select one answer'} · {pollAction.durationHours || 24}h
                    </span>
                  </div>
                )}

                {giveawayAction && (
                  <>
                    <div className="preview-embed preview-giveaway">
                      <strong>🎉 <Markdown value={giveawayAction.prize?.trim() || 'Giveaway prize'} tokens={tokens} /></strong>
                      {giveawayAction.description?.trim() && <p><Markdown value={giveawayAction.description} tokens={tokens} /></p>}
                      <div className="preview-embed-fields">
                        <span><small>Ends</small><b>{giveawayAction.durationMinutes || 60} min</b></span>
                        <span><small>Winners</small><b>{giveawayAction.winners || 1}</b></span>
                        <span><small>Entries</small><b>0</b></span>
                      </div>
                    </div>
                    <div className="preview-buttons">
                      <span className="preview-button preview-button-success">🎉 Enter giveaway</span>
                    </div>
                  </>
                )}

                {suggestionAction && (
                  <>
                    <div className="preview-embed">
                      <strong>Suggestion</strong>
                      <p><Markdown value={suggestionAction.text?.trim() || 'Suggestion text'} tokens={tokens} /></p>
                      <div className="preview-embed-fields">
                        <span><small>Upvotes</small><b>0</b></span>
                        <span><small>Downvotes</small><b>0</b></span>
                      </div>
                      <footer>Suggested by New Member</footer>
                    </div>
                    <div className="preview-buttons">
                      <span className="preview-button preview-button-success">👍 0</span>
                      <span className="preview-button preview-button-danger">👎 0</span>
                    </div>
                  </>
                )}

                {modalAction && (
                  <div className="preview-modal-card">
                    <strong><Markdown value={modalAction.title?.trim() || 'Form'} tokens={tokens} /></strong>
                    <div className="preview-modal-fields">
                      {(modalAction.fields || []).slice(0, 5).map((field) => (
                        <span key={field.id} className={`preview-modal-field${field.style === 'paragraph' ? ' is-paragraph' : ''}`}>
                          <small>{field.label || field.id}{field.required !== false ? ' *' : ''}</small>
                          <span>{field.placeholder || ' '}</span>
                        </span>
                      ))}
                    </div>
                    <div className="preview-modal-actions">
                      <span>Cancel</span>
                      <span>Submit</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="discord-input">{inputLabel}<span>...</span></div>
        </div>
      </div>

      <div className="preview-info">
        <span className={`preview-info-dot${enabled ? '' : ' paused'}`} />
        <div>
          <strong>{info.title}</strong>
          <span>{info.text}</span>
        </div>
      </div>
    </aside>
  );
}
