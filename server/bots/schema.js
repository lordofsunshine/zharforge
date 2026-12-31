import crypto from 'node:crypto';
import { config } from '../config.js';
import { ValidationError } from '../errors.js';

const SNOWFLAKE = /^\d{17,20}$/;
const COMMAND_NAME = /^[a-z0-9_-]{1,32}$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;
const ID = /^[a-zA-Z0-9-]{8,64}$/;
const VARIABLE_KEY = /^[a-zA-Z0-9_.-]{1,48}$/;
const MODAL_FIELD_ID = /^[a-zA-Z0-9_-]{1,32}$/;
const CUSTOM_ID = /^[a-zA-Z0-9_:-]{1,100}$/;

const TRIGGER_TYPES = ['command', 'keyword', 'welcome', 'reaction', 'button', 'select', 'modal', 'leave', 'role', 'thread', 'voice'];
const ACTION_TYPES = [
  'send_message', 'add_reaction', 'add_role', 'remove_role', 'kick_member', 'ban_member',
  'set_variable', 'add_xp', 'add_balance', 'temp_role', 'timeout_member', 'temp_channel',
  'send_poll', 'start_giveaway', 'send_suggestion', 'show_modal'
];
const DESTINATIONS = ['current', 'dm', 'channel', 'ephemeral'];
const MESSAGE_DESTINATIONS = ['current', 'channel'];
const POLL_DESTINATIONS = ['current', 'channel', 'dm'];
const MATCH_MODES = ['contains', 'exact', 'starts_with'];
const BUTTON_STYLES = ['primary', 'secondary', 'success', 'danger', 'link'];
const BUTTON_ACTIONS = ['reply', 'add_role', 'remove_role', 'kick_member', 'ban_member'];
const REACTION_ACTIONS = ['add', 'remove', 'both'];
const ROLE_ACTIONS = ['add', 'remove', 'both'];
const VOICE_ACTIONS = ['join', 'leave', 'move', 'both'];
const VARIABLE_SCOPES = ['user', 'server'];
const VARIABLE_OPERATIONS = ['set', 'add', 'delete'];
const MODAL_STYLES = ['short', 'paragraph'];
const CHANNEL_KINDS = ['text', 'voice'];
const MAX_BUTTONS = 5;
const MAX_SELECT_OPTIONS = 25;
const MAX_REASON = 512;
const MAX_BAN_DELETE_SECONDS = 604800;
const MAX_MINUTES = 43200;
const MAX_TIMEOUT_MINUTES = 40320;
const STATUSES = ['online', 'idle', 'dnd', 'invisible'];
const ACTIVITY_TYPES = ['Playing', 'Watching', 'Listening', 'Competing'];

export const DEFAULT_SETTINGS = {
  status: 'online',
  activityType: 'Playing',
  activityText: '',
  testGuildId: '',
  starboardChannelId: '',
  starboardThreshold: 3,
  starboardEmoji: '⭐'
};

export function newId() {
  return crypto.randomUUID();
}

export function sanitizeName(value) {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (!name) {
    throw new ValidationError('Bot name is required.');
  }
  if (name.length > 48) {
    throw new ValidationError('Bot name must be 48 characters or fewer.');
  }
  return name;
}

export function sanitizeSettings(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const status = STATUSES.includes(input.status) ? input.status : DEFAULT_SETTINGS.status;
  const activityType = ACTIVITY_TYPES.includes(input.activityType) ? input.activityType : DEFAULT_SETTINGS.activityType;
  const activityText = typeof input.activityText === 'string' ? input.activityText.trim().slice(0, 128) : '';
  const testGuildId = typeof input.testGuildId === 'string' ? input.testGuildId.trim() : '';
  if (testGuildId && !SNOWFLAKE.test(testGuildId)) {
    throw new ValidationError('Test Server ID must be a numeric Discord server ID.');
  }
  const starboardChannelId = typeof input.starboardChannelId === 'string' ? input.starboardChannelId.trim() : '';
  if (starboardChannelId && !SNOWFLAKE.test(starboardChannelId)) {
    throw new ValidationError('Starboard channel ID must be a numeric Discord channel ID.');
  }
  const thresholdRaw = Number(input.starboardThreshold);
  const starboardThreshold = Number.isInteger(thresholdRaw) ? Math.min(20, Math.max(1, thresholdRaw)) : DEFAULT_SETTINGS.starboardThreshold;
  const starboardEmoji = typeof input.starboardEmoji === 'string' ? input.starboardEmoji.trim().slice(0, 100) || DEFAULT_SETTINGS.starboardEmoji : DEFAULT_SETTINGS.starboardEmoji;
  return { status, activityType, activityText, testGuildId, starboardChannelId, starboardThreshold, starboardEmoji };
}

function cleanText(value) {
  return typeof value === 'string' ? value : '';
}

function cleanId(value, fallback) {
  return typeof value === 'string' && ID.test(value) ? value : fallback;
}

function requireText(value, max, message) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ValidationError(message);
  }
  if (value.length > max) {
    throw new ValidationError(`${message.replace(/\.$/, '')} must be ${max} characters or fewer.`);
  }
  return value.trim();
}

function wholeNumber(value, min, max, fallback, message) {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new ValidationError(message);
  }
  return parsed;
}

function sanitizeEmbed(raw, fail) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const enabled = Boolean(input.enabled);
  const title = cleanText(input.title).slice(0, 256);
  const description = cleanText(input.description).slice(0, 4096);
  const footer = cleanText(input.footer).slice(0, 2048);
  const imageUrl = cleanText(input.imageUrl).trim().slice(0, 2000);
  let color = cleanText(input.color).trim() || '#ff3b3f';

  if (!COLOR.test(color)) {
    fail('Embed color must be a hex color like #ff3b3f.');
  }
  color = color.toLowerCase();

  if (!enabled) {
    return { enabled: false, title: '', description: '', color, footer: '', imageUrl: '' };
  }

  if (imageUrl) {
    let parsed;
    try {
      parsed = new URL(imageUrl);
    } catch {
      fail('Embed image URL must be a valid HTTPS URL.');
    }
    if (parsed.protocol !== 'https:') fail('Embed image URL must use HTTPS.');
  }

  if (title.length + description.length + footer.length > 6000) {
    fail('Embed text cannot exceed 6000 characters in total.');
  }

  return { enabled: true, title, description, color, footer, imageUrl };
}

function sanitizeSelect(raw, actionNumber, fail) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const enabled = Boolean(input.enabled);
  if (!enabled) {
    return { enabled: false, placeholder: '', minValues: 1, maxValues: 1, options: [] };
  }
  const placeholder = cleanText(input.placeholder).trim().slice(0, 150) || 'Choose an option';
  const rawOptions = Array.isArray(input.options) ? input.options : [];
  if (rawOptions.length === 0) {
    fail(`Action ${actionNumber} select menu needs at least one option.`);
  }
  if (rawOptions.length > MAX_SELECT_OPTIONS) {
    fail(`Action ${actionNumber} select menu can have at most ${MAX_SELECT_OPTIONS} options.`);
  }
  const usedValues = new Set();
  const options = rawOptions.map((rawOption, optionIndex) => {
    const option = rawOption && typeof rawOption === 'object' ? rawOption : {};
    const position = `Action ${actionNumber}, select option ${optionIndex + 1}`;
    const label = cleanText(option.label).trim();
    if (!label) fail(`${position} needs a label.`);
    if (label.length > 100) fail(`${position} label must be 100 characters or fewer.`);
    let value = cleanText(option.value).trim();
    if (!value) value = label.slice(0, 100);
    if (value.length > 100) fail(`${position} value must be 100 characters or fewer.`);
    if (usedValues.has(value)) fail(`${position} value must be unique.`);
    usedValues.add(value);
    const description = cleanText(option.description).trim().slice(0, 100);
    return { label, value, description };
  });
  const minValues = wholeNumber(input.minValues, 0, options.length, 1, `Action ${actionNumber} select min values must be between 0 and ${options.length}.`);
  const maxValues = wholeNumber(input.maxValues, 1, options.length, 1, `Action ${actionNumber} select max values must be between 1 and ${options.length}.`);
  if (minValues > maxValues) fail(`Action ${actionNumber} select min values cannot exceed max values.`);
  return { enabled: true, placeholder, minValues, maxValues, options };
}

function sanitizeButtons(rawButtons, actionNumber, fail) {
  const list = Array.isArray(rawButtons) ? rawButtons : [];
  if (list.length > MAX_BUTTONS) {
    fail(`Action ${actionNumber} can have at most ${MAX_BUTTONS} buttons.`);
  }
  const usedIds = new Set();
  return list.map((rawButton, buttonIndex) => {
    const input = rawButton && typeof rawButton === 'object' ? rawButton : {};
    const position = `Action ${actionNumber}, button ${buttonIndex + 1}`;
    const label = cleanText(input.label).trim();
    if (!label) {
      fail(`${position} needs a label.`);
    }
    if (label.length > 80) {
      fail(`${position} label must be 80 characters or fewer.`);
    }
    const style = BUTTON_STYLES.includes(input.style) ? input.style : 'primary';
    let buttonId = cleanId(input.id, newId());
    while (usedIds.has(buttonId)) {
      buttonId = newId();
    }
    usedIds.add(buttonId);
    if (style === 'link') {
      const url = cleanText(input.url).trim();
      let parsedUrl;
      try {
        parsedUrl = new URL(url);
      } catch {
        fail(`${position} needs a valid HTTPS URL.`);
      }
      if (parsedUrl.protocol !== 'https:' || url.length > 512) {
        fail(`${position} needs a URL that starts with https:// and is no longer than 512 characters.`);
      }
      return { id: buttonId, label, style, url, response: '', ephemeral: true };
    }
    const action = BUTTON_ACTIONS.includes(input.action) ? input.action : 'reply';
    const response = cleanText(input.response).trim();
    if (action === 'reply' && !response) {
      fail(`${position} needs a response text.`);
    }
    if (response.length > 2000) {
      fail(`${position} response must be 2000 characters or fewer.`);
    }
    let roleId = '';
    if (action === 'add_role' || action === 'remove_role') {
      roleId = cleanText(input.roleId).trim();
      if (!SNOWFLAKE.test(roleId)) {
        fail(`${position} needs a valid numeric Role ID.`);
      }
    }
    let reason = '';
    let deleteMessageSeconds = 0;
    if (action === 'kick_member' || action === 'ban_member') {
      reason = cleanText(input.reason).trim();
      if (reason.length > MAX_REASON) {
        fail(`${position} reason must be ${MAX_REASON} characters or fewer.`);
      }
    }
    if (action === 'ban_member') {
      deleteMessageSeconds = wholeNumber(input.deleteMessageSeconds, 0, MAX_BAN_DELETE_SECONDS, 0, `${position} delete message window must be a whole number from 0 to ${MAX_BAN_DELETE_SECONDS} seconds.`);
    }
    const memberTarget = action === 'reply' ? { targetUserId: '', requiredRoleId: '' } : sanitizeButtonTarget(input, position, fail);
    return {
      id: buttonId,
      label,
      style,
      url: '',
      action,
      roleId,
      reason,
      deleteMessageSeconds,
      targetUserId: memberTarget.targetUserId,
      requiredRoleId: memberTarget.requiredRoleId,
      response,
      ephemeral: input.ephemeral !== false
    };
  });
}

function sanitizeRequiredRoleId(input, position, fail) {
  const roleId = cleanText(input.requiredRoleId).trim();
  if (!roleId) {
    fail(`${position} needs a required role ID for moderation actions.`);
  }
  if (!SNOWFLAKE.test(roleId)) {
    fail(`${position} required role ID must be a numeric Discord role ID.`);
  }
  return roleId;
}

function sanitizeTargetUserId(input, position, fail) {
  const value = cleanText(input.targetUserId).trim();
  if (!value) return '';
  if (value.length > 100) {
    fail(`${position} target user must be 100 characters or fewer.`);
  }
  return value;
}

function sanitizeButtonTarget(input, position, fail) {
  return {
    targetUserId: sanitizeTargetUserId(input, position, fail),
    requiredRoleId: sanitizeRequiredRoleId(input, position, fail)
  };
}

function sanitizeDestination(input, allowed, actionNumber, fail, label) {
  if (input === undefined || input === null || input === '') return 'current';
  if (!allowed.includes(input)) fail(`Action ${actionNumber} has an unsupported ${label} destination.`);
  return input;
}

function sanitizeChannelFields(input, destination, actionNumber, fail) {
  const channelId = cleanText(input.channelId).trim();
  if (destination === 'channel' && !SNOWFLAKE.test(channelId)) {
    fail(`Action ${actionNumber} needs a valid numeric Channel ID.`);
  }
  return destination === 'channel' ? channelId : '';
}

function sanitizeModalField(raw, actionNumber, fieldIndex, usedIds, fail) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const position = `Action ${actionNumber}, modal field ${fieldIndex + 1}`;
  const id = cleanText(input.id).trim();
  if (!MODAL_FIELD_ID.test(id)) fail(`${position} needs an ID using letters, numbers, hyphens or underscores.`);
  if (usedIds.has(id)) fail(`${position} ID must be unique.`);
  usedIds.add(id);
  const label = requireText(input.label, 45, `${position} needs a label.`);
  const style = MODAL_STYLES.includes(input.style) ? input.style : 'short';
  const placeholder = cleanText(input.placeholder).trim().slice(0, 100);
  const required = input.required !== false;
  const maxLengthRaw = input.maxLength === undefined || input.maxLength === null || input.maxLength === '' ? 0 : Number(input.maxLength);
  if (!Number.isInteger(maxLengthRaw) || maxLengthRaw < 0 || maxLengthRaw > 4000) {
    fail(`${position} max length must be a whole number from 0 to 4000.`);
  }
  return { id, label, style, placeholder, required, maxLength: maxLengthRaw };
}

function sanitizeAction(raw, index, uploadIds, fail) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const type = input.type;
  const number = index + 1;
  if (!ACTION_TYPES.includes(type)) {
    fail(`Action ${number} has an unsupported type.`);
  }
  const id = cleanId(input.id, newId());

  if (type === 'send_message') {
    const destination = DESTINATIONS.includes(input.destination) ? input.destination : 'current';
    const channelId = sanitizeChannelFields(input, destination, number, fail);
    const content = cleanText(input.content).trim();
    if (content.length > 2000) {
      fail(`Action ${number} message must be 2000 characters or fewer.`);
    }
    const embed = sanitizeEmbed(input.embed, fail);
    const embedHasContent = embed.enabled && Boolean(embed.title.trim() || embed.description.trim() || embed.footer.trim() || embed.imageUrl);
    const rawAttachments = Array.isArray(input.attachments) ? input.attachments : [];
    const attachments = [...new Set(rawAttachments.filter((item) => typeof item === 'string'))].slice(0, 5);
    for (const attachmentId of attachments) {
      if (!uploadIds.has(attachmentId)) {
        fail(`Action ${number} references an attachment that no longer exists. Remove it and upload the file again.`);
      }
    }
    const buttons = sanitizeButtons(input.buttons, number, fail);
    const select = sanitizeSelect(input.select, number, fail);
    if (!content && !embedHasContent && attachments.length === 0 && buttons.length === 0 && !select.enabled) {
      fail(`Action ${number} needs message text, a rich embed, an attachment, a button, or a select menu.`);
    }
    return { id, type, destination, channelId, content, embed, attachments, buttons, select };
  }

  if (type === 'add_reaction') {
    return { id, type, emoji: requireText(input.emoji, 100, `Action ${number} needs an emoji.`) };
  }

  if (type === 'kick_member' || type === 'ban_member') {
    const reason = cleanText(input.reason).trim();
    if (reason.length > MAX_REASON) {
      fail(`Action ${number} reason must be ${MAX_REASON} characters or fewer.`);
    }
    const targetUserId = sanitizeTargetUserId(input, `Action ${number}`, fail);
    const requiredRoleId = sanitizeRequiredRoleId(input, `Action ${number}`, fail);
    if (type === 'kick_member') return { id, type, reason, targetUserId, requiredRoleId };
    const deleteMessageSeconds = wholeNumber(input.deleteMessageSeconds, 0, MAX_BAN_DELETE_SECONDS, 0, `Action ${number} delete message window must be a whole number from 0 to ${MAX_BAN_DELETE_SECONDS} seconds.`);
    return { id, type, reason, deleteMessageSeconds, targetUserId, requiredRoleId };
  }

  if (type === 'add_role' || type === 'remove_role') {
    const roleId = requireText(input.roleId, 24, `Action ${number} needs a Role ID.`).trim();
    if (!SNOWFLAKE.test(roleId)) fail(`Action ${number} needs a valid numeric Role ID.`);
    const targetUserId = sanitizeTargetUserId(input, `Action ${number}`, fail);
    const requiredRoleId = sanitizeRequiredRoleId(input, `Action ${number}`, fail);
    return { id, type, roleId, targetUserId, requiredRoleId };
  }

  if (type === 'set_variable') {
    const scope = VARIABLE_SCOPES.includes(input.scope) ? input.scope : 'user';
    const key = cleanText(input.key).trim();
    if (!VARIABLE_KEY.test(key)) fail(`Action ${number} variable key must use 1-48 letters, numbers, dots, hyphens or underscores.`);
    const operation = VARIABLE_OPERATIONS.includes(input.operation) ? input.operation : 'set';
    let value = cleanText(input.value);
    if (value.length > 2000) fail(`Action ${number} variable value must be 2000 characters or fewer.`);
    if (operation === 'add') {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) fail(`Action ${number} increment must be a number.`);
      value = String(parsed);
    }
    if (operation === 'delete') value = '';
    return { id, type, scope, key, operation, value };
  }

  if (type === 'add_xp') {
    const amount = wholeNumber(input.amount, 1, 100000, 10, `Action ${number} XP amount must be a whole number from 1 to 100000.`);
    return { id, type, amount };
  }

  if (type === 'add_balance') {
    const amount = wholeNumber(input.amount, -1000000000, 1000000000, 10, `Action ${number} balance amount must be a whole number from -1000000000 to 1000000000.`);
    return { id, type, amount };
  }

  if (type === 'temp_role') {
    const roleId = requireText(input.roleId, 24, `Action ${number} needs a Role ID.`).trim();
    if (!SNOWFLAKE.test(roleId)) fail(`Action ${number} needs a valid numeric Role ID.`);
    const durationMinutes = wholeNumber(input.durationMinutes, 1, MAX_MINUTES, 60, `Action ${number} duration must be 1-${MAX_MINUTES} minutes.`);
    const targetUserId = sanitizeTargetUserId(input, `Action ${number}`, fail);
    const requiredRoleId = sanitizeRequiredRoleId(input, `Action ${number}`, fail);
    return { id, type, roleId, durationMinutes, targetUserId, requiredRoleId };
  }

  if (type === 'timeout_member') {
    const durationMinutes = wholeNumber(input.durationMinutes, 1, MAX_TIMEOUT_MINUTES, 10, `Action ${number} timeout duration must be 1-${MAX_TIMEOUT_MINUTES} minutes.`);
    const reason = cleanText(input.reason).trim();
    if (reason.length > MAX_REASON) fail(`Action ${number} reason must be ${MAX_REASON} characters or fewer.`);
    const targetUserId = sanitizeTargetUserId(input, `Action ${number}`, fail);
    const requiredRoleId = sanitizeRequiredRoleId(input, `Action ${number}`, fail);
    return { id, type, durationMinutes, reason, targetUserId, requiredRoleId };
  }

  if (type === 'temp_channel') {
    const name = requireText(input.name, 90, `Action ${number} needs a temporary channel name.`).trim();
    const kind = CHANNEL_KINDS.includes(input.kind) ? input.kind : 'text';
    const durationMinutes = wholeNumber(input.durationMinutes, 1, MAX_MINUTES, 60, `Action ${number} duration must be 1-${MAX_MINUTES} minutes.`);
    return { id, type, name, kind, private: Boolean(input.private), durationMinutes };
  }

  if (type === 'send_poll') {
    const destination = sanitizeDestination(input.destination, POLL_DESTINATIONS, number, fail, 'poll');
    const channelId = sanitizeChannelFields(input, destination, number, fail);
    const question = requireText(input.question, 300, `Action ${number} needs a poll question.`);
    const rawAnswers = Array.isArray(input.answers) ? input.answers : [];
    const answers = rawAnswers.map((answer) => cleanText(answer).trim()).filter(Boolean);
    if (answers.length < 2 || answers.length > 10) fail(`Action ${number} poll needs 2-10 answers.`);
    if (answers.some((answer) => answer.length > 55)) fail(`Action ${number} poll answers must be 55 characters or fewer.`);
    const durationHours = wholeNumber(input.durationHours, 1, 768, 24, `Action ${number} poll duration must be 1-768 hours.`);
    return { id, type, destination, channelId, question, answers, durationHours, allowMultiselect: Boolean(input.allowMultiselect) };
  }

  if (type === 'start_giveaway') {
    const destination = sanitizeDestination(input.destination, MESSAGE_DESTINATIONS, number, fail, 'giveaway');
    const channelId = sanitizeChannelFields(input, destination, number, fail);
    const prize = requireText(input.prize, 200, `Action ${number} needs a giveaway prize.`);
    const description = cleanText(input.description).trim().slice(0, 1000);
    const durationMinutes = wholeNumber(input.durationMinutes, 1, MAX_MINUTES, 60, `Action ${number} duration must be 1-${MAX_MINUTES} minutes.`);
    const winners = wholeNumber(input.winners, 1, 20, 1, `Action ${number} winners must be 1-20.`);
    return { id, type, destination, channelId, prize, description, durationMinutes, winners };
  }

  if (type === 'send_suggestion') {
    const destination = sanitizeDestination(input.destination, MESSAGE_DESTINATIONS, number, fail, 'suggestion');
    const channelId = sanitizeChannelFields(input, destination, number, fail);
    const text = requireText(input.text, 1000, `Action ${number} needs suggestion text.`);
    return { id, type, destination, channelId, text };
  }

  if (type === 'show_modal') {
    const title = requireText(input.title, 45, `Action ${number} needs a modal title.`);
    const customId = cleanText(input.customId).trim();
    if (customId && !CUSTOM_ID.test(customId)) fail(`Action ${number} modal custom ID must use 1-100 letters, numbers, underscores, hyphens or colons.`);
    const rawFields = Array.isArray(input.fields) ? input.fields : [];
    if (rawFields.length < 1 || rawFields.length > 5) fail(`Action ${number} modal needs 1-5 fields.`);
    const usedIds = new Set();
    const fields = rawFields.map((field, fieldIndex) => sanitizeModalField(field, number, fieldIndex, usedIds, fail));
    return { id, type, title, customId, fields };
  }

  return { id, type };
}

function sanitizeTrigger(raw, flowLabel) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const type = input.type;
  if (!TRIGGER_TYPES.includes(type)) {
    throw new ValidationError(`${flowLabel}: choose a trigger type.`);
  }
  if (type === 'command') {
    const command = input.command && typeof input.command === 'object' ? input.command : {};
    const name = cleanText(command.name).trim().replace(/^\//, '').toLowerCase();
    if (!COMMAND_NAME.test(name)) {
      throw new ValidationError(`${flowLabel}: command name must use 1-32 lowercase letters, numbers, hyphens or underscores.`);
    }
    const description = cleanText(command.description).trim() || 'No description';
    if (description.length > 100) {
      throw new ValidationError(`${flowLabel}: command description must be 100 characters or fewer.`);
    }
    return { type, command: { name, description } };
  }
  if (type === 'keyword') {
    const keyword = input.keyword && typeof input.keyword === 'object' ? input.keyword : {};
    const text = cleanText(keyword.text).trim();
    if (!text) {
      throw new ValidationError(`${flowLabel}: enter a keyword or phrase.`);
    }
    if (text.length > 200) {
      throw new ValidationError(`${flowLabel}: keyword must be 200 characters or fewer.`);
    }
    return {
      type,
      keyword: {
        text,
        match: MATCH_MODES.includes(keyword.match) ? keyword.match : 'contains',
        caseSensitive: Boolean(keyword.caseSensitive),
        ignoreBots: keyword.ignoreBots !== false
      }
    };
  }
  if (type === 'welcome' || type === 'leave') {
    return { type };
  }
  if (type === 'reaction') {
    const reaction = input.reaction && typeof input.reaction === 'object' ? input.reaction : {};
    return {
      type,
      reaction: {
        emoji: cleanText(reaction.emoji).trim().slice(0, 100),
        action: REACTION_ACTIONS.includes(reaction.action) ? reaction.action : 'both',
        ignoreBots: reaction.ignoreBots !== false
      }
    };
  }
  if (type === 'role') {
    const role = input.role && typeof input.role === 'object' ? input.role : {};
    const roleId = cleanText(role.roleId).trim();
    if (roleId && !SNOWFLAKE.test(roleId)) {
      throw new ValidationError(`${flowLabel}: role ID must be a numeric Discord role ID or empty.`);
    }
    return {
      type,
      role: {
        action: ROLE_ACTIONS.includes(role.action) ? role.action : 'both',
        roleId
      }
    };
  }
  if (type === 'voice') {
    const voice = input.voice && typeof input.voice === 'object' ? input.voice : {};
    const channelId = cleanText(voice.channelId).trim();
    if (channelId && !SNOWFLAKE.test(channelId)) {
      throw new ValidationError(`${flowLabel}: voice channel ID must be a numeric Discord channel ID or empty.`);
    }
    return {
      type,
      voice: {
        action: VOICE_ACTIONS.includes(voice.action) ? voice.action : 'join',
        channelId
      }
    };
  }
  if (type === 'thread') return { type };
  if (type === 'button' || type === 'select' || type === 'modal') {
    const key = type === 'button' ? 'button' : type === 'select' ? 'select' : 'modal';
    const value = input[key] && typeof input[key] === 'object' ? input[key] : {};
    const customId = cleanText(value.customId).trim().slice(0, 100);
    return { type, [key]: { customId } };
  }
  return { type: 'welcome' };
}

export function sanitizeFlows(rawFlows, uploadIds = new Set()) {
  if (rawFlows === undefined) {
    return [];
  }
  if (!Array.isArray(rawFlows)) {
    throw new ValidationError('Flows must be a list.');
  }
  const maxFlows = config.limits.maxFlowsPerBot;
  if (rawFlows.length > maxFlows) {
    throw new ValidationError(`A bot can have at most ${maxFlows} flows.`);
  }

  const usedFlowIds = new Set();
  const usedActionIds = new Set();
  const commandNames = new Set();

  return rawFlows.map((rawFlow, flowIndex) => {
    const input = rawFlow && typeof rawFlow === 'object' ? rawFlow : {};
    let id = cleanId(input.id, newId());
    while (usedFlowIds.has(id)) id = newId();
    usedFlowIds.add(id);

    const fallbackName = `Flow ${flowIndex + 1}`;
    const name = cleanText(input.name).trim().slice(0, 60) || fallbackName;
    const flowLabel = `Flow "${name}"`;
    const enabled = input.enabled !== false;
    const stopOnError = input.stopOnError !== false;
    const cooldownRaw = Number(input.cooldown);
    const cooldown = Number.isFinite(cooldownRaw) ? Math.min(3600, Math.max(0, Math.round(cooldownRaw))) : 0;
    const trigger = sanitizeTrigger(input.trigger, flowLabel);

    if (trigger.type === 'command') {
      if (commandNames.has(trigger.command.name)) {
        throw new ValidationError(`${flowLabel}: /${trigger.command.name} is already used by another flow.`);
      }
      commandNames.add(trigger.command.name);
    }

    const rawActions = Array.isArray(input.actions) ? input.actions : [];
    if (rawActions.length > 20) {
      throw new ValidationError(`${flowLabel}: a flow can have at most 20 actions.`);
    }
    const actions = rawActions.map((action, actionIndex) => sanitizeAction(action, actionIndex, uploadIds, (message) => {
      throw new ValidationError(`${flowLabel}: ${message}`);
    }));
    const modalCount = actions.filter((action) => action.type === 'show_modal').length;
    if (trigger.type === 'command' && modalCount > 0 && (actions[0]?.type !== 'show_modal' || modalCount > 1)) {
      throw new ValidationError(`${flowLabel}: Show modal must be the first action in a slash command flow.`);
    }
    const parallelActions = input.parallelActions === true && actions.length > 1 && actions.every((action) => action.type === 'send_message' && action.destination !== 'ephemeral');
    for (const action of actions) {
      while (usedActionIds.has(action.id)) action.id = newId();
      usedActionIds.add(action.id);
    }

    return { id, name, enabled, cooldown, stopOnError, parallelActions, trigger, actions };
  });
}

export function createStarterFlows() {
  return [
    {
      id: newId(),
      name: 'Hello command',
      enabled: true,
      cooldown: 0,
      stopOnError: true,
      parallelActions: false,
      trigger: {
        type: 'command',
        command: { name: 'hello', description: 'Say hello to the bot' }
      },
      actions: [
        {
          id: newId(),
          type: 'send_message',
          destination: 'current',
          channelId: '',
          content: "Hey {user}! 👋 I'm online and ready to help.",
          embed: { enabled: false, title: '', description: '', color: '#ff3b3f', footer: '', imageUrl: '' },
          attachments: [],
          buttons: [],
          select: { enabled: false, placeholder: '', minValues: 1, maxValues: 1, options: [] }
        }
      ]
    }
  ];
}

export function buildInviteUrl(applicationId) {
  const permissions = '1099780181078';
  return `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(applicationId)}&permissions=${permissions}&scope=bot%20applications.commands`;
}
