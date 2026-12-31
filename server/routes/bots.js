import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { requireAuth } from '../auth.js';
import { ConflictError, NotFoundError, TokenError, ValidationError, isSqliteConstraintError } from '../errors.js';
import {
  DEFAULT_SETTINGS,
  createStarterFlows,
  newId,
  sanitizeFlows,
  sanitizeName,
  sanitizeSettings
} from '../bots/schema.js';
import {
  botRowToPublic,
  getBotRow,
  getBotRowByFingerprint,
  getBotRowForUser,
  getUploadRow,
  getUploadBytesByBot,
  deleteBotRow,
  insertBotRow,
  insertUploadRow,
  listBotRowsByUser,
  listUploadRowsByBot,
  removeUnusedUploadRows,
  updateBotRow,
  uploadPublic
} from '../bots/repository.js';
import { runtimeManager } from '../runtime/manager.js';
import { getBotAnalytics } from '../analytics/repository.js';
import { decryptToken, encryptToken, tokenFingerprint, tokenHint } from '../security.js';
import { verifyBotToken } from '../discord/verifyToken.js';

const MAX_TOKEN_LENGTH = 300;
const SNOWFLAKE = /^\d{17,20}$/;
const INLINE_MIME = /^image\/(png|jpeg|gif|webp)$/i;
const API_BASE = 'https://discord.com/api/v10';
const DISCORD_TIMEOUT_MS = 12000;
const policy = {
  restrictedMode: config.restrictedMode,
  restrictedRunMinutes: Math.floor(config.restrictedRunMs / 60000)
};

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function decodeHeader(value) {
  if (typeof value !== 'string' || !value) return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function cleanToken(value) {
  return typeof value === 'string' ? value.trim().replace(/^Bot\s+/i, '') : '';
}

function uploadPath(upload) {
  return path.join(config.uploadsDir, upload.bot_id, upload.storage_name);
}

function publicBot(row, includeLogs = true) {
  return {
    ...botRowToPublic(row, runtimeManager.snapshot(row.id, { includeLogs })),
    uploads: listUploadRowsByBot(row.id).map(uploadPublic)
  };
}

function parseStoredJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function collectAttachmentIds(flows) {
  const ids = new Set();
  for (const flow of flows) {
    for (const action of flow.actions || []) {
      for (const id of action.attachments || []) ids.add(id);
    }
  }
  return ids;
}

function sniffMime(buffer) {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return 'image/jpeg';
  if (buffer.length >= 6 && ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6))) return 'image/gif';
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buffer.length >= 5 && buffer.toString('ascii', 0, 5) === '%PDF-') return 'application/pdf';
  if (buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp') return 'video/mp4';
  if (buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'OggS') return 'audio/ogg';
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WAVE') return 'audio/wav';
  if (buffer.length >= 3 && buffer.toString('ascii', 0, 3) === 'ID3') return 'audio/mpeg';
  return 'application/octet-stream';
}

async function resolveToken(rawToken, currentBotId = null) {
  if (!rawToken) throw new ValidationError('Bot token is required.');
  if (rawToken.length > MAX_TOKEN_LENGTH) throw new TokenError('That does not look like a Discord bot token.');
  const fingerprint = tokenFingerprint(rawToken);
  const duplicate = getBotRowByFingerprint(fingerprint);
  if (duplicate && duplicate.id !== currentBotId) {
    throw new ValidationError('This token is already connected to an existing bot. Each token can power only one bot at a time.');
  }
  const info = await verifyBotToken(rawToken);
  return {
    tokenEnc: encryptToken(rawToken),
    hint: tokenHint(rawToken),
    fingerprint,
    applicationId: info.applicationId,
    botUsername: info.username,
    botAvatar: info.avatar
  };
}

async function discordRequest(token, endpoint, options = {}) {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bot ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    },
    signal: AbortSignal.timeout(DISCORD_TIMEOUT_MS)
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.message || `Discord returned HTTP ${response.status}.`;
    throw new ValidationError(message);
  }
  return data;
}

function getBotToken(row) {
  try {
    return decryptToken(row.token_enc);
  } catch {
    throw new TokenError('Stored bot token could not be decrypted. Update the bot token in settings.');
  }
}

async function ownedBot(request) {
  const row = getBotRowForUser(request.params.id, request.user.id);
  if (!row) throw new NotFoundError('Bot not found.');
  request.botRow = row;
}

export async function botRoutes(app) {
  app.addHook('onRequest', requireAuth);

  app.get('/api/bots', async (request) => ({
    bots: listBotRowsByUser(request.user.id).map((row) => publicBot(row, false)),
    limits: config.limits,
    policy
  }));

  app.get('/api/bots/status', async (request) => ({
    bots: listBotRowsByUser(request.user.id).map((row) => ({
      id: row.id,
      runtime: runtimeManager.snapshot(row.id, { includeLogs: false }),
      lastError: row.last_error
    }))
  }));

  app.post('/api/bots', {
    config: { rateLimit: { max: 20, timeWindow: '10 minutes' } }
  }, async (request, reply) => {
    if (listBotRowsByUser(request.user.id).length >= config.limits.maxBotsPerUser) {
      throw new ValidationError(`You reached the limit of ${config.limits.maxBotsPerUser} bots. Delete a bot before creating another one.`);
    }
    const body = asObject(request.body);
    const name = sanitizeName(body.name);
    const token = await resolveToken(cleanToken(body.token));
    const now = new Date().toISOString();
    let row;
    try {
      row = insertBotRow({
        id: newId(),
        userId: request.user.id,
        maxBotsPerUser: config.limits.maxBotsPerUser,
        name,
        tokenEnc: token.tokenEnc,
        tokenHint: token.hint,
        tokenFingerprint: token.fingerprint,
        applicationId: token.applicationId,
        botUsername: token.botUsername,
        botAvatar: token.botAvatar,
        settingsJson: JSON.stringify(DEFAULT_SETTINGS),
        flowsJson: JSON.stringify(createStarterFlows()),
        now
      });
    } catch (error) {
      if (isSqliteConstraintError(error)) {
        throw new ConflictError('This bot token is already connected or the bot limit was reached.');
      }
      throw error;
    }
    return reply.code(201).send({ bot: publicBot(row), policy });
  });

  app.get('/api/bots/:id', { onRequest: ownedBot }, async (request) => ({
    bot: publicBot(request.botRow),
    limits: config.limits,
    policy
  }));

  app.get('/api/bots/:id/runtime', { onRequest: ownedBot }, async (request) => ({
    runtime: runtimeManager.snapshot(request.botRow.id, { includeLogs: false })
  }));

  app.get('/api/bots/:id/logs', { onRequest: ownedBot }, async (request) => ({
    logs: runtimeManager.logsSince(request.botRow.id, request.query?.since, request.query?.limit)
  }));

  app.put('/api/bots/:id', { onRequest: ownedBot }, async (request) => {
    const botId = request.botRow.id;
    return runtimeManager.withBotLock(botId, async ({ stopPreservingDesired, resumeDesired }) => {
      const row = getBotRowForUser(botId, request.user.id);
      if (!row) throw new NotFoundError('Bot not found.');

      const body = asObject(request.body);
      const submittedVersion = Number(body.version);
      if (!Number.isSafeInteger(submittedVersion) || submittedVersion !== Number(row.version || 0)) {
        throw new ConflictError('This bot changed in another tab. Reload the builder before saving again.');
      }

      const name = body.name === undefined ? row.name : sanitizeName(body.name);
      const settings = sanitizeSettings(
        body.settings === undefined ? parseStoredJson(row.settings_json, {}) : body.settings
      );
      const uploads = listUploadRowsByBot(row.id);
      const flows = sanitizeFlows(
        body.flows === undefined ? parseStoredJson(row.flows_json, []) : body.flows,
        new Set(uploads.map((upload) => upload.id))
      );

      let token = {
        tokenEnc: row.token_enc,
        hint: row.token_hint,
        fingerprint: row.token_fingerprint,
        applicationId: row.application_id,
        botUsername: row.bot_username,
        botAvatar: row.bot_avatar
      };
      const newToken = cleanToken(body.token);
      if (newToken) token = await resolveToken(newToken, row.id);

      const wasDesiredRunning = row.desired_running === 1;
      if (wasDesiredRunning) await stopPreservingDesired();

      let saved;
      try {
        saved = updateBotRow(row.id, {
          name,
          tokenEnc: token.tokenEnc,
          tokenHint: token.hint,
          tokenFingerprint: token.fingerprint,
          applicationId: token.applicationId,
          botUsername: token.botUsername,
          botAvatar: token.botAvatar,
          settingsJson: JSON.stringify(settings),
          flowsJson: JSON.stringify(flows),
          now: new Date().toISOString()
        }, row.version || 0);
      } catch (error) {
        if (wasDesiredRunning) await resumeDesired().catch(() => {});
        if (isSqliteConstraintError(error)) {
          throw new ConflictError('This token is already connected to another bot.');
        }
        throw error;
      }

      try {
        const unusedUploads = removeUnusedUploadRows(row.id, collectAttachmentIds(flows));
        await Promise.all(unusedUploads.map((upload) => fs.rm(uploadPath(upload), { force: true }).catch(() => {})));
      } finally {
        if (wasDesiredRunning) await resumeDesired().catch(() => {});
      }

      return { bot: publicBot(getBotRow(saved.id)), policy };
    });
  });

  app.get('/api/bots/:id/analytics', { onRequest: ownedBot }, async (request) => ({
    analytics: getBotAnalytics(request.botRow.id, runtimeManager.snapshot(request.botRow.id, { includeLogs: false }))
  }));

  app.get('/api/bots/:id/discord-options', { onRequest: ownedBot }, async (request) => {
    const storedGuildId = parseStoredJson(request.botRow?.settings_json, {}).testGuildId || '';
    const queryGuildId = typeof request.query?.guildId === 'string' ? request.query.guildId.trim() : '';
    const guildId = queryGuildId || storedGuildId;
    if (guildId && !SNOWFLAKE.test(guildId)) {
      throw new ValidationError('Enter a valid numeric Discord server ID.');
    }
    if (!guildId) return { channels: [], roles: [], guildId: '' };
    const token = getBotToken(request.botRow);
    const [channels, roles] = await Promise.all([
      discordRequest(token, `/guilds/${guildId}/channels`),
      discordRequest(token, `/guilds/${guildId}/roles`)
    ]);
    return {
      guildId,
      channels: (channels || []).filter((channel) => [0, 2, 5].includes(channel.type)).map((channel) => ({ id: channel.id, name: channel.name, type: channel.type })),
      roles: (roles || []).filter((role) => !role.managed && role.id !== guildId).map((role) => ({ id: role.id, name: role.name }))
    };
  });

  app.post('/api/bots/:id/test', { onRequest: ownedBot }, async (request) => {
    const channelId = String(asObject(request.body).channelId || '').trim();
    if (!SNOWFLAKE.test(channelId)) throw new ValidationError('Enter a valid Discord channel ID.');
    const token = getBotToken(request.botRow);
    await discordRequest(token, `/channels/${channelId}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        content: 'Zharforge test message. Your bot token and channel permissions are working.',
        allowed_mentions: { parse: [] }
      })
    });
    return { ok: true };
  });

  app.post('/api/bots/:id/start', { onRequest: ownedBot }, async (request) => {
    const botId = request.botRow.id;
    await runtimeManager.start(botId);
    const row = getBotRowForUser(botId, request.user.id);
    if (!row) throw new NotFoundError('Bot not found.');
    return { bot: publicBot(row), policy };
  });

  app.post('/api/bots/:id/stop', { onRequest: ownedBot }, async (request) => {
    const botId = request.botRow.id;
    await runtimeManager.stop(botId);
    const row = getBotRowForUser(botId, request.user.id);
    if (!row) throw new NotFoundError('Bot not found.');
    return { bot: publicBot(row), policy };
  });

  app.delete('/api/bots/:id', { onRequest: ownedBot }, async (request) => {
    const botId = request.botRow.id;
    return runtimeManager.withBotLock(botId, async ({ stop }) => {
      const row = getBotRowForUser(botId, request.user.id);
      if (!row) throw new NotFoundError('Bot not found.');
      await stop();
      const directory = path.join(config.uploadsDir, botId);
      const removed = await fs.rm(directory, { recursive: true, force: true }).then(() => true).catch(() => false);
      if (!removed) throw new Error('Bot data could not be removed from disk.');
      deleteBotRow(botId);
      runtimeManager.forget(botId);
      return { ok: true };
    });
  });

  app.post('/api/bots/:id/uploads', {
    onRequest: ownedBot,
    bodyLimit: config.maxUploadBytes,
    config: { rateLimit: { max: 120, timeWindow: '10 minutes' } }
  }, async (request, reply) => {
    const botId = request.botRow.id;
    return runtimeManager.withBotLock(botId, async () => {
      if (!getBotRowForUser(botId, request.user.id)) throw new NotFoundError('Bot not found.');
      const file = request.body;
      if (!Buffer.isBuffer(file) || file.length === 0) throw new ValidationError('File is empty.');
      if (file.length > config.maxUploadBytes) throw new ValidationError('File is too large. Maximum size is 10 MB.');
      if (getUploadBytesByBot(botId) + file.length > config.maxUploadBytesPerBot) {
        throw new ValidationError('This bot reached its total upload storage limit. Delete unused files before uploading more.');
      }

      const rawName = decodeHeader(request.headers['x-file-name']) || 'file';
      const filename = path.basename(rawName.replace(/\\/g, '/'))
        .replace(/[\u0000-\u001f\u007f]/g, '')
        .trim()
        .slice(0, 180) || 'file';
      const extensionMatch = filename.match(/\.[A-Za-z0-9]{1,10}$/);
      const extension = extensionMatch ? extensionMatch[0].toLowerCase() : '';
      const mime = sniffMime(file);
      const id = newId();
      const storageName = `${id}${extension}`;
      const directory = path.join(config.uploadsDir, botId);
      const absolute = path.join(directory, storageName);
      const temporary = `${absolute}.tmp-${crypto.randomBytes(6).toString('hex')}`;
      await fs.mkdir(directory, { recursive: true });
      await fs.writeFile(temporary, file, { flag: 'wx', mode: 0o600 });
      await fs.rename(temporary, absolute);

      let row;
      try {
        row = insertUploadRow({
          id,
          botId,
          userId: request.user.id,
          filename,
          mime,
          size: file.length,
          storageName,
          createdAt: new Date().toISOString()
        });
      } catch (error) {
        await fs.rm(absolute, { force: true }).catch(() => {});
        if (isSqliteConstraintError(error)) {
          throw new ValidationError('Upload limit reached. Delete unused files before uploading more.');
        }
        throw error;
      }
      return reply.code(201).send({ upload: uploadPublic(row) });
    });
  });
  app.get('/api/uploads/:id', async (request, reply) => {
    const upload = getUploadRow(request.params.id);
    if (!upload || !getBotRowForUser(upload.bot_id, request.user.id)) throw new NotFoundError('File not found.');
    const absolute = uploadPath(upload);
    let stats;
    try {
      stats = await fs.stat(absolute);
    } catch {
      throw new NotFoundError('File not found.');
    }
    if (!stats.isFile()) throw new NotFoundError('File not found.');

    const inline = INLINE_MIME.test(upload.mime);
    const asciiName = upload.filename.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
    return reply
      .header('Content-Type', upload.mime)
      .header('Content-Length', stats.size)
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cross-Origin-Resource-Policy', 'same-origin')
      .header('Content-Security-Policy', "default-src 'none'; sandbox")
      .header('Cache-Control', 'private, max-age=3600')
      .header('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(upload.filename)}`)
      .send(await fs.readFile(absolute));
  });
}
