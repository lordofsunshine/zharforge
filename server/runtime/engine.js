import fs from 'node:fs/promises';
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags
} from 'discord.js';

const BUTTON_STYLE_MAP = {
  primary: ButtonStyle.Primary,
  secondary: ButtonStyle.Secondary,
  success: ButtonStyle.Success,
  danger: ButtonStyle.Danger
};
const MAX_BUTTONS = 5;
const MAX_COOLDOWN_USERS = 10000;
const COOLDOWN_CLEANUP_INTERVAL = 30000;

export function flowLabel(flow) {
  return `Flow "${flow.name}"`;
}

export function buttonCustomId(actionId, buttonId) {
  return `zf:${actionId}:${buttonId}`;
}

export function parseButtonCustomId(customId) {
  if (typeof customId !== 'string' || !customId.startsWith('zf:')) return null;
  const parts = customId.split(':');
  if (parts.length !== 3 || !/^[a-zA-Z0-9-]{8,64}$/.test(parts[1]) || !/^[a-zA-Z0-9-]{8,64}$/.test(parts[2])) {
    return null;
  }
  return { actionId: parts[1], buttonId: parts[2] };
}

export function matchesKeyword(content, keyword) {
  if (!content || !keyword.text) return false;
  const source = keyword.caseSensitive ? content : content.toLowerCase();
  const needle = keyword.caseSensitive ? keyword.text : keyword.text.toLowerCase();
  const trimmed = source.trim();
  if (keyword.match === 'exact') return trimmed === needle.trim();
  if (keyword.match === 'starts_with') return trimmed.startsWith(needle);
  return source.includes(needle);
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

export function fallbackChannel(guild) {
  if (!guild) return null;
  const me = guild.members?.me;
  if (me && guild.systemChannel && typeof guild.systemChannel.send === 'function' && guild.systemChannel.isTextBased()) {
    const permissions = guild.systemChannel.permissionsFor(me);
    if (permissions?.has('ViewChannel') && permissions.has('SendMessages')) return guild.systemChannel;
  }
  return guild.channels.cache.find((channel) => {
    if (!channel.isTextBased() || typeof channel.send !== 'function' || channel.isThread()) return false;
    if (!me) return false;
    const permissions = channel.permissionsFor(me);
    return permissions?.has('ViewChannel') && permissions.has('SendMessages');
  }) || null;
}

export function interpolate(text, ctx, channelOverride) {
  const channel = channelOverride === undefined ? ctx.channel : channelOverride;
  const values = {
    user: `<@${ctx.user.id}>`,
    username: ctx.user.username,
    displayName: ctx.member?.displayName || ctx.user.globalName || ctx.user.username,
    server: ctx.guild?.name || 'the server',
    memberCount: ctx.guild ? String(ctx.guild.memberCount ?? '') : '',
    channel: channel ? `<#${channel.id}>` : 'this channel',
    bot: ctx.client.user?.username || 'the bot'
  };
  return String(text ?? '').replace(/\{(user|username|displayName|server|memberCount|channel|bot)\}/g, (match, key) => (
    Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
  ));
}

async function resolveTarget(action, ctx) {
  if (action.destination === 'ephemeral') {
    return { ephemeral: true, dm: false, channel: ctx.channel || null };
  }
  if (action.destination === 'dm') {
    return { dm: true, channel: null };
  }
  if (action.destination === 'channel') {
    let channel;
    try {
      channel = await ctx.client.channels.fetch(action.channelId);
    } catch {
      channel = null;
    }
    if (!channel || !channel.isTextBased() || typeof channel.send !== 'function') {
      throw new Error(`Channel ${action.channelId} is not a text channel the bot can access.`);
    }
    const channelMember = channel.guild?.members?.me;
    const permissions = channelMember ? channel.permissionsFor(channelMember) : null;
    if (!permissions?.has('ViewChannel') || !(channel.isThread() ? permissions.has('SendMessagesInThreads') : permissions.has('SendMessages'))) {
      throw new Error(`The bot cannot view or send messages in channel ${action.channelId}.`);
    }
    return { dm: false, channel };
  }
  let channel = ctx.channel;
  if (!channel || typeof channel.send !== 'function') channel = fallbackChannel(ctx.guild);
  if (!channel || typeof channel.send !== 'function') {
    throw new Error('No channel is available. Choose a specific channel or direct message destination.');
  }
  const channelMember = channel.guild?.members?.me;
  const permissions = channelMember ? channel.permissionsFor(channelMember) : null;
  if (!permissions?.has('ViewChannel') || !(channel.isThread() ? permissions.has('SendMessagesInThreads') : permissions.has('SendMessages'))) {
    throw new Error(`The bot cannot send messages in channel ${channel.id}.`);
  }
  return { dm: false, channel };
}

async function buildPayload(action, ctx, channel) {
  if (ctx.signal?.aborted) throw new Error('Flow execution was cancelled after its time limit.');
  const payload = {
    allowedMentions: {
      parse: [],
      users: [],
      roles: [],
      repliedUser: false
    }
  };
  const content = interpolate(action.content, ctx, channel).trim();
  if (content) payload.content = content.slice(0, 2000);

  if (action.embed?.enabled) {
    const embed = new EmbedBuilder();
    const title = interpolate(action.embed.title, ctx, channel).trim();
    const description = interpolate(action.embed.description, ctx, channel).trim();
    const footer = interpolate(action.embed.footer, ctx, channel).trim();
    if (title) embed.setTitle(title.slice(0, 256));
    if (description) embed.setDescription(description.slice(0, 4096));
    if (action.embed.color) embed.setColor(action.embed.color);
    if (footer) embed.setFooter({ text: footer.slice(0, 2048) });
    if (action.embed.imageUrl) embed.setImage(action.embed.imageUrl);
    if (title || description || footer || action.embed.imageUrl) payload.embeds = [embed];
  }

  const files = [];
  for (const attachmentId of action.attachments || []) {
    if (ctx.signal?.aborted) throw new Error('Flow execution was cancelled after its time limit.');
    const upload = ctx.uploads[attachmentId];
    if (!upload) {
      ctx.log('warn', `Attachment "${attachmentId}" is missing and was skipped.`);
      continue;
    }
    try {
      await fs.access(upload.path);
      files.push(new AttachmentBuilder(upload.path, { name: upload.name }));
    } catch {
      ctx.log('warn', `Attachment "${upload.name || attachmentId}" is missing on disk and was skipped.`);
    }
  }
  if (files.length) payload.files = files;

  const row = buildButtons(action, ctx, channel);
  if (row) payload.components = [row];

  if (!payload.content && !payload.embeds?.length && !payload.files?.length && !payload.components?.length) {
    throw new Error('Message is empty. Add text, an embed, an attachment, or a button.');
  }
  return payload;
}

function buildButtons(action, ctx, channel) {
  const buttons = Array.isArray(action.buttons) ? action.buttons : [];
  if (buttons.length === 0) return null;
  const builders = [];
  buttons.slice(0, MAX_BUTTONS).forEach((button) => {
    if (!button || typeof button !== 'object') return;
    const label = interpolate(button.label, ctx, channel).trim().slice(0, 80) || 'Button';
    if (button.style === 'link') {
      const url = String(button.url || '').trim();
      if (!/^https:\/\/\S+$/i.test(url)) return;
      builders.push(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(label).setURL(url.slice(0, 512)));
      return;
    }
    const style = BUTTON_STYLE_MAP[button.style] || ButtonStyle.Primary;
    builders.push(
      new ButtonBuilder()
        .setStyle(style)
        .setLabel(label)
        .setCustomId(buttonCustomId(action.id, button.id))
    );
  });
  if (builders.length === 0) return null;
  return new ActionRowBuilder().addComponents(builders);
}

async function sendMessage(action, ctx) {
  if (ctx.signal?.aborted) throw new Error('Flow execution was cancelled after its time limit.');
  const target = await resolveTarget(action, ctx);
  const payload = await buildPayload(action, ctx, target.channel);
  if (ctx.signal?.aborted) throw new Error('Flow execution was cancelled after its time limit.');
  if (target.ephemeral) {
    if (!ctx.interaction) throw new Error('Ephemeral messages only work with a slash command trigger.');
    let sent;
    if (ctx.interaction.deferred && !ctx.ephemeralResponseSent) {
      await ctx.interaction.editReply(payload);
      sent = await ctx.interaction.fetchReply().catch(() => null);
      ctx.ephemeralResponseSent = true;
    } else {
      sent = await ctx.interaction.followUp({ ...payload, flags: MessageFlags.Ephemeral });
    }
    ctx.lastBotMessage = sent || null;
    ctx.log('success', `Ephemeral message sent to ${ctx.user.username}.`);
    return;
  }
  const sent = target.dm ? await ctx.user.send(payload) : await target.channel.send(payload);
  ctx.lastBotMessage = sent || null;
  if (target.dm) {
    ctx.log('success', `Direct message sent to ${ctx.user.username}.`);
  } else {
    const name = target.channel.name ? `#${target.channel.name}` : 'channel';
    ctx.log('success', `Message sent to ${name}.`);
  }
}

async function addReaction(action, ctx) {
  const target = ctx.triggerMessage || ctx.lastBotMessage;
  if (!target) throw new Error('No message to react to. Put Add reaction after Send message, or use a keyword trigger.');
  await target.react(action.emoji);
  ctx.log('success', `Reacted with ${action.emoji}.`);
}

const MEMBER_ACTIONS = new Set(['add_role', 'remove_role', 'kick_member', 'ban_member']);

async function resolveMember(ctx) {
  let member = ctx.member;
  if (!member && ctx.guild) {
    try {
      member = await ctx.guild.members.fetch(ctx.user.id);
    } catch {
      member = null;
    }
  }
  if (!member) throw new Error('Could not find the server member for this action.');
  return member;
}

export async function runMemberAction(kind, options, ctx) {
  if (!MEMBER_ACTIONS.has(kind)) throw new Error(`Unsupported member action: ${kind}`);
  if (!ctx.guild) throw new Error('This action only works inside a server.');
  const member = await resolveMember(ctx);
  if (kind === 'add_role' || kind === 'remove_role') {
    const roleId = String(options?.roleId || '');
    const role = ctx.guild.roles.cache.get(roleId) || await ctx.guild.roles.fetch(roleId).catch(() => null);
    if (!role) throw new Error(`Role ${roleId} is not available in this server.`);
    if (kind === 'add_role') {
      await member.roles.add(role);
      ctx.log('success', `Role ${role.name} added to ${ctx.user.username}.`);
    } else {
      await member.roles.remove(role);
      ctx.log('success', `Role ${role.name} removed from ${ctx.user.username}.`);
    }
    return;
  }

  if (ctx.client?.user?.id && member.id === ctx.client.user.id) {
    throw new Error('The bot cannot target itself.');
  }
  if (ctx.guild.ownerId && member.id === ctx.guild.ownerId) {
    throw new Error(`The server owner cannot be ${kind === 'kick_member' ? 'kicked' : 'banned'}.`);
  }
  const reason = interpolate(options?.reason || '', ctx).trim().slice(0, 512);
  if (kind === 'kick_member') {
    await member.kick(reason || undefined);
    ctx.log('success', `Kicked ${ctx.user.username}${reason ? `: ${reason}` : '.'}`);
    return;
  }
  const requestedSeconds = Number(options?.deleteMessageSeconds);
  const deleteMessageSeconds = Number.isInteger(requestedSeconds)
    ? Math.min(604800, Math.max(0, requestedSeconds))
    : 0;
  const banOptions = { deleteMessageSeconds };
  if (reason) banOptions.reason = reason;
  await member.ban(banOptions);
  ctx.log('success', `Banned ${ctx.user.username}${reason ? `: ${reason}` : '.'}`);
}

async function executeAction(action, index, ctx) {
  try {
    if (ctx.signal?.aborted) throw new Error('Flow execution was cancelled after its time limit.');
    if (action.type === 'send_message') {
      await sendMessage(action, ctx);
    } else if (action.type === 'add_reaction') {
      await addReaction(action, ctx);
    } else if (MEMBER_ACTIONS.has(action.type)) {
      await runMemberAction(action.type, action, ctx);
    }
    return null;
  } catch (error) {
    const label = action.type.replace(/_/g, ' ');
    const message = `Action ${index + 1} (${label}) failed: ${error?.message || 'Unknown error'}`;
    ctx.log('error', message);
    return error;
  }
}

export async function executeActions(flow, ctx) {
  if (flow.parallelActions && flow.actions.every((action) => action.type === 'send_message' && action.destination !== 'ephemeral')) {
    const results = await Promise.all(flow.actions.map((action, index) => executeAction(action, index, ctx)));
    if (flow.stopOnError !== false && results.some(Boolean)) return;
    return;
  }

  for (let index = 0; index < flow.actions.length; index += 1) {
    if (ctx.signal?.aborted) break;
    const error = await executeAction(flow.actions[index], index, ctx);
    if (error && flow.stopOnError !== false) break;
  }
}
