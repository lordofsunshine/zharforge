import crypto from 'node:crypto';
import { config } from '../config.js';
import { ValidationError } from '../errors.js';

const SNOWFLAKE = /^\d{17,20}$/;
const COMMAND_NAME = /^[a-z0-9_-]{1,32}$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;
const ID = /^[a-zA-Z0-9-]{8,64}$/;

const TRIGGER_TYPES = ['command', 'keyword', 'welcome'];
const ACTION_TYPES = ['send_message', 'add_reaction', 'add_role', 'remove_role', 'kick_member', 'ban_member'];
const DESTINATIONS = ['current', 'dm', 'channel', 'ephemeral'];
const MATCH_MODES = ['contains', 'exact', 'starts_with'];
const BUTTON_STYLES = ['primary', 'secondary', 'success', 'danger', 'link'];
const BUTTON_ACTIONS = ['reply', 'add_role', 'remove_role', 'kick_member', 'ban_member'];
const MAX_BUTTONS = 5;
const MAX_REASON = 512;
const MAX_BAN_DELETE_SECONDS = 604800;
const STATUSES = ['online', 'idle', 'dnd', 'invisible'];
const ACTIVITY_TYPES = ['Playing', 'Watching', 'Listening', 'Competing'];

export const DEFAULT_SETTINGS = {
  status: 'online',
  activityType: 'Playing',
  activityText: '',
  testGuildId: ''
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
  return { status, activityType, activityText, testGuildId };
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
      const rawSeconds = input.deleteMessageSeconds === undefined || input.deleteMessageSeconds === null
        ? 0
        : Number(input.deleteMessageSeconds);
      if (!Number.isInteger(rawSeconds) || rawSeconds < 0 || rawSeconds > MAX_BAN_DELETE_SECONDS) {
        fail(`${position} delete message window must be a whole number from 0 to ${MAX_BAN_DELETE_SECONDS} seconds.`);
      }
      deleteMessageSeconds = rawSeconds;
    }
    return {
      id: buttonId,
      label,
      style,
      url: '',
      action,
      roleId,
      reason,
      deleteMessageSeconds,
      response,
      ephemeral: input.ephemeral !== false
    };
  });
}

function sanitizeAction(raw, index, uploadIds, fail) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const type = input.type;
  if (!ACTION_TYPES.includes(type)) {
    fail(`Action ${index + 1} has an unsupported type.`);
  }
  const id = cleanId(input.id, newId());

  if (type === 'send_message') {
    const destination = DESTINATIONS.includes(input.destination) ? input.destination : 'current';
    const channelId = cleanText(input.channelId).trim();
    if (destination === 'channel' && !SNOWFLAKE.test(channelId)) {
      fail(`Action ${index + 1} needs a valid numeric Channel ID.`);
    }
    const content = cleanText(input.content).trim();
    if (content.length > 2000) {
      fail(`Action ${index + 1} message must be 2000 characters or fewer.`);
    }
    const embed = sanitizeEmbed(input.embed, fail);
    const embedHasContent = embed.enabled && Boolean(embed.title.trim() || embed.description.trim() || embed.footer.trim() || embed.imageUrl);
    const rawAttachments = Array.isArray(input.attachments) ? input.attachments : [];
    const attachments = [...new Set(rawAttachments.filter((item) => typeof item === 'string'))].slice(0, 5);
    for (const attachmentId of attachments) {
      if (!uploadIds.has(attachmentId)) {
        fail(`Action ${index + 1} references an attachment that no longer exists. Remove it and upload the file again.`);
      }
    }
    const buttons = sanitizeButtons(input.buttons, index + 1, fail);
    if (!content && !embedHasContent && attachments.length === 0 && buttons.length === 0) {
      fail(`Action ${index + 1} needs message text, a rich embed, an attachment, or a button.`);
    }
    return {
      id,
      type,
      destination,
      channelId: destination === 'channel' ? channelId : '',
      content,
      embed,
      attachments,
      buttons
    };
  }

  if (type === 'add_reaction') {
    return {
      id,
      type,
      emoji: requireText(input.emoji, 100, `Action ${index + 1} needs an emoji.`)
    };
  }

  if (type === 'kick_member' || type === 'ban_member') {
    const reason = cleanText(input.reason).trim();
    if (reason.length > MAX_REASON) {
      fail(`Action ${index + 1} reason must be ${MAX_REASON} characters or fewer.`);
    }
    if (type === 'kick_member') {
      return { id, type, reason };
    }
    const rawSeconds = input.deleteMessageSeconds === undefined || input.deleteMessageSeconds === null
      ? 0
      : Number(input.deleteMessageSeconds);
    if (!Number.isInteger(rawSeconds) || rawSeconds < 0 || rawSeconds > MAX_BAN_DELETE_SECONDS) {
      fail(`Action ${index + 1} delete message window must be a whole number from 0 to ${MAX_BAN_DELETE_SECONDS} seconds.`);
    }
    return { id, type, reason, deleteMessageSeconds: rawSeconds };
  }

  const roleId = requireText(input.roleId, 24, `Action ${index + 1} needs a Role ID.`).trim();
  if (!SNOWFLAKE.test(roleId)) {
    fail(`Action ${index + 1} needs a valid numeric Role ID.`);
  }
  return { id, type, roleId };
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
      throw new ValidationError(`${flowLabel}: command name must use 1–32 lowercase letters, numbers, hyphens or underscores.`);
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
    while (usedFlowIds.has(id)) {
      id = newId();
    }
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
          buttons: []
        }
      ]
    }
  ];
}

export function buildInviteUrl(applicationId) {
  const permissions = '268553286';
  return `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(applicationId)}&permissions=${permissions}&scope=bot%20applications.commands`;
}
