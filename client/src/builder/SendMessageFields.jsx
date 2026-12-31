import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  EyeOff,
  File,
  FileArchive,
  FileAudio,
  FileText,
  Film,
  Hash,
  Image as ImageIcon,
  LayoutTemplate,
  ListFilter,
  Loader2,
  Mail,
  MessageSquareText,
  MousePointerClick,
  Paperclip,
  Plus,
  Trash2,
  UploadCloud
} from 'lucide-react';
import {
  BAN_DELETE_OPTIONS,
  BUTTON_ACTION_LABELS,
  BUTTON_ACTION_OPTIONS,
  BUTTON_STYLES,
  EXTRA_VARIABLES,
  MAX_ATTACHMENTS,
  MAX_BUTTONS,
  MAX_SELECT_OPTIONS,
  VARIABLES,
  createButton,
  createSelectOption
} from './constants.js';
import { fileKind, formatBytes } from '../lib/utils.js';
import { MemberActionFields } from './MemberActionFields.jsx';

const FILE_ICONS = {
  image: ImageIcon,
  video: Film,
  audio: FileAudio,
  pdf: FileText,
  archive: FileArchive,
  file: File
};

const DESTINATIONS = [
  { value: 'current', label: 'Current channel', icon: Hash, hint: 'Uses the channel where the trigger happened.' },
  { value: 'dm', label: 'Direct message', icon: Mail, hint: 'Sends a private message to the user who triggered the flow.' },
  { value: 'channel', label: 'Specific channel', icon: Hash, hint: 'The bot must be able to view and send messages in this channel.' },
  { value: 'ephemeral', label: 'Only visible to user', icon: EyeOff, hint: 'Private reply for the user who triggered the flow. Works with slash commands only.' }
];

function compact(value, max = 44) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function buttonSummary(button) {
  if (button.style === 'link') return compact(String(button.url || '').replace(/^https?:\/\//, ''), 48) || 'No URL yet';
  const action = button.action || 'reply';
  if (action === 'reply') return compact(button.response, 48) || 'No response yet';
  if (action === 'add_role' || action === 'remove_role') {
    return button.roleId ? `Role ID ${button.roleId}` : 'Choose a role';
  }
  if (action === 'kick_member') return button.reason ? `Reason: ${compact(button.reason, 42)}` : 'No reason';
  if (action === 'ban_member') {
    const parts = [];
    if (Number(button.deleteMessageSeconds) > 0) parts.push('Delete recent messages');
    if (button.reason) parts.push(`Reason: ${compact(button.reason, 30)}`);
    return parts.length ? parts.join(' · ') : 'No reason';
  }
  return 'Configure action';
}

function Section({ title, icon: Icon, summary, count, open, onToggle, className = '', aside, children }) {
  return (
    <section className={`send-section${open ? ' open' : ''}${className ? ` ${className}` : ''}`}>
      <div className="send-section-head">
        <button type="button" className="send-section-toggle" onClick={onToggle} aria-expanded={open}>
          <Icon size={15} />
          <span className="send-section-title">{title}</span>
          <span className="send-section-summary">{summary}</span>
          {count ? <span className="send-count">{count}</span> : null}
          <ChevronDown size={14} className="send-section-chevron" />
        </button>
        {aside}
      </div>
      <div className="send-section-body">
        <div className="send-section-clip">
          <div className="send-section-content">{children}</div>
        </div>
      </div>
    </section>
  );
}

export function SendMessageFields({ action, uploads, onPatch, onFiles, onRemoveAttachment, uploading, discordOptions }) {
  const contentRef = useRef(null);
  const fileInputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [openButtonId, setOpenButtonId] = useState(null);
  const [openSections, setOpenSections] = useState(() => ({
    message: true,
    embed: Boolean(action.embed?.enabled),
    files: Boolean(uploading),
    buttons: true,
    select: Boolean(action.select?.enabled)
  }));
  const embed = action.embed;
  const attachments = action.attachments || [];
  const buttons = action.buttons || [];
  const select = action.select || { enabled: false, placeholder: '', minValues: 1, maxValues: 1, options: [] };
  const selectOptions = Array.isArray(select.options) ? select.options : [];
  const atLimit = attachments.length >= MAX_ATTACHMENTS;
  const dropDisabled = uploading || atLimit;
  const buttonLimit = buttons.length >= MAX_BUTTONS;
  const selectLimit = selectOptions.length >= MAX_SELECT_OPTIONS;
  const textChannels = (discordOptions?.channels || []).filter((channel) => channel.type !== 2);

  useEffect(() => {
    if (uploading) {
      setOpenSections((previous) => (previous.files ? previous : { ...previous, files: true }));
    }
  }, [uploading]);

  const toggleSection = (section) => {
    setOpenSections((previous) => ({ ...previous, [section]: !previous[section] }));
  };

  const patchButtons = (next) => onPatch({ buttons: next });

  const addButton = () => {
    if (buttonLimit) return;
    const nextButton = createButton();
    patchButtons([...buttons, nextButton]);
    setOpenSections((previous) => ({ ...previous, buttons: true }));
    setOpenButtonId(nextButton.id);
  };

  const updateButton = (index, patch) => {
    patchButtons(buttons.map((button, buttonIndex) => (
      buttonIndex === index ? { ...button, ...patch } : button
    )));
  };

  const removeButton = (index) => {
    const removed = buttons[index];
    if (removed && openButtonId === removed.id) setOpenButtonId(null);
    patchButtons(buttons.filter((_, buttonIndex) => buttonIndex !== index));
  };

  const moveButton = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= buttons.length) return;
    const next = [...buttons];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    patchButtons(next);
  };

  const insertVariable = (token) => {
    const element = contentRef.current;
    const value = action.content || '';
    const start = element ? element.selectionStart ?? value.length : value.length;
    const end = element ? element.selectionEnd ?? value.length : value.length;
    let before = value.slice(0, start);
    const after = value.slice(end);
    if (before && !/\s$/.test(before)) before += ' ';
    const suffix = after.replace(/^\s+/, '');
    let next = before + token + (suffix ? ` ${suffix}` : ' ');
    if (next.length > 2000) next = next.slice(0, 2000);
    onPatch({ content: next });
    window.requestAnimationFrame(() => {
      if (!element) return;
      element.focus();
      const cursor = Math.min(next.length, before.length + token.length);
      element.setSelectionRange(cursor, cursor);
    });
  };

  const patchSelect = (patch) => {
    onPatch({ select: { ...select, ...patch } });
  };

  const toggleSelect = () => {
    const enabled = !select.enabled;
    const options = enabled && selectOptions.length === 0
      ? [{ label: 'Option 1', value: 'option-1', description: '' }]
      : selectOptions;
    patchSelect({
      enabled,
      placeholder: select.placeholder || 'Choose an option',
      minValues: options.length ? Math.min(Number(select.minValues) || 1, options.length) : 1,
      maxValues: options.length ? Math.min(Math.max(Number(select.maxValues) || 1, 1), options.length) : 1,
      options
    });
    setOpenSections((previous) => ({ ...previous, select: enabled }));
  };

  const addSelectOption = () => {
    if (selectLimit) return;
    const option = createSelectOption(`Option ${selectOptions.length + 1}`);
    option.value = `option-${selectOptions.length + 1}`;
    patchSelect({ options: [...selectOptions, option] });
    setOpenSections((previous) => ({ ...previous, select: true }));
  };

  const updateSelectOption = (index, patch) => {
    patchSelect({
      options: selectOptions.map((option, optionIndex) => (
        optionIndex === index ? { ...option, ...patch } : option
      ))
    });
  };

  const removeSelectOption = (index) => {
    const options = selectOptions.filter((_, optionIndex) => optionIndex !== index);
    patchSelect({
      options,
      minValues: options.length ? Math.min(Number(select.minValues) || 0, options.length) : 1,
      maxValues: options.length ? Math.min(Math.max(Number(select.maxValues) || 1, 1), options.length) : 1
    });
  };

  const patchEmbed = (patch) => {
    onPatch({ embed: { ...embed, ...patch } });
  };

  const toggleEmbed = () => {
    const enabled = !embed.enabled;
    patchEmbed({ enabled });
    setOpenSections((previous) => ({ ...previous, embed: enabled }));
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragOver(false);
    if (dropDisabled) return;
    if (event.dataTransfer?.files?.length) {
      onFiles(event.dataTransfer.files);
    }
  };

  const handleFileInput = (event) => {
    if (event.target.files?.length) {
      onFiles(event.target.files);
    }
    event.target.value = '';
  };

  const destination = DESTINATIONS.find((option) => option.value === action.destination) || DESTINATIONS[0];
  const messageSummary = compact(action.content) || 'Empty message';
  const embedSummary = embed.enabled
    ? (compact(embed.title || embed.description, 38) || 'Untitled embed')
    : 'Off';
  const attachmentNames = attachments.map((uploadId) => uploads[uploadId]?.filename || 'Missing file');
  const filesSummary = attachmentNames.length ? attachmentNames.join(', ') : 'No files';
  const buttonsSummary = buttons.length ? buttons.map((button) => button.label || 'Untitled').join(', ') : 'No buttons';
  const selectSummary = select.enabled
    ? `${selectOptions.length} ${selectOptions.length === 1 ? 'option' : 'options'}`
    : 'Off';

  return (
    <div className="send-fields">
      <div className="send-destination">
        <div className="send-destination-row">
          <span className="send-inline-label">Send to</span>
          <div className="send-segmented" role="group" aria-label="Message destination">
            {DESTINATIONS.map((option) => {
              const Icon = option.icon;
              const active = action.destination === option.value || (!action.destination && option.value === 'current');
              return (
                <button
                  key={option.value}
                  type="button"
                  className={active ? 'active' : ''}
                  onClick={() => onPatch({ destination: option.value })}
                  title={option.hint}
                  aria-pressed={active}
                >
                  <Icon size={14} />
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {action.destination === 'channel' && (
          <div className="send-channel-row">
            <span className="send-inline-label">Channel</span>
            {textChannels.length > 0 && (
              <select
                className="select send-channel-select"
                aria-label="Channel from the test server"
                value={textChannels.some((channel) => channel.id === action.channelId) ? action.channelId : ''}
                onChange={(event) => onPatch({ channelId: event.target.value })}
              >
                <option value="">Choose a channel from the test server</option>
                {textChannels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
              </select>
            )}
            <input
              id={`channel-${action.id}`}
              className="input input-mono send-channel-input"
              type="text"
              inputMode="numeric"
              aria-label="Channel ID"
              value={action.channelId || ''}
              onChange={(event) => onPatch({ channelId: event.target.value.replace(/[^\d]/g, '').slice(0, 20) })}
              placeholder="Channel ID"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        )}

        <span className="send-hint">{destination.hint}</span>
      </div>

      <Section
        title="Message"
        icon={MessageSquareText}
        summary={messageSummary}
        open={openSections.message}
        onToggle={() => toggleSection('message')}
      >
        <textarea
          id={`content-${action.id}`}
          ref={contentRef}
          className="send-textarea"
          rows={3}
          value={action.content}
          onChange={(event) => onPatch({ content: event.target.value.slice(0, 2000) })}
          placeholder="Write the message text"
          maxLength={2000}
          aria-label="Message text"
        />
        <div className="send-message-foot">
          <div className="send-variables" aria-label="Insert variable">
            {[...VARIABLES, ...EXTRA_VARIABLES].map((variable) => (
              <button
                key={variable.token}
                type="button"
                className="send-variable"
                title={variable.label}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => insertVariable(variable.token)}
              >
                {variable.token}
              </button>
            ))}
          </div>
          <span className="send-char-count">{action.content.length} / 2000</span>
        </div>
      </Section>

      <Section
        title="Embed"
        icon={LayoutTemplate}
        summary={embedSummary}
        open={openSections.embed}
        onToggle={() => toggleSection('embed')}
        className={embed.enabled ? '' : 'embed-off'}
        aside={(
          <button
            type="button"
            role="switch"
            aria-checked={embed.enabled}
            aria-label="Enable embed"
            className={`switch send-section-switch${embed.enabled ? ' on' : ''}`}
            onClick={toggleEmbed}
          >
            <span />
          </button>
        )}
      >
        <div className="send-embed-editor">
          <div className="send-embed-grid">
            <label className="send-field" htmlFor={`embed-title-${action.id}`}>
              <span>Title</span>
              <input
                id={`embed-title-${action.id}`}
                className="input"
                type="text"
                value={embed.title}
                onChange={(event) => patchEmbed({ title: event.target.value.slice(0, 256) })}
                placeholder="Welcome to {server}"
                maxLength={256}
                autoComplete="off"
              />
            </label>
            <label className="send-field" htmlFor={`embed-color-${action.id}`}>
              <span>Accent</span>
              <span className="send-color-control">
                <input
                  id={`embed-color-${action.id}`}
                  type="color"
                  value={embed.color}
                  onChange={(event) => patchEmbed({ color: event.target.value })}
                  aria-label="Embed accent color"
                />
                <span className="send-color-code">{embed.color.toUpperCase()}</span>
              </span>
            </label>
          </div>

          <label className="send-field" htmlFor={`embed-description-${action.id}`}>
            <span>Description</span>
            <textarea
              id={`embed-description-${action.id}`}
              className="textarea"
              rows={2}
              value={embed.description}
              onChange={(event) => patchEmbed({ description: event.target.value.slice(0, 4096) })}
              placeholder="We're glad to have you here, {user}. Say hi in the chat!"
              maxLength={4096}
            />
          </label>

          <details className="send-advanced">
            <summary>
              Advanced options
              <span>Footer and image</span>
              <ChevronDown size={14} />
            </summary>
            <div className="send-advanced-body">
              <label className="send-field" htmlFor={`embed-footer-${action.id}`}>
                <span>Footer</span>
                <input
                  id={`embed-footer-${action.id}`}
                  className="input"
                  type="text"
                  value={embed.footer}
                  onChange={(event) => patchEmbed({ footer: event.target.value.slice(0, 2048) })}
                  placeholder="Powered by {bot}"
                  maxLength={2048}
                  autoComplete="off"
                />
              </label>
              <label className="send-field" htmlFor={`embed-image-${action.id}`}>
                <span>Image URL</span>
                <input
                  id={`embed-image-${action.id}`}
                  className="input"
                  type="url"
                  value={embed.imageUrl}
                  onChange={(event) => patchEmbed({ imageUrl: event.target.value.slice(0, 2000) })}
                  placeholder="https://example.com/banner.png"
                  maxLength={2000}
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>
            </div>
          </details>
        </div>
      </Section>

      <Section
        title="Attachments"
        icon={Paperclip}
        summary={filesSummary}
        count={attachments.length > 0 ? String(attachments.length) : ''}
        open={openSections.files}
        onToggle={() => toggleSection('files')}
      >
        <div className="send-files-grid">
          <div
            className={`send-dropzone${dragOver ? ' dragging' : ''}${dropDisabled ? ' disabled' : ''}${uploading ? ' is-busy' : ''}`}
            role="button"
            tabIndex={dropDisabled ? -1 : 0}
            aria-disabled={dropDisabled}
            aria-busy={uploading || undefined}
            title="Images, video, audio, PDFs, archives and more. Up to 10 MB each, max 5."
            onClick={() => !dropDisabled && fileInputRef.current?.click()}
            onKeyDown={(event) => {
              if (!dropDisabled && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              if (!dropDisabled) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <input ref={fileInputRef} type="file" multiple hidden onChange={handleFileInput} />
            {uploading ? <Loader2 size={16} className="spin" /> : <UploadCloud size={16} />}
            <span>{uploading ? 'Uploading…' : atLimit ? 'Limit reached' : 'Add files'}</span>
          </div>

          <div className="send-file-list">
            {attachments.length === 0 ? (
              <div className="send-file-empty">No files attached</div>
            ) : attachments.map((uploadId) => {
              const upload = uploads[uploadId];
              if (!upload) {
                return (
                  <div key={uploadId} className="send-file missing">
                    <span className="send-file-icon"><File size={16} /></span>
                    <span className="send-file-copy">
                      <strong>Missing file</strong>
                      <small>Remove and upload it again</small>
                    </span>
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm icon-btn-danger"
                      onClick={() => onRemoveAttachment(uploadId)}
                      aria-label="Remove missing attachment"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              }
              const kind = fileKind(upload.mime, upload.filename);
              const Icon = FILE_ICONS[kind] || File;
              const isImage = kind === 'image' && upload.mime !== 'image/svg+xml';
              return (
                <div key={uploadId} className="send-file">
                  {isImage ? (
                    <img className="send-file-thumb" src={upload.url} alt="" />
                  ) : (
                    <span className="send-file-icon"><Icon size={16} /></span>
                  )}
                  <span className="send-file-copy">
                    <strong title={upload.filename}>{upload.filename}</strong>
                    <small>{formatBytes(upload.size)} · {kind === 'file' ? 'File' : kind.charAt(0).toUpperCase() + kind.slice(1)}</small>
                  </span>
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm icon-btn-danger"
                    onClick={() => onRemoveAttachment(uploadId)}
                    aria-label={`Remove ${upload.filename}`}
                    title="Remove attachment"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </Section>

      <Section
        title="Buttons"
        icon={MousePointerClick}
        summary={buttonsSummary}
        count={buttons.length > 0 ? String(buttons.length) : ''}
        open={openSections.buttons}
        onToggle={() => toggleSection('buttons')}
      >
        <div className="send-button-list">
          {buttons.map((button, buttonIndex) => {
            const isLink = button.style === 'link';
            const open = openButtonId === button.id;
            const dotStyle = isLink ? 'link' : button.style || 'primary';
            const clickAction = button.action || 'reply';
            const isRoleAction = clickAction === 'add_role' || clickAction === 'remove_role';
            const isKickOrBan = clickAction === 'kick_member' || clickAction === 'ban_member';
            const isBan = clickAction === 'ban_member';
            const typeLabel = isLink ? 'Link' : (BUTTON_ACTION_LABELS[clickAction] || 'Reply');
            return (
              <div key={button.id} className={`send-button-item${open ? ' open' : ''}`}>
                <div className="send-button-row">
                  <button
                    type="button"
                    className="send-button-main"
                    onClick={() => setOpenButtonId(open ? null : button.id)}
                    aria-expanded={open}
                  >
                    <span className={`send-style-dot style-${dotStyle}`} />
                    <span className="send-button-label">{button.label || 'Untitled'}</span>
                    <span className="send-button-type">{typeLabel}</span>
                    <span className="send-button-summary">{buttonSummary(button)}</span>
                    <ChevronDown size={14} className="send-button-chevron" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm icon-btn-danger send-button-remove"
                    onClick={() => removeButton(buttonIndex)}
                    title="Remove button"
                    aria-label="Remove button"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                {open && (
                  <div className="send-button-editor">
                    <div className="send-button-grid">
                      <label className="send-field" htmlFor={`button-label-${button.id}`}>
                        <span>Label</span>
                        <input
                          id={`button-label-${button.id}`}
                          className="input"
                          type="text"
                          value={button.label || ''}
                          onChange={(event) => updateButton(buttonIndex, { label: event.target.value.slice(0, 80) })}
                          placeholder="Learn more"
                          maxLength={80}
                          autoComplete="off"
                        />
                      </label>
                      <label className="send-field" htmlFor={`button-style-${button.id}`}>
                        <span>Style</span>
                        <select
                          id={`button-style-${button.id}`}
                          className="select"
                          value={button.style || 'primary'}
                          onChange={(event) => updateButton(buttonIndex, { style: event.target.value })}
                        >
                          {BUTTON_STYLES.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {isLink ? (
                      <label className="send-field" htmlFor={`button-url-${button.id}`}>
                        <span>URL</span>
                        <input
                          id={`button-url-${button.id}`}
                          className="input"
                          type="url"
                          value={button.url || ''}
                          onChange={(event) => updateButton(buttonIndex, { url: event.target.value.slice(0, 512) })}
                          placeholder="https://example.com"
                          maxLength={512}
                          autoComplete="off"
                          spellCheck={false}
                        />
                      </label>
                    ) : (
                      <>
                        <label className="send-field" htmlFor={`button-action-${button.id}`}>
                          <span>When clicked</span>
                          <select
                            id={`button-action-${button.id}`}
                            className="select"
                            value={clickAction}
                            onChange={(event) => updateButton(buttonIndex, { action: event.target.value })}
                          >
                            {BUTTON_ACTION_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                        </label>

                        {(isRoleAction || isKickOrBan) && (
                          <MemberActionFields
                            action={button}
                            onPatch={(patch) => updateButton(buttonIndex, patch)}
                            discordOptions={discordOptions}
                            idPrefix="button"
                          />
                        )}

                        {isRoleAction && (
                          <>
                            {discordOptions?.roles?.length > 0 && (
                              <select
                                className="select"
                                aria-label="Role from the test server"
                                value={discordOptions.roles.some((role) => role.id === button.roleId) ? button.roleId : ''}
                                onChange={(event) => updateButton(buttonIndex, { roleId: event.target.value })}
                              >
                                <option value="">Choose a role from the test server</option>
                                {discordOptions.roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                              </select>
                            )}
                            <label className="send-field" htmlFor={`button-role-${button.id}`}>
                              <span>Role ID</span>
                              <input
                                id={`button-role-${button.id}`}
                                className="input input-mono"
                                type="text"
                                inputMode="numeric"
                                value={button.roleId || ''}
                                onChange={(event) => updateButton(buttonIndex, { roleId: event.target.value.replace(/[^\d]/g, '').slice(0, 20) })}
                                placeholder="Enter a Role ID"
                                autoComplete="off"
                                spellCheck={false}
                              />
                            </label>
                            <span className="send-hint send-action-hint">The bot needs Manage Roles, and its role must be above the selected role.</span>
                          </>
                        )}

                        {isKickOrBan && (
                          <>
                            <label className="send-field" htmlFor={`button-reason-${button.id}`}>
                              <span>Reason (optional)</span>
                              <input
                                id={`button-reason-${button.id}`}
                                className="input"
                                type="text"
                                value={button.reason || ''}
                                onChange={(event) => updateButton(buttonIndex, { reason: event.target.value.slice(0, 512) })}
                                placeholder={isBan ? 'Serious rule violations' : 'Repeated rule violations'}
                                maxLength={512}
                                autoComplete="off"
                              />
                            </label>
                            {isBan && (
                              <label className="send-field" htmlFor={`button-ban-delete-${button.id}`}>
                                <span>Delete recent messages</span>
                                <select
                                  id={`button-ban-delete-${button.id}`}
                                  className="select"
                                  value={Number(button.deleteMessageSeconds) || 0}
                                  onChange={(event) => updateButton(buttonIndex, { deleteMessageSeconds: Number(event.target.value) })}
                                >
                                  {BAN_DELETE_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>{option.label}</option>
                                  ))}
                                </select>
                              </label>
                            )}
                            <span className="send-hint send-action-hint">
                              {isBan
                                ? 'The bot needs Ban Members, and its role must be above the target member. Server owners and the bot itself cannot be banned.'
                                : 'The bot needs Kick Members, and its role must be above the target member. Server owners and the bot itself cannot be kicked.'}
                            </span>
                          </>
                        )}

                        <label className="send-field" htmlFor={`button-response-${button.id}`}>
                          <span>{clickAction === 'reply' ? 'Response text' : 'Message after click (optional)'}</span>
                          <textarea
                            id={`button-response-${button.id}`}
                            className="textarea"
                            rows={2}
                            value={button.response || ''}
                            onChange={(event) => updateButton(buttonIndex, { response: event.target.value.slice(0, 2000) })}
                            placeholder={clickAction === 'reply' ? 'Here is what you asked for, {user}!' : 'Done.'}
                            maxLength={2000}
                          />
                        </label>
                        {clickAction !== 'reply' && (
                          <span className="send-hint send-action-hint">Runs when a member clicks the button. Leave Target user empty to act on the clicking member, or set a role check to limit who can use it.</span>
                        )}
                        <label className="send-check">
                          <input
                            type="checkbox"
                            checked={button.ephemeral !== false}
                            onChange={(event) => updateButton(buttonIndex, { ephemeral: event.target.checked })}
                          />
                          <span>Only visible to the user</span>
                        </label>
                      </>
                    )}

                    <div className="send-button-editor-foot">
                      <span>Button order</span>
                      <div>
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm"
                          onClick={() => moveButton(buttonIndex, -1)}
                          disabled={buttonIndex === 0}
                          title="Move button earlier"
                          aria-label="Move button earlier"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm"
                          onClick={() => moveButton(buttonIndex, 1)}
                          disabled={buttonIndex === buttons.length - 1}
                          title="Move button later"
                          aria-label="Move button later"
                        >
                          <ArrowDown size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="send-buttons-foot">
          <button type="button" className="send-add-button" onClick={addButton} disabled={buttonLimit}>
            <Plus size={14} /> Add button
          </button>
          <span className="send-limit">{buttons.length} of {MAX_BUTTONS}</span>
        </div>
      </Section>

      <Section
        title="Select menu"
        icon={ListFilter}
        summary={selectSummary}
        open={openSections.select}
        onToggle={() => toggleSection('select')}
        className={select.enabled ? '' : 'embed-off'}
        aside={(
          <button
            type="button"
            role="switch"
            aria-checked={select.enabled}
            aria-label="Enable select menu"
            className={`switch send-section-switch${select.enabled ? ' on' : ''}`}
            onClick={toggleSelect}
          >
            <span />
          </button>
        )}
      >
        <div className="send-select-editor">
          <div className="send-select-top">
            <label className="send-field" htmlFor={`select-placeholder-${action.id}`}>
              <span>Placeholder</span>
              <input
                id={`select-placeholder-${action.id}`}
                className="input"
                type="text"
                value={select.placeholder || ''}
                onChange={(event) => patchSelect({ placeholder: event.target.value.slice(0, 150) })}
                placeholder="Choose an option"
                maxLength={150}
                autoComplete="off"
              />
            </label>
            <label className="send-field send-select-limit" htmlFor={`select-min-${action.id}`}>
              <span>Min</span>
              <input
                id={`select-min-${action.id}`}
                className="input"
                type="number"
                min="0"
                max={Math.max(1, selectOptions.length)}
                step="1"
                value={select.minValues ?? 1}
                onChange={(event) => {
                  const raw = Number(event.target.value);
                  const minValues = Number.isFinite(raw) ? Math.min(selectOptions.length, Math.max(0, Math.round(raw))) : 0;
                  const maxValues = Math.max(minValues || 1, Number(select.maxValues) || 1);
                  patchSelect({ minValues, maxValues: Math.min(Math.max(1, selectOptions.length), maxValues) });
                }}
              />
            </label>
            <label className="send-field send-select-limit" htmlFor={`select-max-${action.id}`}>
              <span>Max</span>
              <input
                id={`select-max-${action.id}`}
                className="input"
                type="number"
                min="1"
                max={Math.max(1, selectOptions.length)}
                step="1"
                value={select.maxValues ?? 1}
                onChange={(event) => {
                  const raw = Number(event.target.value);
                  const maxValues = Number.isFinite(raw) ? Math.min(Math.max(1, selectOptions.length), Math.max(1, Math.round(raw))) : 1;
                  patchSelect({ maxValues, minValues: Math.min(Number(select.minValues) || 0, maxValues) });
                }}
              />
            </label>
          </div>

          <div className="send-select-options">
            {selectOptions.map((option, index) => (
              <div key={index} className="send-select-option">
                <div className="send-select-option-head">
                  <strong>Option {index + 1}</strong>
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm icon-btn-danger"
                    onClick={() => removeSelectOption(index)}
                    title="Remove option"
                    aria-label={`Remove option ${index + 1}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="send-select-option-grid">
                  <label className="send-field" htmlFor={`select-label-${action.id}-${index}`}>
                    <span>Label</span>
                    <input
                      id={`select-label-${action.id}-${index}`}
                      className="input"
                      type="text"
                      value={option.label || ''}
                      onChange={(event) => updateSelectOption(index, { label: event.target.value.slice(0, 100) })}
                      placeholder="Option label"
                      maxLength={100}
                      autoComplete="off"
                    />
                  </label>
                  <label className="send-field" htmlFor={`select-value-${action.id}-${index}`}>
                    <span>Value</span>
                    <input
                      id={`select-value-${action.id}-${index}`}
                      className="input input-mono"
                      type="text"
                      value={option.value || ''}
                      onChange={(event) => updateSelectOption(index, { value: event.target.value.slice(0, 100) })}
                      placeholder="value"
                      maxLength={100}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </label>
                </div>
                <label className="send-field" htmlFor={`select-description-${action.id}-${index}`}>
                  <span>Description (optional)</span>
                  <input
                    id={`select-description-${action.id}-${index}`}
                    className="input"
                    type="text"
                    value={option.description || ''}
                    onChange={(event) => updateSelectOption(index, { description: event.target.value.slice(0, 100) })}
                    placeholder="Shown under the option label"
                    maxLength={100}
                    autoComplete="off"
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="send-buttons-foot">
            <button type="button" className="send-add-button" onClick={addSelectOption} disabled={selectLimit}>
              <Plus size={14} /> Add option
            </button>
            <span className="send-limit">{selectOptions.length} of {MAX_SELECT_OPTIONS}</span>
          </div>
          <span className="send-hint send-action-hint">When a member chooses an option, the flow with the Select menu trigger runs. Use {'{values}'} in its messages to show the selected values. Select menus cannot share a message row with buttons.</span>
        </div>
      </Section>
    </div>
  );
}
