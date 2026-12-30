import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import db from '../server/db.js';
import {
  insertBotRow,
  insertUploadRow,
  listUploadRowsByBot,
  removeUnusedUploadRows
} from '../server/bots/repository.js';

function createUser() {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare('INSERT INTO users (id, username, created_at, updated_at) VALUES (?, ?, ?, ?)')
    .run(id, 'repository-test', now, now);
  return id;
}

function createBot(userId, suffix = crypto.randomUUID(), maxBotsPerUser = 3) {
  const now = new Date().toISOString();
  return insertBotRow({
    id: crypto.randomUUID(),
    userId,
    maxBotsPerUser,
    name: 'Repository test bot',
    tokenEnc: 'encrypted-test-token',
    tokenHint: 'test',
    tokenFingerprint: `fingerprint-${suffix}`,
    applicationId: '12345678901234567',
    botUsername: 'repository-test-bot',
    botAvatar: null,
    settingsJson: '{}',
    flowsJson: '[]',
    now
  });
}

test('bot creation checks the user limit inside its transaction', () => {
  const userId = createUser();
  try {
    const now = new Date().toISOString();
    insertBotRow({
      id: crypto.randomUUID(),
      userId,
      maxBotsPerUser: 1,
      name: 'First bot',
      tokenEnc: 'encrypted-test-token',
      tokenHint: 'test',
      tokenFingerprint: `fingerprint-${crypto.randomUUID()}`,
      applicationId: '12345678901234567',
      botUsername: 'first-bot',
      botAvatar: null,
      settingsJson: '{}',
      flowsJson: '[]',
      now
    });
    assert.throws(() => createBot(userId, crypto.randomUUID(), 1), /limit of 1 bots/);
  } finally {
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  }
});

test('unused uploads are deleted from the database while referenced uploads remain', () => {
  const userId = createUser();
  try {
    const bot = createBot(userId);
    const keepId = crypto.randomUUID();
    const removeId = crypto.randomUUID();
    const now = new Date().toISOString();
    for (const id of [keepId, removeId]) {
      insertUploadRow({
        id,
        botId: bot.id,
        userId,
        filename: `${id}.png`,
        mime: 'image/png',
        size: 10,
        storageName: `${id}.png`,
        createdAt: now
      });
    }
    const removed = removeUnusedUploadRows(bot.id, new Set([keepId]));
    assert.deepEqual(removed.map((upload) => upload.id), [removeId]);
    assert.deepEqual(listUploadRowsByBot(bot.id).map((upload) => upload.id), [keepId]);
  } finally {
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  }
});
