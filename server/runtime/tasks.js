export function createTaskRunner({
  getClient,
  getBotId,
  isShuttingDown,
  log,
  buildGiveawayEmbed,
  storage,
  tasks,
  intervalMs = 5000,
  cleanupIntervalMs = 60 * 60 * 1000,
  ttlMs = 30 * 24 * 60 * 60 * 1000
}) {
  const { getStorage, setStorage, deleteStorage, listStorage, pruneStaleStorage } = storage;
  const { listDueTasks, removeTask } = tasks;
  let timer = null;
  let running = false;
  let lastCleanup = 0;

  async function runTask(task) {
    const client = getClient();
    const botId = getBotId();
    const payload = task.payload || {};
    if (task.kind === 'remove_role') {
      const guild = client.guilds.cache.get(payload.guildId) || await client.guilds.fetch(payload.guildId).catch(() => null);
      if (!guild) return;
      const member = await guild.members.fetch(payload.userId).catch(() => guild.members.cache.get(payload.userId) || null);
      if (!member) return;
      const role = guild.roles.cache.get(payload.roleId) || await guild.roles.fetch(payload.roleId).catch(() => null);
      if (!role) return;
      await member.roles.remove(role);
      log('success', `Temporary role ${role.name} removed from ${member.user?.username || payload.userId}.`);
      return;
    }
    if (task.kind === 'delete_channel') {
      const guild = client.guilds.cache.get(payload.guildId) || await client.guilds.fetch(payload.guildId).catch(() => null);
      const channel = guild?.channels?.cache?.get(payload.channelId) || await client.channels.fetch(payload.channelId).catch(() => null);
      if (!channel) return;
      const name = channel.name || payload.channelId;
      await channel.delete();
      log('success', `Temporary channel ${name} deleted.`);
      return;
    }
    if (task.kind === 'end_giveaway') {
      const key = `giveaway:${payload.messageId}`;
      const record = getStorage(botId, key, null);
      if (!record || record.ended) return;
      const entries = [...new Set(Array.isArray(record.entries) ? record.entries : [])];
      for (let index = entries.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(Math.random() * (index + 1));
        [entries[index], entries[swap]] = [entries[swap], entries[index]];
      }
      const winners = entries.slice(0, Math.max(1, Number(record.winners) || 1));
      record.ended = true;
      record.winnerIds = winners;
      record.endedAt = Date.now();
      setStorage(botId, key, record);
      const channel = client.channels.cache.get(record.channelId) || await client.channels.fetch(record.channelId).catch(() => null);
      const message = await channel?.messages?.fetch(record.messageId).catch(() => null);
      if (message) {
        await message.edit({
          embeds: [buildGiveawayEmbed(record, { ended: true, winners })],
          components: []
        }).catch(() => {});
      }
      log('success', `Giveaway "${record.prize}" ended with ${winners.length} winner${winners.length === 1 ? '' : 's'}.`);
    }
  }

  async function handleMessageDelete(message) {
    const client = getClient();
    const botId = getBotId();
    if (!message?.id) return;
    deleteStorage(botId, `giveaway:${message.id}`);
    deleteStorage(botId, `suggestion:${message.id}`);
    const starboardKey = `starboard:${message.id}`;
    const record = getStorage(botId, starboardKey, null);
    if (record?.starboardMessageId) {
      const starboardChannel = client.channels.cache.get(record.starboardChannelId)
        || await client.channels.fetch(record.starboardChannelId).catch(() => null);
      const posted = await starboardChannel?.messages?.fetch(record.starboardMessageId).catch(() => null);
      await posted?.delete?.().catch(() => {});
    }
    if (record) deleteStorage(botId, starboardKey);
    for (const entry of listStorage(botId, 'starboard:')) {
      if (entry.value?.starboardMessageId !== message.id) continue;
      deleteStorage(botId, entry.key);
    }
  }

  function cleanupStaleStorage(now = Date.now()) {
    if (now - lastCleanup < cleanupIntervalMs) return;
    lastCleanup = now;
    try {
      pruneStaleStorage(getBotId(), now - ttlMs);
    } catch (error) {
      log('warn', `Could not clean old storage records: ${error?.message || 'unknown error'}`);
    }
  }

  async function processDueTasks() {
    const client = getClient();
    const botId = getBotId();
    if (running || !client || isShuttingDown()) return;
    running = true;
    try {
      cleanupStaleStorage();
      const due = listDueTasks(botId);
      for (const task of due) {
        try {
          await runTask(task);
        } catch (error) {
          log('warn', `Scheduled task ${task.kind} failed and will be retried: ${error?.message || 'unknown error'}`);
          continue;
        }
        try {
          removeTask(botId, task.id);
        } catch {
          void 0;
        }
      }
    } catch (error) {
      log('warn', `Could not load scheduled tasks: ${error?.message || 'unknown error'}`);
    } finally {
      running = false;
    }
  }

  return {
    start() {
      if (timer) clearInterval(timer);
      timer = setInterval(() => {
        processDueTasks().catch(() => {});
      }, intervalMs);
      processDueTasks().catch(() => {});
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
    handleMessageDelete,
    processDueTasks
  };
}
