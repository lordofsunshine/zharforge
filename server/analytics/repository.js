import db from '../db.js';

const HOUR_MS = 3600 * 1000;
const RETENTION_HOURS = 48;
const MAX_LABEL_LENGTH = 64;
const MAX_LABELS = 100;
const OTHER_LABEL = 'Other commands';

let lastPrunedHour = 0;

const statements = {
  pruneHours: db.prepare('DELETE FROM bot_metric_hours WHERE hour < ?'),
  getMetrics: db.prepare('SELECT * FROM bot_metrics WHERE bot_id = ?'),
  upsertMetrics: db.prepare(`
    INSERT INTO bot_metrics (bot_id, uptime_seconds, ping_samples, ping_sum, commands_total, commands_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(bot_id) DO UPDATE SET
      uptime_seconds = uptime_seconds + excluded.uptime_seconds,
      ping_samples = ping_samples + excluded.ping_samples,
      ping_sum = ping_sum + excluded.ping_sum,
      commands_total = commands_total + excluded.commands_total,
      commands_json = excluded.commands_json,
      updated_at = excluded.updated_at
  `),
  upsertHour: db.prepare(`
    INSERT INTO bot_metric_hours (bot_id, hour, uptime_seconds, ping_samples, ping_sum, commands)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(bot_id, hour) DO UPDATE SET
      uptime_seconds = uptime_seconds + excluded.uptime_seconds,
      ping_samples = ping_samples + excluded.ping_samples,
      ping_sum = ping_sum + excluded.ping_sum,
      commands = commands + excluded.commands
  `),
  getHours: db.prepare(`
    SELECT hour, uptime_seconds, ping_samples, ping_sum, commands
    FROM bot_metric_hours
    WHERE bot_id = ? AND hour >= ?
    ORDER BY hour ASC
  `),
  listGuilds: db.prepare(`
    SELECT guild_id, name, icon, member_count, joined_at
    FROM bot_guilds
    WHERE bot_id = ?
    ORDER BY joined_at DESC, name COLLATE NOCASE ASC
  `),
  clearGuilds: db.prepare('DELETE FROM bot_guilds WHERE bot_id = ?'),
  insertGuild: db.prepare(`
    INSERT INTO bot_guilds (bot_id, guild_id, name, icon, member_count, joined_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(bot_id, guild_id) DO UPDATE SET
      name = excluded.name,
      icon = excluded.icon,
      member_count = excluded.member_count,
      joined_at = excluded.joined_at,
      updated_at = excluded.updated_at
  `)
};

export function currentHourBucket(nowMs) {
  return Math.floor(nowMs / HOUR_MS);
}

function runTransaction(operation) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = operation();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function pruneOldHours(currentHour) {
  if (currentHour === lastPrunedHour) return;
  lastPrunedHour = currentHour;
  statements.pruneHours.run(currentHour - RETENTION_HOURS);
}

function cleanCommands(commands) {
  const result = {};
  if (!commands || typeof commands !== 'object' || Array.isArray(commands)) return result;
  let other = 0;
  let labelCount = 0;
  for (const [rawLabel, rawCount] of Object.entries(commands)) {
    const label = String(rawLabel).trim().slice(0, MAX_LABEL_LENGTH);
    const count = Number.parseInt(rawCount, 10);
    if (!label || !Number.isSafeInteger(count) || count <= 0) continue;
    if (Object.hasOwn(result, label)) {
      result[label] += count;
      continue;
    }
    if (labelCount < MAX_LABELS - 1) {
      result[label] = count;
      labelCount += 1;
    } else {
      other += count;
    }
  }
  if (other > 0) result[OTHER_LABEL] = (result[OTHER_LABEL] || 0) + other;
  return result;
}

function parseCommands(value) {
  try {
    const parsed = JSON.parse(value || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function applyMetrics(botId, payload) {
  const now = Date.now();
  const hour = currentHourBucket(now);
  pruneOldHours(hour);

  const uptimeDelta = Math.max(0, Math.floor(Number(payload?.uptimeDelta) || 0));
  const pingRaw = payload?.ping;
  const ping = Number.isFinite(pingRaw) && pingRaw >= 0 ? Math.min(60000, Math.round(pingRaw)) : null;
  const commandEntries = Object.entries(cleanCommands(payload?.commands));
  const commandsDelta = commandEntries.reduce((sum, [, count]) => sum + count, 0);
  if (uptimeDelta === 0 && ping === null && commandsDelta === 0) return;

  const existing = statements.getMetrics.get(botId);
  const merged = parseCommands(existing?.commands_json);
  let keyCount = Object.keys(merged).length;
  for (const [label, count] of commandEntries) {
    if (Object.hasOwn(merged, label)) {
      merged[label] += count;
    } else if (keyCount < MAX_LABELS - 1) {
      merged[label] = count;
      keyCount += 1;
    } else {
      merged[OTHER_LABEL] = (merged[OTHER_LABEL] || 0) + count;
    }
  }

  const pingSamples = ping === null ? 0 : 1;
  const pingSum = ping === null ? 0 : ping;
  statements.upsertMetrics.run(
    botId,
    uptimeDelta,
    pingSamples,
    pingSum,
    commandsDelta,
    JSON.stringify(merged),
    now
  );
  statements.upsertHour.run(botId, hour, uptimeDelta, pingSamples, pingSum, commandsDelta);
}

const pendingMetrics = [];
let metricsFlushTimer = null;
const METRICS_BATCH_SIZE = 250;

function scheduleMetricsFlush(delay = 250) {
  if (metricsFlushTimer) return;
  metricsFlushTimer = setTimeout(() => {
    metricsFlushTimer = null;
    try {
      flushMetricsQueue();
    } catch (error) {
      console.error(`Could not flush analytics metrics: ${error?.message || 'unknown error'}`);
      scheduleMetricsFlush(5000);
    }
  }, delay);
  metricsFlushTimer.unref?.();
}

export function recordMetrics(botId, payload) {
  pendingMetrics.push({ botId, payload });
  if (pendingMetrics.length >= METRICS_BATCH_SIZE) {
    flushMetricsQueue();
  } else {
    scheduleMetricsFlush();
  }
}

export function flushMetricsQueue() {
  if (metricsFlushTimer) clearTimeout(metricsFlushTimer);
  metricsFlushTimer = null;
  if (pendingMetrics.length === 0) return;

  const batch = pendingMetrics.splice(0, METRICS_BATCH_SIZE);
  try {
    runTransaction(() => {
      for (const entry of batch) applyMetrics(entry.botId, entry.payload);
    });
  } catch (error) {
    pendingMetrics.unshift(...batch);
    throw error;
  }
  if (pendingMetrics.length > 0) scheduleMetricsFlush(0);
}

function formatHourLabel(ms) {
  const date = new Date(ms);
  const month = date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  const day = date.getUTCDate();
  const hours = String(date.getUTCHours()).padStart(2, '0');
  return `${month} ${day}, ${hours}:00 UTC`;
}

export function recordGuilds(botId, guilds) {
  if (!Array.isArray(guilds)) return;
  const now = Date.now();
  const rows = [];
  const seen = new Set();
  for (const raw of guilds.slice(0, 500)) {
    if (!raw || typeof raw !== 'object') continue;
    const id = String(raw.id || '');
    if (!/^\d{17,20}$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    const name = String(raw.name || 'Server').trim().slice(0, 100) || 'Server';
    const icon = raw.icon ? String(raw.icon).slice(0, 128) : null;
    const memberCount = Number.isFinite(Number(raw.memberCount)) ? Math.max(0, Math.floor(Number(raw.memberCount))) : 0;
    const joinedRaw = Date.parse(raw.joinedAt || '');
    const joinedAt = Number.isFinite(joinedRaw) ? joinedRaw : now;
    rows.push([id, name, icon, memberCount, joinedAt]);
  }
  runTransaction(() => {
    statements.clearGuilds.run(botId);
    for (const [id, name, icon, memberCount, joinedAt] of rows) {
      statements.insertGuild.run(botId, id, name, icon, memberCount, joinedAt, now);
    }
  });
}

export function getBotAnalytics(botId, runtime) {
  flushMetricsQueue();
  const now = Date.now();
  const currentHour = currentHourBucket(now);
  pruneOldHours(currentHour);

  const totalRow = statements.getMetrics.get(botId);
  const uptimeSeconds = totalRow?.uptime_seconds || 0;
  const pingSamples = totalRow?.ping_samples || 0;
  const pingSum = totalRow?.ping_sum || 0;
  const commandsTotal = totalRow?.commands_total || 0;
  const commandMap = parseCommands(totalRow?.commands_json);
  const isRunning = runtime?.status === 'running';
  const sinceLastReport = isRunning && runtime?.lastReportAt
    ? Math.max(0, Math.floor((now - runtime.lastReportAt) / 1000))
    : 0;

  const commands = Object.entries(commandMap)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const startHour = currentHour - RETENTION_HOURS + 1;
  const rows = statements.getHours.all(botId, startHour);
  const byHour = new Map(rows.map((row) => [row.hour, row]));
  const hourly = [];
  for (let hour = startHour; hour <= currentHour; hour += 1) {
    const row = byHour.get(hour);
    const ms = hour * HOUR_MS;
    const samples = row?.ping_samples || 0;
    hourly.push({
      hour: ms,
      label: formatHourLabel(ms),
      uptimeSeconds: row?.uptime_seconds || 0,
      commands: row?.commands || 0,
      averagePing: samples > 0 ? Math.round(row.ping_sum / samples) : null
    });
  }

  const guildRows = statements.listGuilds.all(botId);
  const recentServers = guildRows.slice(0, 5).map((row) => ({
    id: row.guild_id,
    name: row.name,
    icon: row.icon,
    iconUrl: row.icon ? `https://cdn.discordapp.com/icons/${row.guild_id}/${row.icon}.png?size=128` : null,
    memberCount: row.member_count || 0,
    joinedAt: row.joined_at ? new Date(row.joined_at).toISOString() : null
  }));

  return {
    uptimeSeconds,
    liveUptimeSeconds: uptimeSeconds + sinceLastReport,
    averagePing: pingSamples > 0 ? Math.round(pingSum / pingSamples) : null,
    currentPing: Number.isFinite(runtime?.ping) ? runtime.ping : null,
    commandsTotal,
    commands,
    hourly,
    servers: {
      total: guildRows.length,
      totalMembers: guildRows.reduce((sum, row) => sum + (row.member_count || 0), 0),
      recent: recentServers
    },
    retentionHours: RETENTION_HOURS,
    updatedAt: totalRow?.updated_at ? new Date(totalRow.updated_at).toISOString() : null
  };
}
