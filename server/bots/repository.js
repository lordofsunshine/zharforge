import path from 'node:path';
import db from '../db.js';
import { config } from '../config.js';
import { ConflictError, ValidationError } from '../errors.js';
import { buildInviteUrl } from './schema.js';

const statements = {
  listBots: db.prepare('SELECT * FROM bots WHERE user_id = ? ORDER BY created_at DESC'),
  getBot: db.prepare('SELECT * FROM bots WHERE id = ?'),
  getOwnedBot: db.prepare('SELECT * FROM bots WHERE id = ? AND user_id = ?'),
  getBotByFingerprint: db.prepare('SELECT id, user_id, name FROM bots WHERE token_fingerprint = ?'),
  countBots: db.prepare('SELECT COUNT(*) AS count FROM bots WHERE user_id = ?'),
  listDesiredBots: db.prepare('SELECT id FROM bots WHERE desired_running = 1 ORDER BY created_at ASC'),
  insertBot: db.prepare(`
    INSERT INTO bots (
      id, user_id, name, token_enc, token_hint, token_fingerprint,
      application_id, bot_username, bot_avatar, settings_json, flows_json,
      desired_running, last_error, started_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, ?, ?)
  `),
  updateBot: db.prepare(`
    UPDATE bots SET
      name = ?, token_enc = ?, token_hint = ?, token_fingerprint = ?,
      application_id = ?, bot_username = ?, bot_avatar = ?,
      settings_json = ?, flows_json = ?, updated_at = ?, version = version + 1
    WHERE id = ? AND version = ?
  `),
  deleteBot: db.prepare('DELETE FROM bots WHERE id = ?'),
  setDesired: db.prepare('UPDATE bots SET desired_running = ? WHERE id = ?'),
  markStarted: db.prepare('UPDATE bots SET last_error = NULL, started_at = ? WHERE id = ?'),
  clearStarted: db.prepare('UPDATE bots SET started_at = NULL WHERE id = ?'),
  setError: db.prepare('UPDATE bots SET last_error = ? WHERE id = ?'),
  setLastTestGuild: db.prepare('UPDATE bots SET last_test_guild_id = ? WHERE id = ?'),
  listUploads: db.prepare('SELECT * FROM uploads WHERE bot_id = ? ORDER BY created_at ASC'),
  countUploads: db.prepare('SELECT COUNT(*) AS count FROM uploads WHERE bot_id = ?'),
  uploadBytes: db.prepare('SELECT COALESCE(SUM(size), 0) AS bytes FROM uploads WHERE bot_id = ?'),
  totalUploadBytes: db.prepare('SELECT COALESCE(SUM(size), 0) AS bytes FROM uploads'),
  getUpload: db.prepare('SELECT * FROM uploads WHERE id = ?'),
  deleteUpload: db.prepare('DELETE FROM uploads WHERE id = ? AND bot_id = ?'),
  insertUpload: db.prepare(`
    INSERT INTO uploads (id, bot_id, user_id, filename, mime, size, storage_name, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `),
  uploadsForCleanup: db.prepare('SELECT * FROM uploads WHERE bot_id = ?')
};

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

export function listBotRowsByUser(userId) {
  return statements.listBots.all(userId);
}

export function getBotRow(id) {
  return statements.getBot.get(id) || null;
}

export function getBotRowForUser(id, userId) {
  return statements.getOwnedBot.get(id, userId) || null;
}

export function getBotRowByFingerprint(fingerprint) {
  return statements.getBotByFingerprint.get(fingerprint) || null;
}

export function listDesiredRunningBotIds() {
  return statements.listDesiredBots.all().map((row) => row.id);
}

export function insertBotRow(data) {
  return runTransaction(() => {
    if (statements.countBots.get(data.userId).count >= data.maxBotsPerUser) {
      throw new ValidationError(`You reached the limit of ${data.maxBotsPerUser} bots. Delete a bot before creating another one.`);
    }
    statements.insertBot.run(
      data.id,
      data.userId,
      data.name,
      data.tokenEnc,
      data.tokenHint,
      data.tokenFingerprint,
      data.applicationId,
      data.botUsername,
      data.botAvatar,
      data.settingsJson,
      data.flowsJson,
      data.now,
      data.now
    );
    return statements.getBot.get(data.id);
  });
}

export function updateBotRow(id, data, expectedVersion) {
  const result = statements.updateBot.run(
    data.name,
    data.tokenEnc,
    data.tokenHint,
    data.tokenFingerprint,
    data.applicationId,
    data.botUsername,
    data.botAvatar,
    data.settingsJson,
    data.flowsJson,
    data.now,
    id,
    expectedVersion
  );
  if (result.changes !== 1) throw new ConflictError();
  return getBotRow(id);
}

export function deleteBotRow(id) {
  statements.deleteBot.run(id);
}

export function setDesiredRunning(id, value) {
  statements.setDesired.run(value ? 1 : 0, id);
}

export function markBotStarted(id, startedAt) {
  statements.markStarted.run(startedAt, id);
}

export function clearBotStartedAt(id) {
  statements.clearStarted.run(id);
}

export function setBotLastError(id, message) {
  statements.setError.run(message || null, id);
}

export function setLastTestGuildId(id, guildId) {
  statements.setLastTestGuild.run(guildId || '', id);
}

export function listUploadRowsByBot(botId) {
  return statements.listUploads.all(botId);
}


export function getUploadBytesByBot(botId) {
  return statements.uploadBytes.get(botId).bytes;
}

export function getUploadRow(id) {
  return statements.getUpload.get(id) || null;
}

export function insertUploadRow(data) {
  return runTransaction(() => {
    const count = statements.countUploads.get(data.botId).count;
    const bytes = statements.uploadBytes.get(data.botId).bytes;
    const totalBytes = statements.totalUploadBytes.get().bytes;
    if (count >= config.maxUploadsPerBot) {
      throw new ValidationError(`This bot reached the limit of ${config.maxUploadsPerBot} uploaded files.`);
    }
    if (bytes + data.size > config.maxUploadBytesPerBot) {
      throw new ValidationError('This bot reached its total upload storage limit. Delete unused files before uploading more.');
    }
    if (totalBytes + data.size > config.maxTotalUploadBytes) {
      throw new ValidationError('The host reached its total upload storage limit. Delete unused files or contact the host administrator.');
    }
    statements.insertUpload.run(
      data.id,
      data.botId,
      data.userId,
      data.filename,
      data.mime,
      data.size,
      data.storageName,
      data.createdAt
    );
    return statements.getUpload.get(data.id);
  });
}

export function removeUnusedUploadRows(botId, referencedIds) {
  const keep = referencedIds instanceof Set ? referencedIds : new Set();
  return runTransaction(() => {
    const unused = statements.uploadsForCleanup.all(botId).filter((upload) => !keep.has(upload.id));
    for (const upload of unused) statements.deleteUpload.run(upload.id, botId);
    return unused;
  });
}

export function uploadPublic(upload) {
  if (!upload) return null;
  return {
    id: upload.id,
    filename: upload.filename,
    mime: upload.mime,
    size: upload.size,
    url: `/api/uploads/${upload.id}`,
    createdAt: upload.created_at
  };
}

export function botRowToPublic(row, runtime) {
  return {
    id: row.id,
    name: row.name,
    applicationId: row.application_id,
    botUsername: row.bot_username,
    botAvatar: row.bot_avatar,
    tokenHint: row.token_hint,
    inviteUrl: buildInviteUrl(row.application_id),
    settings: JSON.parse(row.settings_json),
    flows: JSON.parse(row.flows_json),
    version: row.version || 0,
    runtime,
    lastError: row.last_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function buildRuntimeConfig(row) {
  const uploads = {};
  for (const upload of listUploadRowsByBot(row.id)) {
    uploads[upload.id] = {
      path: path.join(config.uploadsDir, upload.bot_id, upload.storage_name),
      name: upload.filename,
      mime: upload.mime
    };
  }
  return {
    botId: row.id,
    settings: JSON.parse(row.settings_json),
    flows: JSON.parse(row.flows_json),
    uploads,
    previousTestGuildId: row.last_test_guild_id || ''
  };
}
