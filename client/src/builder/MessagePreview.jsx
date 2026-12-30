import { Fragment } from 'react';
import {
  ArrowUpRight,
  EyeOff,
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
import { botAvatarUrl, fileKind, formatBytes } from '../lib/utils.js';

const FILE_ICONS = {
  image: ImageIcon,
  video: Film,
  audio: FileAudio,
  pdf: FileText,
  archive: FileArchive,
  file: File
};

const TOKEN_PATTERN = /\{(user|username|displayName|server|memberCount|channel|bot)\}/g;
const BUTTON_STYLES = new Set(['primary', 'secondary', 'success', 'danger', 'link']);

function renderLine(line, tokens) {
  const nodes = [];
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = TOKEN_PATTERN.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(<Fragment key={`text-${key}`}>{line.slice(lastIndex, match.index)}</Fragment>);
      key += 1;
    }
    const token = tokens[match[1]];
    if (token.mention) {
      nodes.push(<span key={`token-${key}`} className="preview-mention">{token.label}</span>);
    } else {
      nodes.push(<Fragment key={`token-${key}`}>{token.label}</Fragment>);
    }
    key += 1;
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < line.length) {
    nodes.push(<Fragment key={`text-${key}`}>{line.slice(lastIndex)}</Fragment>);
  }
  return nodes;
}

function RichText({ value, tokens }) {
  const lines = String(value || '').split('\n');
  return lines.map((line, index) => (
    <Fragment key={index}>
      {index > 0 && <br />}
      {renderLine(line, tokens)}
    </Fragment>
  ));
}

export function MessagePreview({ flow, bot, uploads, discordOptions }) {
  const action = flow.actions.find((item) => item.type === 'send_message');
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
    bot: { label: botName }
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
          <span>Add a Send message action to see how it will look in Discord.</span>
        </div>
      </aside>
    );
  }

  const destination = action.destination || 'current';
  const currentChannel = flow.trigger?.type === 'command'
    ? (flow.trigger.command?.name || 'general')
    : flow.trigger?.type === 'welcome'
      ? 'welcome'
      : 'general';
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
            text: 'Members can see and use the buttons right away.'
          };

  const embed = action.embed || {};
  const embedTitle = embed.title?.trim() || '';
  const embedDescription = embed.description?.trim() || '';
  const embedFooter = embed.footer?.trim() || '';
  const embedImage = Boolean(embed.imageUrl && /^https:\/\//i.test(embed.imageUrl.trim()));
  const hasEmbedContent = Boolean(embedTitle || embedDescription || embedFooter || embedImage);
  const attachments = (action.attachments || []).map((uploadId) => uploads[uploadId]).filter(Boolean);
  const buttons = action.buttons || [];
  const hasMessage = Boolean(action.content?.trim());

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

                <div className="discord-text">
                  {hasMessage ? <RichText value={action.content} tokens={tokens} /> : <span className="preview-placeholder">Your message will appear here.</span>}
                </div>

                {embed.enabled && (
                  <div className="preview-embed" style={{ '--preview-embed-color': embed.color || '#ff3b3f' }}>
                    {embedTitle && <strong><RichText value={embed.title} tokens={tokens} /></strong>}
                    {embedDescription && <p><RichText value={embed.description} tokens={tokens} /></p>}
                    {embedImage && (
                      <img
                        className="preview-embed-image"
                        src={embed.imageUrl.trim()}
                        alt=""
                        loading="lazy"
                        onError={(event) => { event.currentTarget.style.display = 'none'; }}
                      />
                    )}
                    {embedFooter && <footer><RichText value={embed.footer} tokens={tokens} /></footer>}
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
                          <RichText value={button.label || 'Button'} tokens={tokens} />
                          {isLink && <ArrowUpRight size={12} />}
                        </span>
                      );
                    })}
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
