import crypto from 'node:crypto';
import db from '../db.js';

const statements = {
  getValue: db.prepare('SELECT value_json FROM bot_storage WHERE bot_id = ? AND scope = ? AND scope_id = ? AND var_key = ?'),
  upsertValue: db.prepare(`
    INSERT INTO bot_storage (bot_id, scope, scope_id, var_key, value_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(bot_id, scope, scope_id, var_key) DO UPDATE SET
      value_json = excluded.value_json,
      updated_at = excluded.updated_at
  `),
  deleteValue: db.prepare('DELETE FROM bot_storage WHERE bot_id = ? AND scope = ? AND scope_id = ? AND var_key = ?'),
  insertTask: db.prepare('INSERT INTO bot_tasks (id, bot_id, kind, payload_json, due_at, created_at) VALUES (?, ?, ?, ?, ?, ?)'),
  listDueTasks: db.prepare('SELECT * FROM bot_tasks WHERE bot_id = ? AND due_at <= ? ORDER BY due_at ASC, created_at ASC LIMIT 50'),
  listTasks: db.prepare('SELECT * FROM bot_tasks WHERE bot_id = ? ORDER BY due_at ASC'),
  removeTask: db.prepare('DELETE FROM bot_tasks WHERE id = ? AND bot_id = ?'),
  listStorage: db.prepare("SELECT var_key, value_json FROM bot_storage WHERE bot_id = ? AND scope = 'internal' AND scope_id = ? AND var_key LIKE ? ORDER BY updated_at ASC"),
  pruneStorage: db.prepare("DELETE FROM bot_storage WHERE bot_id = ? AND scope = 'internal' AND scope_id = ? AND updated_at < ? AND (var_key LIKE 'giveaway:%' OR var_key LIKE 'suggestion:%' OR var_key LIKE 'starboard:%')")
};

export function userScopeId(guildId, userId) {
  return `${guildId}:${userId}`;
}

export function serverScopeId(guildId) {
  return String(guildId);
}

function parseValue(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export function getVariable(botId, scope, scopeId, key) {
  const row = statements.getValue.get(botId, scope, String(scopeId), key);
  return row ? parseValue(row.value_json) : null;
}

export function setVariable(botId, scope, scopeId, key, value) {
  const now = Date.now();
  statements.upsertValue.run(botId, scope, String(scopeId), key, JSON.stringify(value ?? null), now);
  return value ?? null;
}

export function deleteVariable(botId, scope, scopeId, key) {
  statements.deleteValue.run(botId, scope, String(scopeId), key);
}

export function getStorage(botId, key, fallback = null) {
  const value = getVariable(botId, 'internal', botId, key);
  return value === null ? fallback : value;
}

export function setStorage(botId, key, value) {
  return setVariable(botId, 'internal', botId, key, value);
}

export function deleteStorage(botId, key) {
  deleteVariable(botId, 'internal', botId, key);
}

export function listStorage(botId, prefix = '') {
  return statements.listStorage.all(botId, botId, `${prefix}%`).map((row) => ({
    key: row.var_key,
    value: parseValue(row.value_json)
  }));
}

export function pruneStaleStorage(botId, cutoff) {
  statements.pruneStorage.run(botId, botId, cutoff);
}

export function addTask(botId, kind, payload, dueAt) {
  const id = crypto.randomUUID();
  const now = Date.now();
  statements.insertTask.run(id, botId, kind, JSON.stringify(payload ?? {}), dueAt, now);
  return { id, botId, kind, payload, dueAt };
}

export function listDueTasks(botId, now = Date.now()) {
  return statements.listDueTasks.all(botId, now).map((row) => ({
    id: row.id,
    botId: row.bot_id,
    kind: row.kind,
    payload: parseValue(row.payload_json) || {},
    dueAt: row.due_at,
    createdAt: row.created_at
  }));
}

export function listTasks(botId) {
  return statements.listTasks.all(botId).map((row) => ({
    id: row.id,
    botId: row.bot_id,
    kind: row.kind,
    payload: parseValue(row.payload_json) || {},
    dueAt: row.due_at,
    createdAt: row.created_at
  }));
}

export function removeTask(botId, id) {
  statements.removeTask.run(id, botId);
}
