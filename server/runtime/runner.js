import { ActionRowBuilder, ActivityType, ButtonBuilder, ButtonStyle, ChannelType, Client, EmbedBuilder, Events, GatewayIntentBits, MessageFlags, Partials } from 'discord.js';
import {
  buildGiveawayEmbed,
  buildSuggestionEmbed,
  buildSuggestionRow,
  commandDefaultPermissions,
  createCooldowns,
  executeActions,
  fallbackChannel,
  flowLabel,
  giveawayCustomId,
  interpolate,
  matchesKeyword,
  matchesTriggerEmoji,
  parseButtonCustomId,
  parseGiveawayCustomId,
  parseSuggestionCustomId,
  runMemberAction
} from './engine.js';
import { deleteStorage, getStorage, listDueTasks, listStorage, pruneStaleStorage, removeTask, setStorage } from './data.js';
import { createTaskRunner } from './tasks.js';
import { createStarboard } from './starboard.js';
import { createLimiter } from './limiter.js';

let client = null;
let config = null;
let botId = '';
let activeFlows = [];
let shuttingDown = false;
let needsMessageContentIntent = false;
let needsMemberIntent = false;
const cooldowns = createCooldowns();
const METRICS_INTERVAL_MS = 20000;
const MANAGED_BUTTON_PREFIXES = ['zf:', 'zfg:', 'zfs:'];

let metricTimer = null;
let resourceTimer = null;
let guildReportTimer = null;
let lastResourceAt = 0;
let lastResourceUsage = process.cpuUsage();
let lastTickAt = 0;
let uptimeMs = 0;
let pendingCommands = {};
let flowLimiter = null;

async function runWithLimit(task) {
  const release = await flowLimiter.acquire();
  const controller = new AbortController();
  let released = false;
  const releaseOnce = () => {
    if (released) return;
    released = true;
    release();
  };
  const execution = Promise.resolve().then(() => task(controller.signal));
  execution.then(releaseOnce, releaseOnce);

  const timeoutMs = config.runtimeLimits?.flowTimeoutMs || 30000;
  let timer;
  try {
    await Promise.race([
      execution,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Flow execution exceeded ${timeoutMs} ms.`)), timeoutMs);
      })
    ]);
  } catch (error) {
    if (error?.message?.startsWith('Flow execution exceeded')) controller.abort();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function triggerLabel(flow) {
  const trigger = flow.trigger;
  if (trigger.type === 'command') return `/${trigger.command.name}`.slice(0, 64);
  if (trigger.type === 'keyword') return `Keyword: ${trigger.keyword.text}`.slice(0, 64);
  if (trigger.type === 'welcome') return 'Welcome message';
  if (trigger.type === 'leave') return 'Member leaves';
  if (trigger.type === 'reaction') return `Reaction ${trigger.reaction?.emoji || 'any'}`.slice(0, 64);
  if (trigger.type === 'button') return `Button ${trigger.button?.customId || 'any'}`.slice(0, 64);
  if (trigger.type === 'select') return `Select ${trigger.select?.customId || 'any'}`.slice(0, 64);
  if (trigger.type === 'modal') return `Modal ${trigger.modal?.customId || 'any'}`.slice(0, 64);
  if (trigger.type === 'role') return `Role ${trigger.role?.action || 'change'}`.slice(0, 64);
  if (trigger.type === 'thread') return 'Thread created';
  if (trigger.type === 'voice') return `Voice ${trigger.voice?.action || 'join'}`.slice(0, 64);
  return 'Trigger';
}

function recordTrigger(flow) {
  const label = triggerLabel(flow);
  pendingCommands[label] = (pendingCommands[label] || 0) + 1;
}

function flushMetrics() {
  const ready = Boolean(client?.isReady());
  const now = Date.now();
  let uptimeDelta = 0;
  if (ready && lastTickAt > 0) {
    uptimeMs += now - lastTickAt;
    uptimeDelta = Math.floor(uptimeMs / 1000);
    uptimeMs -= uptimeDelta * 1000;
  }
  lastTickAt = ready ? now : 0;
  const commands = pendingCommands;
  pendingCommands = {};
  const hasCommands = Object.keys(commands).length > 0;
  const ping = ready && Number.isFinite(client.ws.ping) && client.ws.ping >= 0 ? Math.round(client.ws.ping) : null;
  if (uptimeDelta > 0 || hasCommands || ping !== null) {
    send({ type: 'metrics', uptimeDelta, ping, commands });
  }
  return hasCommands || uptimeDelta > 0 || ping !== null;
}

function startMetrics() {
  if (metricTimer) clearInterval(metricTimer);
  if (resourceTimer) clearInterval(resourceTimer);
  lastTickAt = Date.now();
  uptimeMs = 0;
  metricTimer = setInterval(() => {
    try {
      flushMetrics();
    } catch {
      void 0;
    }
  }, METRICS_INTERVAL_MS);
  lastResourceAt = performance.now();
  lastResourceUsage = process.cpuUsage();
  resourceTimer = setInterval(() => {
    const now = performance.now();
    const elapsed = Math.max(1, now - lastResourceAt);
    const usage = process.cpuUsage(lastResourceUsage);
    const cpuPercent = Math.min(100, ((usage.user + usage.system) / (elapsed * 1000)) * 100);
    send({ type: 'resources', cpuPercent, memoryRss: process.memoryUsage().rss });
    lastResourceAt = now;
    lastResourceUsage = process.cpuUsage();
  }, 5000);
}

function send(message) {
  if (process.connected) {
    try {
      process.send(message);
    } catch {
      void 0;
    }
  }
}

function log(level, message) {
  send({ type: 'log', level, message: String(message).slice(0, 2000) });
}

function fatal(message) {
  flushMetrics();
  send({ type: 'fatal', message: String(message).slice(0, 1000) });
  setTimeout(() => process.exit(1), 200);
}

function asMember(member) {
  return member && typeof member.roles?.add === 'function' && typeof member.roles?.remove === 'function' ? member : null;
}

function explainLoginError(error) {
  const code = error?.code;
  const message = error?.message || '';
  if (code === 'TokenInvalid' || /invalid token/i.test(message)) {
    return 'Invalid bot token. Update the token in Bot settings and start the bot again.';
  }
  if (code === 'DisallowedIntents' || /disallowed intents/i.test(message)) {
    const required = [];
    if (needsMessageContentIntent) required.push('Message Content Intent (for keyword triggers and starboard)');
    if (needsMemberIntent) required.push('Server Members Intent (for welcome, leave, and role triggers)');
    return `This bot needs privileged gateway intents that are disabled. Enable ${required.join(' and ')} in Discord Developer Portal, open your application, go to Bot, then Privileged Gateway Intents. Start the bot again after saving.`;
  }
  if (code === 'ShardReadyTimeout' || /timed out/i.test(message)) {
    return 'Discord did not respond in time. Check the connection and try again.';
  }
  return `Could not connect to Discord: ${message || 'Unknown error'}`;
}

function gatherGuilds() {
  if (!client) return [];
  return client.guilds.cache.map((guild) => ({
    id: guild.id,
    name: guild.name,
    icon: guild.icon || null,
    memberCount: Number(guild.memberCount ?? guild.members?.cache?.size ?? 0),
    joinedAt: guild.joinedTimestamp ? new Date(guild.joinedTimestamp).toISOString() : null
  }));
}

function scheduleGuildReport() {
  if (shuttingDown) return;
  if (guildReportTimer) clearTimeout(guildReportTimer);
  guildReportTimer = setTimeout(() => {
    guildReportTimer = null;
    if (!client || shuttingDown) return;
    try {
      send({ type: 'guilds', guilds: gatherGuilds() });
    } catch (error) {
      log('warn', `Could not report servers: ${error?.message || 'unknown error'}`);
    }
  }, 800);
}

function baseContext({ guild = null, channel = null, user = null, member = null, triggerMessage = null, interaction = null, extra = {} }) {
  return {
    client,
    botId,
    guild,
    channel,
    user,
    member,
    triggerMessage,
    lastBotMessage: null,
    interaction,
    ephemeralResponseSent: false,
    modalShown: false,
    uploads: config.uploads || {},
    log,
    ...extra
  };
}

async function syncCommands() {
  const application = client.application || await client.fetchApplication();
  const commands = activeFlows
    .filter((flow) => flow.trigger.type === 'command')
    .map((flow) => {
      const command = {
        name: flow.trigger.command.name,
        description: flow.trigger.command.description
      };
      const permissions = commandDefaultPermissions(flow);
      if (permissions) command.defaultMemberPermissions = permissions;
      return command;
    });
  const testGuildId = config.settings.testGuildId;
  const previousGuildId = config.previousTestGuildId || '';

  if (testGuildId) {
    try {
      const guild = await client.guilds.fetch(testGuildId);
      await guild.commands.set(commands);
      if (previousGuildId && previousGuildId !== testGuildId) {
        const previousGuild = await client.guilds.fetch(previousGuildId).catch(() => null);
        await previousGuild?.commands.set([]).catch(() => {});
      }
      await application.commands.set([]);
      send({ type: 'test-guild-synced', guildId: testGuildId });
      log('success', `Slash commands synced to server "${guild.name}".`);
      return;
    } catch (error) {
      log('warn', `Could not sync commands to test server ${testGuildId}: ${error?.message || 'unknown error'}. Falling back to global sync.`);
    }
  }

  await application.commands.set(commands);
  if (previousGuildId) {
    const previousGuild = await client.guilds.fetch(previousGuildId).catch(() => null);
    await previousGuild?.commands.set([]).catch((error) => {
      log('warn', `Could not remove old test-server commands: ${error?.message || 'unknown error'}.`);
    });
  }
  send({ type: 'test-guild-synced', guildId: '' });
  if (commands.length === 0) {
    log('info', 'No slash commands to register.');
  } else if (testGuildId) {
    log('warn', 'Slash commands registered globally. Discord may take a few minutes to show them.');
  } else {
    log('info', 'Slash commands registered globally. Discord can take a few minutes to show them. Add a Test Server ID in Bot settings for instant sync.');
  }
}

async function resolveInteractionGuild(interaction) {
  let guild = interaction.guild;
  if (!guild && interaction.guildId) {
    guild = await client.guilds.fetch(interaction.guildId).catch(() => null);
  }
  return guild;
}

async function handleCommand(interaction) {
  if (!interaction.isChatInputCommand() || !interaction.inGuild()) return;
  const flow = activeFlows.find((item) => (
    item.trigger.type === 'command' && item.trigger.command.name === interaction.commandName
  ));
  if (!flow) return;

  const remaining = cooldowns.remaining(flow, interaction.user.id);
  if (remaining > 0) {
    await interaction.reply({
      content: `Slow down. Try again in ${remaining}s.`,
      flags: MessageFlags.Ephemeral
    }).catch(() => {});
    return;
  }
  const modalFirst = flow.actions?.[0]?.type === 'show_modal';
  if (!modalFirst) {
    try {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    } catch (error) {
      log('warn', `Could not acknowledge /${interaction.commandName}: ${error?.message || 'unknown error'}`);
      return;
    }
  }
  cooldowns.start(flow, interaction.user.id);

  recordTrigger(flow);
  log('info', `${flowLabel(flow)} triggered by ${interaction.user.username} (/${interaction.commandName}).`);
  const guild = await resolveInteractionGuild(interaction);
  const ctx = baseContext({
    guild,
    channel: interaction.channel,
    user: interaction.user,
    member: asMember(interaction.member) || (guild ? guild.members.cache.get(interaction.user.id) || null : null),
    interaction
  });
  try {
    await runWithLimit((signal) => { ctx.signal = signal; return executeActions(flow, ctx); });
  } catch (error) {
    log('error', `Flow "${flow.name}" failed: ${error?.message || 'Unknown error'}`);
  }
  if (modalFirst) {
    if (!ctx.modalShown && !ctx.ephemeralResponseSent && !interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: 'Could not open this form.', flags: MessageFlags.Ephemeral }).catch(() => {});
    }
    return;
  }
  if (!ctx.ephemeralResponseSent) await interaction.deleteReply().catch(() => {});
}

async function runInteractionFlows(flows, interaction, label, extra = {}) {
  if (!flows.length) return false;
  const guild = await resolveInteractionGuild(interaction);
  const ctx = baseContext({
    guild,
    channel: interaction.channel,
    user: interaction.user,
    member: asMember(interaction.member) || (guild ? guild.members.cache.get(interaction.user.id) || null : null),
    triggerMessage: interaction.message || null,
    interaction,
    extra
  });
  const modalFirst = flows[0].actions?.[0]?.type === 'show_modal';
  if (!modalFirst && !interaction.replied && !interaction.deferred) {
    try {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    } catch (error) {
      log('warn', `Could not acknowledge ${label}: ${error?.message || 'unknown error'}`);
      return true;
    }
  }
  let executed = false;
  for (const flow of flows) {
    const remaining = cooldowns.remaining(flow, interaction.user.id);
    if (remaining > 0) continue;
    cooldowns.start(flow, interaction.user.id);
    recordTrigger(flow);
    log('info', `${flowLabel(flow)} triggered by ${interaction.user.username} (${label}).`);
    executed = true;
    try {
      await runWithLimit((signal) => { ctx.signal = signal; return executeActions(flow, ctx); });
    } catch (error) {
      log('error', `Flow "${flow.name}" failed: ${error?.message || 'Unknown error'}`);
    }
  }
  if (modalFirst) {
    if (!ctx.modalShown && !ctx.ephemeralResponseSent && !interaction.replied && !interaction.deferred && executed) {
      await interaction.reply({ content: 'Could not open this form.', flags: MessageFlags.Ephemeral }).catch(() => {});
    }
    return true;
  }
  if (interaction.deferred && !ctx.ephemeralResponseSent && !ctx.modalShown) {
    await interaction.deleteReply().catch(() => {});
  }
  return true;
}

async function handleGiveawayButton(interaction, messageId) {
  const key = `giveaway:${messageId}`;
  const record = getStorage(botId, key, null);
  if (!record || record.ended) {
    await interaction.reply({ content: 'This giveaway has ended.', flags: MessageFlags.Ephemeral }).catch(() => {});
    return;
  }
  const entries = new Set(Array.isArray(record.entries) ? record.entries : []);
  let entered;
  if (entries.has(interaction.user.id)) {
    entries.delete(interaction.user.id);
    entered = false;
  } else {
    entries.add(interaction.user.id);
    entered = true;
  }
  record.entries = [...entries];
  record.messageId = messageId;
  setStorage(botId, key, record);
  await interaction.reply({
    content: entered ? 'You are entered in the giveaway.' : 'You left the giveaway.',
    flags: MessageFlags.Ephemeral
  }).catch(() => {});
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setStyle(ButtonStyle.Success).setLabel('Enter giveaway').setEmoji('🎉').setCustomId(giveawayCustomId(messageId))
  );
  await interaction.message?.edit?.({ embeds: [buildGiveawayEmbed(record)], components: [row] }).catch(() => {});
}

async function handleSuggestionButton(interaction, messageId, vote) {
  const key = `suggestion:${messageId}`;
  const record = getStorage(botId, key, null);
  if (!record) {
    await interaction.reply({ content: 'This suggestion is no longer active.', flags: MessageFlags.Ephemeral }).catch(() => {});
    return;
  }
  const up = new Set(Array.isArray(record.up) ? record.up : []);
  const down = new Set(Array.isArray(record.down) ? record.down : []);
  if (vote === 'up') {
    if (up.has(interaction.user.id)) up.delete(interaction.user.id);
    else {
      up.add(interaction.user.id);
      down.delete(interaction.user.id);
    }
  } else if (down.has(interaction.user.id)) {
    down.delete(interaction.user.id);
  } else {
    down.add(interaction.user.id);
    up.delete(interaction.user.id);
  }
  record.up = [...up];
  record.down = [...down];
  record.messageId = messageId;
  setStorage(botId, key, record);
  await interaction.update({
    embeds: [buildSuggestionEmbed(record)],
    components: [buildSuggestionRow(record)]
  }).catch(() => {});
}

async function handleConfiguredButton(interaction, parsed) {
  let flow = null;
  let button = null;
  for (const item of activeFlows) {
    const action = (item.actions || []).find((entry) => entry && entry.id === parsed.actionId);
    if (!action) continue;
    const buttons = Array.isArray(action.buttons) ? action.buttons : [];
    const candidate = buttons.find((entry) => entry?.id === parsed.buttonId);
    if (candidate) {
      flow = item;
      button = candidate;
      break;
    }
  }
  if (!flow || !button || button.style === 'link') {
    await interaction.reply({
      content: 'This button is no longer active.',
      flags: MessageFlags.Ephemeral
    }).catch(() => {});
    return;
  }
  const guild = await resolveInteractionGuild(interaction);
  const ctx = baseContext({
    guild,
    channel: interaction.channel,
    user: interaction.user,
    member: asMember(interaction.member) || (guild ? guild.members.cache.get(interaction.user.id) || null : null),
    triggerMessage: interaction.message || null
  });
  const allowedMentions = {
    parse: [],
    users: interaction.user?.id ? [interaction.user.id] : [],
    roles: [],
    repliedUser: false
  };
  const clickAction = button.action || 'reply';
  if (clickAction !== 'reply') {
    const ephemeral = button.ephemeral !== false;
    let deferred = false;
    try {
      await interaction.deferReply(ephemeral ? { flags: MessageFlags.Ephemeral } : {});
      deferred = true;
      await runMemberAction(clickAction, {
        roleId: button.roleId,
        reason: button.reason,
        deleteMessageSeconds: button.deleteMessageSeconds,
        targetUserId: button.targetUserId,
        requiredRoleId: button.requiredRoleId
      }, ctx);
      const content = interpolate(button.response, ctx).trim().slice(0, 2000) || 'Done.';
      await interaction.editReply({ content, allowedMentions });
      log('info', `Button "${button.label}" ran ${clickAction.replace(/_/g, ' ')} for ${interaction.user.username} in ${flowLabel(flow)}.`);
    } catch (error) {
      log('error', `Button "${button.label}" (${clickAction.replace(/_/g, ' ')}) failed for ${interaction.user.username} in ${flowLabel(flow)}: ${error?.message || 'Unknown error'}`);
      const content = `Could not complete this action: ${error?.message || 'Unknown error'}`.slice(0, 2000);
      if (deferred) {
        await interaction.editReply({ content, allowedMentions }).catch(() => {});
      } else {
        await interaction.reply({ content, flags: MessageFlags.Ephemeral, allowedMentions }).catch(() => {});
      }
    }
    return;
  }

  const content = interpolate(button.response, ctx).trim().slice(0, 2000) || 'Done.';
  const payload = button.ephemeral === false
    ? { content, allowedMentions }
    : { content, flags: MessageFlags.Ephemeral, allowedMentions };
  const replied = await interaction.reply(payload).then(() => true).catch((error) => {
    log('warn', `Could not answer button "${button.label}" in ${flowLabel(flow)}: ${error?.message || 'unknown error'}`);
    return false;
  });
  if (replied) {
    log('info', `Button "${button.label}" clicked by ${interaction.user.username} in ${flowLabel(flow)}.`);
  }
}

async function handleButtonInteraction(interaction) {
  const customId = interaction.customId;
  const giveaway = parseGiveawayCustomId(customId);
  if (giveaway) {
    await handleGiveawayButton(interaction, giveaway.messageId);
    return;
  }
  const suggestion = parseSuggestionCustomId(customId);
  if (suggestion) {
    await handleSuggestionButton(interaction, suggestion.messageId, suggestion.vote);
    return;
  }
  const parsed = parseButtonCustomId(customId);
  if (parsed) {
    await handleConfiguredButton(interaction, parsed);
    return;
  }
  const managed = MANAGED_BUTTON_PREFIXES.some((prefix) => customId.startsWith(prefix));
  const triggerFlows = activeFlows.filter((flow) => {
    if (flow.trigger.type !== 'button') return false;
    const configuredId = flow.trigger.button?.customId;
    if (configuredId) return configuredId === customId;
    return !managed;
  });
  if (triggerFlows.length > 0) {
    await runInteractionFlows(triggerFlows, interaction, `button ${customId}`, {
      values: [customId],
      triggerCustomId: customId
    });
  }
}

async function handleSelectInteraction(interaction) {
  const triggerFlows = activeFlows.filter((flow) => (
    flow.trigger.type === 'select' && (
      !flow.trigger.select?.customId || flow.trigger.select.customId === interaction.customId
    )
  ));
  if (triggerFlows.length > 0) {
    await runInteractionFlows(triggerFlows, interaction, `select ${interaction.customId}`, {
      values: interaction.values || [],
      triggerCustomId: interaction.customId
    });
    return;
  }
  await interaction.reply({ content: 'Selection received.', flags: MessageFlags.Ephemeral }).catch(() => {});
}

async function handleModalInteraction(interaction) {
  const modalValues = {};
  try {
    for (const [fieldId, field] of interaction.fields.fields) {
      modalValues[fieldId] = field.value;
    }
  } catch {
    void 0;
  }
  const triggerFlows = activeFlows.filter((flow) => (
    flow.trigger.type === 'modal' && (
      !flow.trigger.modal?.customId || flow.trigger.modal.customId === interaction.customId
    )
  ));
  if (triggerFlows.length > 0) {
    await runInteractionFlows(triggerFlows, interaction, `modal ${interaction.customId}`, {
      modalValues,
      triggerCustomId: interaction.customId
    });
    return;
  }
  await interaction.reply({ content: 'Form submitted.', flags: MessageFlags.Ephemeral }).catch(() => {});
}

async function handleMessage(message) {
  if (!message.guild || message.author.id === client.user.id) return;
  const flows = activeFlows.filter((flow) => {
    if (flow.trigger.type !== 'keyword') return false;
    if (flow.trigger.keyword.ignoreBots && message.author.bot) return false;
    return matchesKeyword(message.content || '', flow.trigger.keyword);
  });
  if (flows.length === 0) return;

  for (const flow of flows) {
    const remaining = cooldowns.remaining(flow, message.author.id);
    if (remaining > 0) continue;
    cooldowns.start(flow, message.author.id);
    recordTrigger(flow);
    log('info', `${flowLabel(flow)} triggered by ${message.author.username} (keyword).`);
    const ctx = baseContext({
      guild: message.guild,
      channel: message.channel,
      user: message.author,
      member: asMember(message.member) || null,
      triggerMessage: message
    });
    try {
      await runWithLimit((signal) => { ctx.signal = signal; return executeActions(flow, ctx); });
    } catch (error) {
      log('error', `Flow "${flow.name}" failed: ${error?.message || 'Unknown error'}`);
    }
  }
}

async function handleMemberJoin(member) {
  const flows = activeFlows.filter((flow) => flow.trigger.type === 'welcome');
  if (flows.length === 0) return;
  for (const flow of flows) {
    const channel = fallbackChannel(member.guild);
    recordTrigger(flow);
    log('info', `${flowLabel(flow)} triggered by ${member.user.username} joining ${member.guild.name}.`);
    const ctx = baseContext({
      guild: member.guild,
      channel,
      user: member.user,
      member
    });
    try {
      await runWithLimit((signal) => { ctx.signal = signal; return executeActions(flow, ctx); });
    } catch (error) {
      log('error', `Flow "${flow.name}" failed: ${error?.message || 'Unknown error'}`);
    }
  }
}

async function handleMemberLeave(member) {
  const flows = activeFlows.filter((flow) => flow.trigger.type === 'leave');
  if (flows.length === 0) return;
  const guild = member.guild;
  const channel = fallbackChannel(guild);
  const user = member.user || { id: member.id, username: member.displayName || 'member' };
  for (const flow of flows) {
    recordTrigger(flow);
    log('info', `${flowLabel(flow)} triggered by ${user.username} leaving ${guild.name}.`);
    const ctx = baseContext({
      guild,
      channel,
      user,
      member: asMember(member)
    });
    try {
      await runWithLimit((signal) => { ctx.signal = signal; return executeActions(flow, ctx); });
    } catch (error) {
      log('error', `Flow "${flow.name}" failed: ${error?.message || 'Unknown error'}`);
    }
  }
}

async function handleRoleChange(oldMember, newMember) {
  const flows = activeFlows.filter((flow) => flow.trigger.type === 'role');
  if (flows.length === 0) return;
  if (!oldMember || !newMember || oldMember.partial || newMember.partial) return;
  const oldRoles = oldMember.roles?.cache;
  const newRoles = newMember.roles?.cache;
  if (!oldRoles || !newRoles) return;
  const added = [];
  const removed = [];
  for (const [roleId, role] of newRoles) {
    if (!oldRoles.has(roleId)) added.push(role);
  }
  for (const [roleId, role] of oldRoles) {
    if (!newRoles.has(roleId)) removed.push(role);
  }
  if (added.length === 0 && removed.length === 0) return;
  const guild = newMember.guild;
  const user = newMember.user || oldMember.user;
  if (!user) return;
  const channel = fallbackChannel(guild);
  for (const flow of flows) {
    const rule = flow.trigger.role || {};
    const action = rule.action || 'both';
    let matchedRole = null;
    const pick = (roles) => {
      for (const role of roles) {
        if (!rule.roleId || rule.roleId === role.id) {
          matchedRole = role;
          break;
        }
      }
    };
    if (action === 'add' || action === 'both') pick(added);
    if (!matchedRole && (action === 'remove' || action === 'both')) pick(removed);
    if (!matchedRole) continue;
    const remaining = cooldowns.remaining(flow, user.id);
    if (remaining > 0) continue;
    cooldowns.start(flow, user.id);
    recordTrigger(flow);
    log('info', `${flowLabel(flow)} triggered by role ${matchedRole.name} change for ${user.username}.`);
    const ctx = baseContext({
      guild,
      channel,
      user,
      member: asMember(newMember),
      extra: {
        role: matchedRole,
        roleId: matchedRole.id,
        roleName: matchedRole.name
      }
    });
    try {
      await runWithLimit((signal) => { ctx.signal = signal; return executeActions(flow, ctx); });
    } catch (error) {
      log('error', `Flow "${flow.name}" failed: ${error?.message || 'Unknown error'}`);
    }
  }
}

async function handleThreadCreate(thread) {
  const flows = activeFlows.filter((flow) => flow.trigger.type === 'thread');
  if (flows.length === 0) return;
  const guild = thread.guild;
  let member = null;
  if (thread.ownerId) {
    member = await guild.members.fetch(thread.ownerId).catch(() => null);
  }
  const user = member?.user || { id: thread.ownerId || '0', username: thread.name || 'member' };
  for (const flow of flows) {
    const remaining = cooldowns.remaining(flow, user.id);
    if (remaining > 0) continue;
    cooldowns.start(flow, user.id);
    recordTrigger(flow);
    log('info', `${flowLabel(flow)} triggered by new thread "${thread.name}".`);
    const ctx = baseContext({
      guild,
      channel: thread,
      user,
      member: asMember(member),
      extra: { thread }
    });
    try {
      await runWithLimit((signal) => { ctx.signal = signal; return executeActions(flow, ctx); });
    } catch (error) {
      log('error', `Flow "${flow.name}" failed: ${error?.message || 'Unknown error'}`);
    }
  }
}

async function handleVoiceState(oldState, newState) {
  const flows = activeFlows.filter((flow) => flow.trigger.type === 'voice');
  if (flows.length === 0) return;
  const oldId = oldState.channelId || null;
  const newId = newState.channelId || null;
  if (oldId === newId) return;
  let action = 'move';
  if (!oldId && newId) action = 'join';
  else if (oldId && !newId) action = 'leave';
  const guild = newState.guild || oldState.guild;
  let member = newState.member || oldState.member || null;
  if (!member && guild) {
    member = await guild.members.fetch(newState.id || oldState.id).catch(() => null);
  }
  const user = member?.user || { id: oldState.id || newState.id, username: 'member' };
  const channelId = action === 'leave' ? oldId : newId;
  const voiceChannel = action === 'leave' ? oldState.channel : newState.channel;
  const textChannel = fallbackChannel(guild);
  for (const flow of flows) {
    const rule = flow.trigger.voice || {};
    const configured = rule.action || 'join';
    const matchesAction = configured === action || (configured === 'both' && (action === 'join' || action === 'leave'));
    if (!matchesAction) continue;
    if (rule.channelId && rule.channelId !== channelId) continue;
    const remaining = cooldowns.remaining(flow, user.id);
    if (remaining > 0) continue;
    cooldowns.start(flow, user.id);
    recordTrigger(flow);
    log('info', `${flowLabel(flow)} triggered by voice ${action} for ${user.username}.`);
    const ctx = baseContext({
      guild,
      channel: textChannel,
      user,
      member: asMember(member),
      extra: {
        voiceChannel: voiceChannel || (channelId ? { id: channelId } : null),
        voiceAction: action
      }
    });
    try {
      await runWithLimit((signal) => { ctx.signal = signal; return executeActions(flow, ctx); });
    } catch (error) {
      log('error', `Flow "${flow.name}" failed: ${error?.message || 'Unknown error'}`);
    }
  }
}

async function handleReactionEvent(reaction, user, added) {
  try {
    if (reaction.partial) await reaction.fetch();
  } catch {
    return;
  }
  let message = reaction.message;
  try {
    if (message?.partial) message = await message.fetch();
  } catch {
    return;
  }
  if (!message?.guild) return;
  if (user?.partial) {
    user = await user.fetch().catch(() => user);
  }
  const guild = message.guild;
  try {
    await starboard.handleStarboard(reaction, user, added, message);
  } catch (error) {
    log('warn', `Starboard update failed: ${error?.message || 'unknown error'}`);
  }
  const flows = activeFlows.filter((flow) => {
    if (flow.trigger.type !== 'reaction') return false;
    const rule = flow.trigger.reaction || {};
    if (rule.ignoreBots !== false && user.bot) return false;
    if (rule.action && rule.action !== 'both' && rule.action !== (added ? 'add' : 'remove')) return false;
    if (!matchesTriggerEmoji(rule.emoji, reaction.emoji)) return false;
    return true;
  });
  if (flows.length === 0) return;
  let member = guild.members.cache.get(user.id) || null;
  if (!member) member = await guild.members.fetch(user.id).catch(() => null);
  for (const flow of flows) {
    const remaining = cooldowns.remaining(flow, user.id);
    if (remaining > 0) continue;
    cooldowns.start(flow, user.id);
    recordTrigger(flow);
    log('info', `${flowLabel(flow)} triggered by ${user.username} reacting ${added ? 'with' : 'removing'} ${reaction.emoji?.name || ''}.`);
    const ctx = baseContext({
      guild,
      channel: message.channel,
      user,
      member: asMember(member),
      triggerMessage: message,
      extra: {
        reaction,
        reactionAction: added ? 'add' : 'remove',
        values: [reaction.emoji?.name || reaction.emoji?.id || '']
      }
    });
    try {
      await runWithLimit((signal) => { ctx.signal = signal; return executeActions(flow, ctx); });
    } catch (error) {
      log('error', `Flow "${flow.name}" failed: ${error?.message || 'Unknown error'}`);
    }
  }
}

const starboard = createStarboard({
  getClient: () => client,
  getBotId: () => botId,
  getSettings: () => config.settings,
  getStorage,
  setStorage,
  deleteStorage
});

const taskRunner = createTaskRunner({
  getClient: () => client,
  getBotId: () => botId,
  isShuttingDown: () => shuttingDown,
  log,
  buildGiveawayEmbed,
  storage: { getStorage, setStorage, deleteStorage, listStorage, pruneStaleStorage },
  tasks: { listDueTasks, removeTask }
});

function startTasks() {
  taskRunner.start();
}

function attachEvents() {
  client.on(Events.ClientReady, async () => {
    try {
      const status = config.settings.status || 'online';
      const activityType = ActivityType[config.settings.activityType] ?? ActivityType.Playing;
      const activities = config.settings.activityText
        ? [{ name: config.settings.activityText, type: activityType }]
        : [];
      client.user.setPresence({ status, activities });
      log('success', `Logged in as ${client.user.username}.`);
      log('info', `Active flows: ${activeFlows.length}.`);
      send({ type: 'ready' });
      startMetrics();
      startTasks();
      scheduleGuildReport();
      syncCommands().catch((error) => {
        log('warn', `Could not register slash commands: ${error?.message || 'unknown error'}`);
      });
    } catch (error) {
      fatal(`Bot started, but setup failed: ${error?.message || 'Unknown error'}`);
    }
  });

  client.on(Events.InteractionCreate, (interaction) => {
    let task;
    if (interaction.isButton()) task = handleButtonInteraction(interaction);
    else if (interaction.isStringSelectMenu()) task = handleSelectInteraction(interaction);
    else if (interaction.isModalSubmit()) task = handleModalInteraction(interaction);
    else task = handleCommand(interaction);
    task.catch((error) => {
      log('error', `Interaction handler failed: ${error?.message || 'Unknown error'}`);
    });
  });

  client.on(Events.MessageCreate, (message) => {
    handleMessage(message).catch((error) => {
      log('error', `Message handler failed: ${error?.message || 'Unknown error'}`);
    });
  });

  client.on(Events.GuildMemberAdd, (member) => {
    scheduleGuildReport();
    handleMemberJoin(member).catch((error) => {
      log('error', `Welcome handler failed: ${error?.message || 'Unknown error'}`);
    });
  });

  client.on(Events.GuildMemberRemove, (member) => {
    scheduleGuildReport();
    handleMemberLeave(member).catch((error) => {
      log('error', `Leave handler failed: ${error?.message || 'Unknown error'}`);
    });
  });

  client.on(Events.GuildMemberUpdate, (oldMember, newMember) => {
    handleRoleChange(oldMember, newMember).catch((error) => {
      log('error', `Role handler failed: ${error?.message || 'Unknown error'}`);
    });
  });

  client.on(Events.MessageDelete, (message) => {
    taskRunner.handleMessageDelete(message).catch((error) => {
      log('warn', `Message cleanup failed: ${error?.message || 'unknown error'}`);
    });
  });

  client.on(Events.ThreadCreate, (thread) => {
    handleThreadCreate(thread).catch((error) => {
      log('error', `Thread handler failed: ${error?.message || 'Unknown error'}`);
    });
  });

  client.on(Events.VoiceStateUpdate, (oldState, newState) => {
    handleVoiceState(oldState, newState).catch((error) => {
      log('error', `Voice handler failed: ${error?.message || 'Unknown error'}`);
    });
  });

  client.on(Events.MessageReactionAdd, (reaction, user) => {
    handleReactionEvent(reaction, user, true).catch((error) => {
      log('error', `Reaction handler failed: ${error?.message || 'Unknown error'}`);
    });
  });

  client.on(Events.MessageReactionRemove, (reaction, user) => {
    handleReactionEvent(reaction, user, false).catch((error) => {
      log('error', `Reaction remove handler failed: ${error?.message || 'Unknown error'}`);
    });
  });

  client.on(Events.GuildCreate, () => scheduleGuildReport());
  client.on(Events.GuildDelete, () => scheduleGuildReport());
  client.on(Events.GuildUpdate, () => scheduleGuildReport());

  client.on(Events.Error, (error) => {
    log('error', `Discord client error: ${error?.message || 'Unknown error'}`);
  });

  client.on(Events.Invalidated, () => {
    const message = 'Discord invalidated this bot session. Reconnect the bot and check its token and application status.';
    log('error', message);
    send({ type: 'fatal', message });
    void shutdown(1);
  });
}

async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (metricTimer) clearInterval(metricTimer);
  if (resourceTimer) clearInterval(resourceTimer);
  taskRunner.stop();
  if (guildReportTimer) clearTimeout(guildReportTimer);
  try {
    flushMetrics();
  } catch {
    void 0;
  }
  try {
    if (client) {
      client.removeAllListeners();
      await client.destroy();
    }
  } catch {
    void 0;
  }
  setTimeout(() => process.exit(exitCode), 50);
}

async function boot(incoming) {
  config = incoming;
  botId = config.botId;
  flowLimiter = createLimiter({
    concurrency: config.runtimeLimits?.maxConcurrentFlows || 10,
    maxQueue: config.runtimeLimits?.maxQueuedFlows || 100,
    queueTimeoutMs: config.runtimeLimits?.flowQueueTimeoutMs || 30000
  });
  activeFlows = config.flows.filter((flow) => flow.enabled !== false);
  const needsKeywordIntent = activeFlows.some((flow) => flow.trigger.type === 'keyword');
  needsMessageContentIntent = needsKeywordIntent || Boolean(config.settings.starboardChannelId);
  needsMemberIntent = activeFlows.some((flow) => ['welcome', 'leave', 'role'].includes(flow.trigger.type));
  const needsMessageIntent = needsKeywordIntent
    || activeFlows.some((flow) => flow.trigger.type === 'reaction')
    || Boolean(config.settings.starboardChannelId);
  const needsReactionIntent = activeFlows.some((flow) => flow.trigger.type === 'reaction')
    || Boolean(config.settings.starboardChannelId);
  const needsVoiceIntent = activeFlows.some((flow) => flow.trigger.type === 'voice');

  const needsMessageContentIntent = needsKeywordIntent || Boolean(config.settings.starboardChannelId);
  const intents = [GatewayIntentBits.Guilds];
  if (needsMessageIntent) intents.push(GatewayIntentBits.GuildMessages);
  if (needsMessageContentIntent) intents.push(GatewayIntentBits.MessageContent);
  if (needsReactionIntent) intents.push(GatewayIntentBits.GuildMessageReactions);
  if (needsMemberIntent) intents.push(GatewayIntentBits.GuildMembers);
  if (needsVoiceIntent) intents.push(GatewayIntentBits.GuildVoiceStates);

  log('info', 'Connecting to Discord...');
  client = new Client({
    intents,
    partials: [Partials.User, Partials.Channel, Partials.GuildMember, Partials.Message, Partials.Reaction]
  });
  attachEvents();

  try {
    await client.login(config.token);
  } catch (error) {
    if (!shuttingDown) {
      fatal(explainLoginError(error));
    }
  }
}

process.on('message', (message) => {
  if (!message || typeof message !== 'object') return;
  if (message.type === 'init') {
    boot(message.config).catch((error) => fatal(`Startup failed: ${error?.message || 'Unknown error'}`));
  } else if (message.type === 'shutdown') {
    void shutdown(0);
  }
});

process.on('disconnect', () => {
  void shutdown(0);
});

process.on('SIGTERM', () => {
  void shutdown(0);
});

process.on('SIGINT', () => {
  void shutdown(0);
});

process.on('unhandledRejection', (error) => {
  log('error', `Unhandled runtime error: ${error?.message || String(error)}`);
});
