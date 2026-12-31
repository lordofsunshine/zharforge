import fs from 'node:fs/promises';
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  PollLayoutType,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';
import { createDataStore, interpolate, levelFromXp, variableScope } from './variables.js';

export {
  createCooldowns,
  createDataStore,
  interpolate,
  levelFromXp,
  matchesKeyword,
  matchesTriggerEmoji,
  variableScope
} from './variables.js';

const BUTTON_STYLE_MAP = {
  primary: ButtonStyle.Primary,
  secondary: ButtonStyle.Secondary,
  success: ButtonStyle.Success,
  danger: ButtonStyle.Danger
};
const MAX_BUTTONS = 5;
const ID_PATTERN = /^[a-zA-Z0-9-]{8,64}$/;
const SNOWFLAKE = /^\d{17,20}$/;

export function flowLabel(flow) {
  return `Flow "${flow.name}"`;
}

export function buttonCustomId(actionId, buttonId) {
  return `zf:${actionId}:${buttonId}`;
}

export function parseButtonCustomId(customId) {
  if (typeof customId !== 'string' || !customId.startsWith('zf:')) return null;
  const parts = customId.split(':');
  if (parts.length !== 3 || !ID_PATTERN.test(parts[1]) || !ID_PATTERN.test(parts[2])) {
    return null;
  }
  return { actionId: parts[1], buttonId: parts[2] };
}

export function selectMenuCustomId(actionId) {
  return `zfsm:${actionId}`;
}

export function parseSelectCustomId(customId) {
  if (typeof customId !== 'string' || !customId.startsWith('zfsm:')) return null;
  const actionId = customId.slice(5);
  if (!ID_PATTERN.test(actionId)) return null;
  return { actionId };
}

export function modalCustomId(action) {
  return action.customId || `zfm:${action.id}`;
}

export function parseModalCustomId(customId) {
  if (typeof customId !== 'string' || !customId.startsWith('zfm:')) return null;
  const actionId = customId.slice(4);
  if (!ID_PATTERN.test(actionId)) return null;
  return { actionId };
}

export function giveawayCustomId(messageId) {
  return `zfg:${messageId}`;
}

export function parseGiveawayCustomId(customId) {
  if (typeof customId !== 'string' || !customId.startsWith('zfg:')) return null;
  const messageId = customId.slice(4);
  if (!SNOWFLAKE.test(messageId)) return null;
  return { messageId };
}

export function suggestionCustomId(messageId, vote) {
  return `zfs:${messageId}:${vote}`;
}

export function parseSuggestionCustomId(customId) {
  if (typeof customId !== 'string' || !customId.startsWith('zfs:')) return null;
  const parts = customId.split(':');
  if (parts.length !== 3 || !SNOWFLAKE.test(parts[1]) || !['up', 'down'].includes(parts[2])) return null;
  return { messageId: parts[1], vote: parts[2] };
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

export function buildSelectMenu(action, ctx, channel) {
  const select = action.select;
  if (!select?.enabled || !Array.isArray(select.options) || select.options.length === 0) return null;
  const used = new Set();
  const options = [];
  select.options.slice(0, 25).forEach((option, index) => {
    if (!option || typeof option !== 'object') return;
    const label = interpolate(option.label, ctx, channel).trim().slice(0, 100) || `Option ${index + 1}`;
    let value = interpolate(option.value || option.label, ctx, channel).trim().slice(0, 100) || `option-${index + 1}`;
    let suffix = 2;
    while (used.has(value)) {
      const tail = `-${suffix}`;
      value = `${value.slice(0, 100 - tail.length)}${tail}`;
      suffix += 1;
    }
    used.add(value);
    const builder = new StringSelectMenuOptionBuilder().setLabel(label).setValue(value);
    const description = interpolate(option.description || '', ctx, channel).trim().slice(0, 100);
    if (description) builder.setDescription(description);
    options.push(builder);
  });
  if (options.length === 0) return null;
  const minValues = Math.min(options.length, Math.max(0, Number(select.minValues) || 0));
  const rawMax = Math.max(1, Number(select.maxValues) || 1);
  const maxValues = Math.min(options.length, Math.max(minValues || 1, rawMax));
  const menu = new StringSelectMenuBuilder()
    .setCustomId(selectMenuCustomId(action.id))
    .setPlaceholder((select.placeholder || 'Choose an option').slice(0, 150))
    .setMinValues(minValues)
    .setMaxValues(maxValues)
    .addOptions(options);
  return new ActionRowBuilder().addComponents(menu);
}

export function buildPollOptions(action, ctx, channel) {
  const question = interpolate(action.question, ctx, channel).trim().slice(0, 300);
  const answers = (action.answers || [])
    .map((answer) => interpolate(answer, ctx, channel).trim().slice(0, 55))
    .filter(Boolean)
    .slice(0, 10)
    .map((text) => ({ text }));
  return {
    question: { text: question },
    answers,
    duration: action.durationHours,
    allowMultiselect: Boolean(action.allowMultiselect),
    layoutType: PollLayoutType.Default
  };
}

export function buildModal(action) {
  const fields = Array.isArray(action.fields) ? action.fields.slice(0, 5) : [];
  if (fields.length === 0) throw new Error('Modal needs at least one field.');
  const modal = new ModalBuilder()
    .setCustomId(modalCustomId(action))
    .setTitle(String(action.title || 'Form').slice(0, 45));
  const rows = fields.map((field) => {
    const input = new TextInputBuilder()
      .setCustomId(field.id)
      .setLabel(String(field.label || field.id).slice(0, 45))
      .setStyle(field.style === 'paragraph' ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setRequired(field.required !== false);
    if (field.placeholder) input.setPlaceholder(String(field.placeholder).slice(0, 100));
    if (Number(field.maxLength) > 0) input.setMaxLength(Math.min(4000, Number(field.maxLength)));
    return new ActionRowBuilder().addComponents(input);
  });
  modal.addComponents(rows);
  return modal;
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

export function commandDefaultPermissions(flow) {
  const flags = new Map([
    ['kick_member', PermissionFlagsBits.KickMembers],
    ['ban_member', PermissionFlagsBits.BanMembers],
    ['add_role', PermissionFlagsBits.ManageRoles],
    ['remove_role', PermissionFlagsBits.ManageRoles],
    ['temp_role', PermissionFlagsBits.ManageRoles],
    ['timeout_member', PermissionFlagsBits.ModerateMembers]
  ]);
  let mask = 0n;
  for (const action of flow?.actions || []) {
    if (!action) continue;
    const direct = flags.get(action.type);
    if (direct) mask |= direct;
    for (const button of action.buttons || []) {
      const nested = flags.get(button?.action);
      if (nested) mask |= nested;
    }
  }
  return mask === 0n ? null : mask;
}

export async function buildPayload(action, ctx, channel) {
  if (ctx.signal?.aborted) throw new Error('Flow execution was cancelled after its time limit.');
  const payload = {
    allowedMentions: {
      parse: [],
      users: ctx.user?.id ? [ctx.user.id] : [],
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

  const rows = [];
  const buttonRow = buildButtons(action, ctx, channel);
  if (buttonRow) rows.push(buttonRow);
  const selectRow = buildSelectMenu(action, ctx, channel);
  if (selectRow) rows.push(selectRow);
  if (rows.length) payload.components = rows;

  if (!payload.content && !payload.embeds?.length && !payload.files?.length && !payload.components?.length) {
    throw new Error('Message is empty. Add text, an embed, an attachment, or a button.');
  }
  return payload;
}

async function sendMessage(action, ctx) {
  if (ctx.signal?.aborted) throw new Error('Flow execution was cancelled after its time limit.');
  const target = await resolveTarget(action, ctx);
  const payload = await buildPayload(action, ctx, target.channel);
  if (ctx.signal?.aborted) throw new Error('Flow execution was cancelled after its time limit.');
  if (target.ephemeral) {
    if (!ctx.interaction) throw new Error('Ephemeral messages only work with a slash command trigger.');
    let sent;
    if (ctx.modalShown) {
      throw new Error('Cannot send an ephemeral message after a modal is opened.');
    } else if (ctx.interaction.deferred && !ctx.ephemeralResponseSent) {
      await ctx.interaction.editReply(payload);
      sent = await ctx.interaction.fetchReply().catch(() => null);
      ctx.ephemeralResponseSent = true;
    } else if (ctx.interaction.replied) {
      sent = await ctx.interaction.followUp({ ...payload, flags: MessageFlags.Ephemeral });
      ctx.ephemeralResponseSent = true;
    } else {
      await ctx.interaction.reply({ ...payload, flags: MessageFlags.Ephemeral });
      sent = await ctx.interaction.fetchReply().catch(() => null);
      ctx.ephemeralResponseSent = true;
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

async function sendPoll(action, ctx) {
  const target = await resolveTarget(action, ctx);
  const options = buildPollOptions(action, ctx, target.channel);
  if (options.answers.length < 2) throw new Error('Poll needs at least two answers.');
  const payload = { poll: options };
  const sent = target.dm ? await ctx.user.send(payload) : await target.channel.send(payload);
  ctx.lastBotMessage = sent || null;
  ctx.log('success', `Poll sent${target.dm ? ' in direct message' : ` to #${target.channel.name || 'channel'}`}.`);
}

export function buildGiveawayEmbed(record, { ended = false, winners = [] } = {}) {
  const embed = new EmbedBuilder()
    .setColor(0xff3b3f)
    .setTitle(`🎉 ${record.prize}`.slice(0, 256))
    .addFields(
      { name: 'Ends', value: `<t:${Math.floor(record.endsAt / 1000)}:R>`, inline: true },
      { name: 'Winners', value: String(record.winners), inline: true },
      { name: 'Entries', value: String(record.entries?.length || 0), inline: true }
    );
  if (record.description) embed.setDescription(record.description.slice(0, 1000));
  if (ended) {
    embed.setColor(0x2ecc71);
    embed.setTitle(`🎉 ${record.prize} — ended`.slice(0, 256));
    embed.setDescription(`${record.description ? `${record.description}\n\n` : ''}${winners.length ? `Winners: ${winners.map((id) => `<@${id}>`).join(', ')}` : 'No valid entries.'}`.slice(0, 1000));
  }
  return embed;
}

async function startGiveaway(action, ctx) {
  const target = await resolveTarget(action, ctx);
  if (target.dm || target.ephemeral) throw new Error('Giveaways need a server channel.');
  const channel = target.channel;
  const prize = interpolate(action.prize, ctx, channel).trim().slice(0, 200) || 'Giveaway';
  const description = interpolate(action.description, ctx, channel).trim().slice(0, 1000);
  const endsAt = Date.now() + action.durationMinutes * 60000;
  const record = {
    messageId: '',
    channelId: channel.id,
    guildId: ctx.guild?.id || '',
    prize,
    description,
    winners: action.winners,
    endsAt,
    entries: [],
    ended: false
  };
  const sent = await channel.send({
    embeds: [buildGiveawayEmbed(record)],
    allowedMentions: { parse: [], users: [], roles: [], repliedUser: false }
  });
  record.messageId = sent.id;
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setStyle(ButtonStyle.Success).setLabel('Enter giveaway').setEmoji('🎉').setCustomId(giveawayCustomId(sent.id))
  );
  await sent.edit({ components: [row] });
  const store = createDataStore(ctx);
  store.setStorage(`giveaway:${sent.id}`, record);
  store.addTask('end_giveaway', {
    messageId: sent.id,
    guildId: record.guildId,
    channelId: channel.id
  }, endsAt);
  ctx.lastBotMessage = sent;
  ctx.log('success', `Giveaway started in #${channel.name || channel.id}.`);
}

export function buildSuggestionEmbed(record) {
  return new EmbedBuilder()
    .setColor(0xff3b3f)
    .setTitle('Suggestion')
    .setDescription(String(record.text || '').slice(0, 1000))
    .addFields(
      { name: 'Upvotes', value: String(record.up?.length || 0), inline: true },
      { name: 'Downvotes', value: String(record.down?.length || 0), inline: true }
    )
    .setFooter({ text: `Suggested by ${record.authorName || 'member'}` });
}

export function buildSuggestionRow(record) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Success)
      .setLabel(`👍 ${record.up?.length || 0}`)
      .setCustomId(suggestionCustomId(record.messageId, 'up')),
    new ButtonBuilder()
      .setStyle(ButtonStyle.Danger)
      .setLabel(`👎 ${record.down?.length || 0}`)
      .setCustomId(suggestionCustomId(record.messageId, 'down'))
  );
}

async function sendSuggestion(action, ctx) {
  const target = await resolveTarget(action, ctx);
  if (target.dm || target.ephemeral) throw new Error('Suggestions need a server channel.');
  const channel = target.channel;
  const text = interpolate(action.text, ctx, channel).trim().slice(0, 1000);
  const record = {
    messageId: '',
    channelId: channel.id,
    guildId: ctx.guild?.id || '',
    text,
    authorId: ctx.user?.id || '',
    authorName: ctx.member?.displayName || ctx.user?.username || 'member',
    up: [],
    down: []
  };
  const sent = await channel.send({
    embeds: [buildSuggestionEmbed(record)],
    allowedMentions: { parse: [], users: [], roles: [], repliedUser: false }
  });
  record.messageId = sent.id;
  await sent.edit({ components: [buildSuggestionRow(record)] });
  const store = createDataStore(ctx);
  store.setStorage(`suggestion:${sent.id}`, record);
  ctx.lastBotMessage = sent;
  ctx.log('success', `Suggestion posted in #${channel.name || channel.id}.`);
}

async function addReaction(action, ctx) {
  const target = ctx.triggerMessage || ctx.lastBotMessage;
  if (!target) throw new Error('No message to react to. Put Add reaction after Send message, or use a keyword trigger.');
  await target.react(action.emoji);
  ctx.log('success', `Reacted with ${action.emoji}.`);
}

const MEMBER_ACTIONS = new Set(['add_role', 'remove_role', 'kick_member', 'ban_member']);

function memberLabel(member) {
  return member.user?.username || member.displayName || member.id;
}

function memberHasRole(member, roleId) {
  const cache = member.roles?.cache;
  if (cache && typeof cache.has === 'function') return cache.has(roleId);
  if (typeof member.roles?.has === 'function') return member.roles.has(roleId);
  return false;
}

function parseTargetUserId(value) {
  const trimmed = String(value || '').trim();
  const mention = trimmed.match(/^<@!?(\d{17,20})>$/);
  if (mention) return mention[1];
  return SNOWFLAKE.test(trimmed) ? trimmed : '';
}

async function resolveActorMember(ctx, guild) {
  if (ctx.member && (!ctx.user?.id || ctx.member.id === ctx.user.id)) return ctx.member;
  const userId = ctx.user?.id;
  if (!userId) throw new Error('Could not find the user who triggered this action.');
  let actor = guild.members?.cache?.get?.(userId) || null;
  if (!actor) actor = await guild.members.fetch(userId).catch(() => null);
  if (!actor) throw new Error('Could not verify the server member for this action.');
  return actor;
}

async function assertRequiredRole(options, ctx, guild) {
  const roleId = String(options?.requiredRoleId || '').trim();
  if (!roleId) {
    throw new Error('This member action needs a required role. Set a role gate before running it.');
  }
  const actor = await resolveActorMember(ctx, guild);
  if (!memberHasRole(actor, roleId)) {
    throw new Error(`Only members with the <@&${roleId}> role can perform this action.`);
  }
}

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

async function resolveTargetMember(options, ctx, guild) {
  const configured = String(options?.targetUserId || '').trim();
  if (!configured) return resolveMember(ctx);
  const raw = interpolate(configured, ctx).trim();
  if (!raw) {
    throw new Error('Target user variable resolved to an empty value. Check the variable before running this action.');
  }
  const userId = parseTargetUserId(raw);
  if (!userId) {
    throw new Error('Target user must be a Discord user ID or mention, or a variable that resolves to one.');
  }
  if (ctx.member?.id === userId) return ctx.member;
  let member = guild.members?.cache?.get?.(userId) || null;
  if (!member) member = await guild.members.fetch(userId).catch(() => null);
  if (!member) throw new Error(`Could not find user ${userId} in this server.`);
  return member;
}

export async function runMemberAction(kind, options, ctx) {
  if (!MEMBER_ACTIONS.has(kind)) throw new Error(`Unsupported member action: ${kind}`);
  if (!ctx.guild) throw new Error('This action only works inside a server.');
  await assertRequiredRole(options, ctx, ctx.guild);
  const member = await resolveTargetMember(options, ctx, ctx.guild);
  const targetName = memberLabel(member);
  if (kind === 'add_role' || kind === 'remove_role') {
    const roleId = String(options?.roleId || '');
    const role = ctx.guild.roles.cache.get(roleId) || await ctx.guild.roles.fetch(roleId).catch(() => null);
    if (!role) throw new Error(`Role ${roleId} is not available in this server.`);
    if (kind === 'add_role') {
      await member.roles.add(role);
      ctx.log('success', `Role ${role.name} added to ${targetName}.`);
    } else {
      await member.roles.remove(role);
      ctx.log('success', `Role ${role.name} removed from ${targetName}.`);
    }
    return member;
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
    ctx.log('success', `Kicked ${targetName}${reason ? `: ${reason}` : '.'}`);
    return member;
  }
  const requestedSeconds = Number(options?.deleteMessageSeconds);
  const deleteMessageSeconds = Number.isInteger(requestedSeconds)
    ? Math.min(604800, Math.max(0, requestedSeconds))
    : 0;
  const banOptions = { deleteMessageSeconds };
  if (reason) banOptions.reason = reason;
  await member.ban(banOptions);
  ctx.log('success', `Banned ${targetName}${reason ? `: ${reason}` : '.'}`);
  return member;
}

async function setVariableAction(action, ctx) {
  const store = createDataStore(ctx);
  const { scope, scopeId } = variableScope(action.scope, ctx);
  if (action.operation === 'delete') {
    store.deleteVariable(scope, scopeId, action.key);
    ctx.log('success', `Variable ${action.key} deleted.`);
    return;
  }
  if (action.operation === 'add') {
    const current = Number(store.getVariable(scope, scopeId, action.key)) || 0;
    const delta = Number(interpolate(action.value, ctx)) || 0;
    const next = current + delta;
    store.setVariable(scope, scopeId, action.key, next);
    ctx.log('success', `Variable ${action.key} is now ${next}.`);
    return;
  }
  const value = interpolate(action.value, ctx);
  store.setVariable(scope, scopeId, action.key, value.slice(0, 2000));
  ctx.log('success', `Variable ${action.key} saved.`);
}

async function addXp(action, ctx) {
  const store = createDataStore(ctx);
  const { scope, scopeId } = variableScope('user', ctx);
  const current = Number(store.getVariable(scope, scopeId, '__xp')) || 0;
  const next = Math.max(0, current + action.amount);
  store.setVariable(scope, scopeId, '__xp', next);
  ctx.log('success', `Added ${action.amount} XP to ${ctx.user.username}. Level ${levelFromXp(next)}.`);
}

async function addBalance(action, ctx) {
  const store = createDataStore(ctx);
  const { scope, scopeId } = variableScope('user', ctx);
  const current = Number(store.getVariable(scope, scopeId, '__balance')) || 0;
  const next = Math.max(0, current + action.amount);
  store.setVariable(scope, scopeId, '__balance', next);
  ctx.log('success', `Balance for ${ctx.user.username} is now ${next}.`);
}

async function tempRole(action, ctx) {
  if (!ctx.guild) throw new Error('This action only works inside a server.');
  await assertRequiredRole(action, ctx, ctx.guild);
  const member = await resolveTargetMember(action, ctx, ctx.guild);
  if (memberHasRole(member, action.roleId)) {
    ctx.log('success', `Temporary role skipped: ${memberLabel(member)} already has the permanent role.`);
    return;
  }
  const target = await runMemberAction('add_role', {
    roleId: action.roleId,
    targetUserId: action.targetUserId,
    requiredRoleId: action.requiredRoleId
  }, ctx);
  const store = createDataStore(ctx);
  const dueAt = Date.now() + action.durationMinutes * 60000;
  store.addTask('remove_role', {
    guildId: ctx.guild.id,
    userId: target.id,
    roleId: action.roleId
  }, dueAt);
  ctx.log('success', `Temporary role scheduled to be removed in ${action.durationMinutes} min.`);
}

async function timeoutMember(action, ctx) {
  if (!ctx.guild) throw new Error('This action only works inside a server.');
  await assertRequiredRole(action, ctx, ctx.guild);
  const member = await resolveTargetMember(action, ctx, ctx.guild);
  if (ctx.client?.user?.id && member.id === ctx.client.user.id) throw new Error('The bot cannot target itself.');
  if (ctx.guild.ownerId && member.id === ctx.guild.ownerId) throw new Error('The server owner cannot be timed out.');
  const durationMs = Math.min(28 * 24 * 60, action.durationMinutes) * 60000;
  const reason = interpolate(action.reason || '', ctx).trim().slice(0, 512);
  await member.timeout(durationMs, reason || undefined);
  ctx.log('success', `Timed out ${memberLabel(member)} for ${action.durationMinutes} min. Discord removes the timeout automatically.`);
}

async function tempChannel(action, ctx) {
  if (!ctx.guild) throw new Error('This action only works inside a server.');
  const name = interpolate(action.name, ctx, ctx.channel).trim().slice(0, 90) || 'temporary-channel';
  const options = {
    name,
    type: action.kind === 'voice' ? ChannelType.GuildVoice : ChannelType.GuildText
  };
  if (action.private) {
    options.permissionOverwrites = [];
    const everyoneId = ctx.guild.roles?.everyone?.id || ctx.guild.id;
    if (everyoneId) options.permissionOverwrites.push({ id: everyoneId, deny: [PermissionFlagsBits.ViewChannel] });
    const botId = ctx.client?.user?.id;
    if (botId) options.permissionOverwrites.push({ id: botId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] });
    if (ctx.user?.id) options.permissionOverwrites.push({ id: ctx.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] });
  }
  const created = await ctx.guild.channels.create(options);
  const store = createDataStore(ctx);
  store.addTask('delete_channel', {
    guildId: ctx.guild.id,
    channelId: created.id
  }, Date.now() + action.durationMinutes * 60000);
  ctx.tempChannel = created;
  ctx.log('success', `Temporary channel ${created.name || created.id} created for ${action.durationMinutes} min.`);
}

async function showModal(action, ctx) {
  if (!ctx.interaction) throw new Error('Modals only work from a slash command or component interaction.');
  if (ctx.interaction.replied || ctx.interaction.deferred) {
    throw new Error('Cannot show a modal after the interaction was already acknowledged.');
  }
  await ctx.interaction.showModal(buildModal(action));
  ctx.modalShown = true;
  ctx.log('success', 'Modal opened.');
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
    } else if (action.type === 'set_variable') {
      await setVariableAction(action, ctx);
    } else if (action.type === 'add_xp') {
      await addXp(action, ctx);
    } else if (action.type === 'add_balance') {
      await addBalance(action, ctx);
    } else if (action.type === 'temp_role') {
      await tempRole(action, ctx);
    } else if (action.type === 'timeout_member') {
      await timeoutMember(action, ctx);
    } else if (action.type === 'temp_channel') {
      await tempChannel(action, ctx);
    } else if (action.type === 'send_poll') {
      await sendPoll(action, ctx);
    } else if (action.type === 'start_giveaway') {
      await startGiveaway(action, ctx);
    } else if (action.type === 'send_suggestion') {
      await sendSuggestion(action, ctx);
    } else if (action.type === 'show_modal') {
      await showModal(action, ctx);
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
