import { ActivityType, Client, Events, GatewayIntentBits, MessageFlags } from 'discord.js';
import { createCooldowns, executeActions, fallbackChannel, flowLabel, interpolate, matchesKeyword, parseButtonCustomId, runMemberAction } from './engine.js';
import { createLimiter } from './limiter.js';

let client = null;
let config = null;
let activeFlows = [];
let shuttingDown = false;
let needsKeywordIntent = false;
let needsWelcomeIntent = false;
const cooldowns = createCooldowns();
const METRICS_INTERVAL_MS = 20000;

let metricTimer = null;
let resourceTimer = null;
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
  if (flow.trigger.type === 'command') return `/${flow.trigger.command.name}`.slice(0, 64);
  if (flow.trigger.type === 'keyword') return `Keyword: ${flow.trigger.keyword.text}`.slice(0, 64);
  return 'Welcome message';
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
    if (needsKeywordIntent) required.push('Message Content Intent (for keyword triggers)');
    if (needsWelcomeIntent) required.push('Server Members Intent (for welcome triggers)');
    return `This bot needs privileged gateway intents that are disabled. Enable ${required.join(' and ')} in Discord Developer Portal, open your application, go to Bot, then Privileged Gateway Intents. Start the bot again after saving.`;
  }
  if (code === 'ShardReadyTimeout' || /timed out/i.test(message)) {
    return 'Discord did not respond in time. Check the connection and try again.';
  }
  return `Could not connect to Discord: ${message || 'Unknown error'}`;
}

async function syncCommands() {
  const application = client.application || await client.fetchApplication();
  const commands = activeFlows
    .filter((flow) => flow.trigger.type === 'command')
    .map((flow) => ({
      name: flow.trigger.command.name,
      description: flow.trigger.command.description
    }));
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

async function handleInteraction(interaction) {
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
  try {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  } catch (error) {
    log('warn', `Could not acknowledge /${interaction.commandName}: ${error?.message || 'unknown error'}`);
    return;
  }
  cooldowns.start(flow, interaction.user.id);

  recordTrigger(flow);
  log('info', `${flowLabel(flow)} triggered by ${interaction.user.username} (/${interaction.commandName}).`);
  let guild = interaction.guild;
  if (!guild && interaction.guildId) {
    guild = await client.guilds.fetch(interaction.guildId).catch(() => null);
  }
  const ctx = {
    client,
    guild,
    channel: interaction.channel,
    user: interaction.user,
    member: asMember(interaction.member) || (guild ? guild.members.cache.get(interaction.user.id) || null : null),
    triggerMessage: null,
    lastBotMessage: null,
    interaction,
    ephemeralResponseSent: false,
    uploads: config.uploads || {},
    log
  };
  try {
    await runWithLimit((signal) => { ctx.signal = signal; return executeActions(flow, ctx); });
  } catch (error) {
    log('error', `Flow "${flow.name}" failed: ${error?.message || 'Unknown error'}`);
  }
  if (!ctx.ephemeralResponseSent) await interaction.deleteReply().catch(() => {});
}

async function handleButton(interaction) {
  const parsed = parseButtonCustomId(interaction.customId);
  if (!parsed) return;
  let flow = null;
  let button = null;
  for (const item of activeFlows) {
    const action = (item.actions || []).find((entry) => entry && entry.id === parsed.actionId);
    if (!action) continue;
    const buttons = Array.isArray(action.buttons) ? action.buttons : [];
    const candidate = buttons.find((item) => item?.id === parsed.buttonId);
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
  let guild = interaction.guild;
  if (!guild && interaction.guildId) {
    guild = await client.guilds.fetch(interaction.guildId).catch(() => null);
  }
  const ctx = {
    client,
    guild,
    channel: interaction.channel,
    user: interaction.user,
    member: asMember(interaction.member) || (guild ? guild.members.cache.get(interaction.user.id) || null : null),
    uploads: config.uploads || {},
    log
  };
  const allowedMentions = { parse: [], users: [], roles: [], repliedUser: false };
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
        deleteMessageSeconds: button.deleteMessageSeconds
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
    const ctx = {
      client,
      guild: message.guild,
      channel: message.channel,
      user: message.author,
      member: asMember(message.member) || null,
      triggerMessage: message,
      lastBotMessage: null,
      uploads: config.uploads || {},
      log
    };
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
    const ctx = {
      client,
      guild: member.guild,
      channel,
      user: member.user,
      member,
      triggerMessage: null,
      lastBotMessage: null,
      uploads: config.uploads || {},
      log
    };
    try {
      await runWithLimit((signal) => { ctx.signal = signal; return executeActions(flow, ctx); });
    } catch (error) {
      log('error', `Flow "${flow.name}" failed: ${error?.message || 'Unknown error'}`);
    }
  }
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
      syncCommands().catch((error) => {
        log('warn', `Could not register slash commands: ${error?.message || 'unknown error'}`);
      });
    } catch (error) {
      fatal(`Bot started, but setup failed: ${error?.message || 'Unknown error'}`);
    }
  });

  client.on(Events.InteractionCreate, (interaction) => {
    const task = interaction.isButton() ? handleButton(interaction) : handleInteraction(interaction);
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
    handleMemberJoin(member).catch((error) => {
      log('error', `Welcome handler failed: ${error?.message || 'Unknown error'}`);
    });
  });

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
  flowLimiter = createLimiter({
    concurrency: config.runtimeLimits?.maxConcurrentFlows || 10,
    maxQueue: config.runtimeLimits?.maxQueuedFlows || 100,
    queueTimeoutMs: config.runtimeLimits?.flowQueueTimeoutMs || 30000
  });
  activeFlows = config.flows.filter((flow) => flow.enabled !== false);
  needsKeywordIntent = activeFlows.some((flow) => flow.trigger.type === 'keyword');
  needsWelcomeIntent = activeFlows.some((flow) => flow.trigger.type === 'welcome');

  const intents = [GatewayIntentBits.Guilds];
  if (needsKeywordIntent) {
    intents.push(GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent);
  }
  if (needsWelcomeIntent) {
    intents.push(GatewayIntentBits.GuildMembers);
  }

  log('info', 'Connecting to Discord...');
  client = new Client({ intents });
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
