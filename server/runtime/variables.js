import * as dataStore from './data.js';

const MAX_COOLDOWN_USERS = 10000;
const COOLDOWN_CLEANUP_INTERVAL = 30000;

export function levelFromXp(xp) {
  const value = Math.max(0, Number(xp) || 0);
  return Math.floor((1 + Math.sqrt(1 + (8 * value) / 100)) / 2);
}

function formatValue(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function createDataStore(ctx) {
  if (ctx.data) return ctx.data;
  const botId = ctx.botId;
  return {
    getVariable: (scope, scopeId, key) => dataStore.getVariable(botId, scope, scopeId, key),
    setVariable: (scope, scopeId, key, value) => dataStore.setVariable(botId, scope, scopeId, key, value),
    deleteVariable: (scope, scopeId, key) => dataStore.deleteVariable(botId, scope, scopeId, key),
    getStorage: (key, fallback) => dataStore.getStorage(botId, key, fallback),
    setStorage: (key, value) => dataStore.setStorage(botId, key, value),
    deleteStorage: (key) => dataStore.deleteStorage(botId, key),
    addTask: (kind, payload, dueAt) => dataStore.addTask(botId, kind, payload, dueAt),
    listDueTasks: (now) => dataStore.listDueTasks(botId, now),
    listTasks: () => dataStore.listTasks(botId),
    removeTask: (id) => dataStore.removeTask(botId, id)
  };
}

export function variableScope(scope, ctx) {
  const guildId = ctx.guild?.id || 'dm';
  if (scope === 'server') {
    if (!ctx.guild?.id) throw new Error('Server variables only work inside a server.');
    return { scope: 'server', scopeId: dataStore.serverScopeId(ctx.guild.id) };
  }
  return { scope: 'user', scopeId: dataStore.userScopeId(guildId, ctx.user?.id || 'unknown') };
}

export function interpolate(text, ctx, channelOverride) {
  const channel = channelOverride === undefined ? ctx.channel : channelOverride;
  const store = createDataStore(ctx);
  const readUser = (key) => {
    try {
      const { scope, scopeId } = variableScope('user', ctx);
      return store.getVariable(scope, scopeId, key);
    } catch {
      return null;
    }
  };
  const readServer = (key) => {
    try {
      if (!ctx.guild?.id) return null;
      return store.getVariable('server', dataStore.serverScopeId(ctx.guild.id), key);
    } catch {
      return null;
    }
  };
  const xp = Number(readUser('__xp')) || 0;
  const balance = Number(readUser('__balance')) || 0;
  const roleId = ctx.role?.id || ctx.roleId || '';
  const roleName = ctx.role?.name || ctx.roleName || '';
  const voiceChannel = ctx.voiceChannel;
  const voiceMention = voiceChannel?.id ? `<#${voiceChannel.id}>` : voiceChannel ? String(voiceChannel) : '';
  const selected = Array.isArray(ctx.values) ? ctx.values : ctx.values !== undefined && ctx.values !== null ? [ctx.values] : [];
  const values = {
    user: ctx.user?.id ? `<@${ctx.user.id}>` : '',
    username: ctx.user?.username || '',
    displayName: ctx.member?.displayName || ctx.user?.globalName || ctx.user?.username || '',
    server: ctx.guild?.name || 'the server',
    memberCount: ctx.guild ? String(ctx.guild.memberCount ?? '') : '',
    channel: channel ? `<#${channel.id}>` : 'this channel',
    bot: ctx.client?.user?.username || 'the bot',
    xp: String(xp),
    level: String(levelFromXp(xp)),
    balance: String(balance),
    values: selected.map(formatValue).join(', '),
    role: roleId ? `<@&${roleId}>` : '',
    roleName: roleName || ctx.role?.name || '',
    voiceChannel: voiceMention
  };
  return String(text ?? '').replace(/\{([^{}]+)\}/g, (match, token) => {
    if (token.startsWith('userVar:')) {
      return formatValue(readUser(token.slice(8)));
    }
    if (token.startsWith('serverVar:')) {
      return formatValue(readServer(token.slice(10)));
    }
    if (token.startsWith('modal.')) {
      return formatValue(ctx.modalValues?.[token.slice(6)]);
    }
    if (Object.prototype.hasOwnProperty.call(values, token)) return values[token];
    return match;
  });
}

export function matchesKeyword(content, keyword) {
  if (!content || !keyword?.text) return false;
  const source = keyword.caseSensitive ? content : content.toLowerCase();
  const needle = keyword.caseSensitive ? keyword.text : keyword.text.toLowerCase();
  const trimmed = source.trim();
  if (keyword.match === 'exact') return trimmed === needle.trim();
  if (keyword.match === 'starts_with') return trimmed.startsWith(needle);
  return source.includes(needle);
}

export function matchesTriggerEmoji(triggerEmoji, reactionEmoji) {
  const wanted = String(triggerEmoji || '').trim();
  if (!wanted) return true;
  const name = reactionEmoji?.name || '';
  const id = reactionEmoji?.id || '';
  const animated = reactionEmoji?.animated ? 'a' : '';
  return (
    wanted === name ||
    wanted === `${name}:${id}` ||
    wanted === `<${animated}:${name}:${id}>` ||
    wanted === `<:${name}:${id}>` ||
    wanted === id
  );
}

export function createCooldowns() {
  const state = new Map();
  let lastCleanup = 0;

  function cleanup(now) {
    if (now - lastCleanup < COOLDOWN_CLEANUP_INTERVAL) return;
    lastCleanup = now;
    for (const [flowId, users] of state) {
      for (const [userId, expiresAt] of users) {
        if (expiresAt <= now) users.delete(userId);
      }
      if (users.size === 0) state.delete(flowId);
    }
  }

  return {
    remaining(flow, userId) {
      if (!flow.cooldown) return 0;
      const now = Date.now();
      cleanup(now);
      const users = state.get(flow.id);
      const expiresAt = users?.get(userId) || 0;
      const left = expiresAt - now;
      if (left <= 0) {
        users?.delete(userId);
        if (users?.size === 0) state.delete(flow.id);
        return 0;
      }
      return Math.ceil(left / 1000);
    },
    start(flow, userId) {
      if (!flow.cooldown) return;
      const now = Date.now();
      cleanup(now);
      let users = state.get(flow.id);
      if (!users) {
        users = new Map();
        state.set(flow.id, users);
      }
      users.delete(userId);
      users.set(userId, now + flow.cooldown * 1000);
      while (users.size > MAX_COOLDOWN_USERS) {
        users.delete(users.keys().next().value);
      }
    }
  };
}
