import test from 'node:test';
import assert from 'node:assert/strict';
import { createCooldowns, matchesKeyword, parseButtonCustomId, runMemberAction } from '../server/runtime/engine.js';

test('cooldowns expire and allow the same user to trigger again', () => {
  const originalNow = Date.now;
  let now = 100000;
  Date.now = () => now;
  try {
    const cooldowns = createCooldowns();
    const flow = { id: 'flow-0001', cooldown: 5 };
    cooldowns.start(flow, 'user-1');
    assert.equal(cooldowns.remaining(flow, 'user-1'), 5);
    now += 6000;
    assert.equal(cooldowns.remaining(flow, 'user-1'), 0);
    cooldowns.start(flow, 'user-1');
    assert.equal(cooldowns.remaining(flow, 'user-1'), 5);
  } finally {
    Date.now = originalNow;
  }
});

test('keyword matching supports exact, prefix and contains modes', () => {
  assert.equal(matchesKeyword('Hello there', { text: 'hello', match: 'contains' }), true);
  assert.equal(matchesKeyword('Hello there', { text: 'hello', match: 'starts_with' }), true);
  assert.equal(matchesKeyword('Hello there', { text: 'hello', match: 'exact' }), false);
  assert.equal(matchesKeyword('Hello', { text: 'hello', match: 'exact' }), true);
});

test('button IDs resolve by stable action and button IDs', () => {
  assert.deepEqual(parseButtonCustomId('zf:action-001:button-001'), {
    actionId: 'action-001',
    buttonId: 'button-001'
  });
  assert.equal(parseButtonCustomId('zf:1:0'), null);
});

function memberContext(overrides = {}) {
  const calls = { kick: [], ban: [], add: [], remove: [] };
  const role = { id: '123456789012345678', name: 'Member' };
  const member = {
    id: 'user-1',
    kick: async (reason) => { calls.kick.push(reason); },
    ban: async (options) => { calls.ban.push(options); },
    roles: {
      add: async (target) => { calls.add.push(target.id); },
      remove: async (target) => { calls.remove.push(target.id); }
    }
  };
  const guild = {
    ownerId: 'owner-1',
    roles: {
      cache: new Map([[role.id, role]]),
      fetch: async () => null
    },
    members: { fetch: async () => member }
  };
  const ctx = {
    client: { user: { id: 'bot-1' } },
    guild,
    user: { id: 'user-1', username: 'tester' },
    member,
    log: () => {},
    ...overrides
  };
  return { ctx, calls, member };
}

test('runMemberAction kicks the target with an interpolated reason', async () => {
  const { ctx, calls } = memberContext();
  await runMemberAction('kick_member', { reason: 'Rule break by {username}' }, ctx);
  assert.deepEqual(calls.kick, ['Rule break by tester']);
});

test('runMemberAction bans the target with delete window and reason', async () => {
  const { ctx, calls } = memberContext();
  await runMemberAction('ban_member', { reason: 'Spam', deleteMessageSeconds: 86400 }, ctx);
  assert.deepEqual(calls.ban, [{ deleteMessageSeconds: 86400, reason: 'Spam' }]);
  assert.deepEqual(calls.kick, []);
});

test('runMemberAction clamps the ban window and omits an empty reason', async () => {
  const { ctx, calls } = memberContext();
  await runMemberAction('ban_member', { reason: '', deleteMessageSeconds: 9999999 }, ctx);
  assert.deepEqual(calls.ban, [{ deleteMessageSeconds: 604800 }]);
});

test('runMemberAction refuses to kick or ban the owner and the bot', async () => {
  const ownerCtx = memberContext({ guild: { ownerId: 'user-1', roles: { cache: new Map(), fetch: async () => null }, members: { fetch: async () => null } } });
  await assert.rejects(() => runMemberAction('kick_member', {}, ownerCtx.ctx), /server owner/);
  await assert.rejects(() => runMemberAction('ban_member', {}, ownerCtx.ctx), /server owner/);

  const botMember = {
    id: 'bot-1',
    kick: async () => { throw new Error('should not be called'); },
    ban: async () => { throw new Error('should not be called'); }
  };
  const botCtx = {
    client: { user: { id: 'bot-1' } },
    guild: { ownerId: 'owner-1', roles: { cache: new Map(), fetch: async () => null }, members: { fetch: async () => botMember } },
    user: { id: 'bot-1', username: 'bot' },
    member: botMember,
    log: () => {}
  };
  await assert.rejects(() => runMemberAction('ban_member', {}, botCtx), /itself/);
});

test('runMemberAction adds and removes roles', async () => {
  const { ctx, calls } = memberContext();
  await runMemberAction('add_role', { roleId: '123456789012345678' }, ctx);
  await runMemberAction('remove_role', { roleId: '123456789012345678' }, ctx);
  assert.deepEqual(calls.add, ['123456789012345678']);
  assert.deepEqual(calls.remove, ['123456789012345678']);
});
