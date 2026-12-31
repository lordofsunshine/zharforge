import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGiveawayEmbed,
  buildModal,
  buildPollOptions,
  buildSelectMenu,
  buildSuggestionEmbed,
  buildSuggestionRow,
  commandDefaultPermissions,
  createCooldowns,
  executeActions,
  giveawayCustomId,
  interpolate,
  levelFromXp,
  matchesKeyword,
  matchesTriggerEmoji,
  modalCustomId,
  parseButtonCustomId,
  parseGiveawayCustomId,
  parseModalCustomId,
  parseSelectCustomId,
  parseSuggestionCustomId,
  runMemberAction,
  selectMenuCustomId,
  suggestionCustomId
} from '../server/runtime/engine.js';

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

const GATE_ROLE_ID = '423456789012345678';

function memberContext(overrides = {}, actorRoleIds = [GATE_ROLE_ID]) {
  const calls = { kick: [], ban: [], add: [], remove: [] };
  const role = { id: '123456789012345678', name: 'Member' };
  const member = {
    id: 'user-1',
    kick: async (reason) => { calls.kick.push(reason); },
    ban: async (options) => { calls.ban.push(options); },
    roles: {
      cache: new Map(actorRoleIds.map((id) => [id, { id }])),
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
  await runMemberAction('kick_member', { requiredRoleId: GATE_ROLE_ID, reason: 'Rule break by {username}' }, ctx);
  assert.deepEqual(calls.kick, ['Rule break by tester']);
});

test('runMemberAction bans the target with delete window and reason', async () => {
  const { ctx, calls } = memberContext();
  await runMemberAction('ban_member', { requiredRoleId: GATE_ROLE_ID, reason: 'Spam', deleteMessageSeconds: 86400 }, ctx);
  assert.deepEqual(calls.ban, [{ deleteMessageSeconds: 86400, reason: 'Spam' }]);
  assert.deepEqual(calls.kick, []);
});

test('runMemberAction clamps the ban window and omits an empty reason', async () => {
  const { ctx, calls } = memberContext();
  await runMemberAction('ban_member', { requiredRoleId: GATE_ROLE_ID, reason: '', deleteMessageSeconds: 9999999 }, ctx);
  assert.deepEqual(calls.ban, [{ deleteMessageSeconds: 604800 }]);
});

test('runMemberAction refuses to kick or ban the owner and the bot', async () => {
  const ownerCtx = memberContext({ guild: { ownerId: 'user-1', roles: { cache: new Map(), fetch: async () => null }, members: { fetch: async () => null } } });
  await assert.rejects(() => runMemberAction('kick_member', { requiredRoleId: GATE_ROLE_ID }, ownerCtx.ctx), /server owner/);
  await assert.rejects(() => runMemberAction('ban_member', { requiredRoleId: GATE_ROLE_ID }, ownerCtx.ctx), /server owner/);

  const botMember = {
    id: 'bot-1',
    roles: {
      cache: new Map([[GATE_ROLE_ID, { id: GATE_ROLE_ID }]]),
      add: async () => {},
      remove: async () => {}
    },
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
  await assert.rejects(() => runMemberAction('ban_member', { requiredRoleId: GATE_ROLE_ID }, botCtx), /itself/);
});

test('runMemberAction adds and removes roles', async () => {
  const { ctx, calls } = memberContext();
  await runMemberAction('add_role', { requiredRoleId: GATE_ROLE_ID, roleId: '123456789012345678' }, ctx);
  await runMemberAction('remove_role', { requiredRoleId: GATE_ROLE_ID, roleId: '123456789012345678' }, ctx);
  assert.deepEqual(calls.add, ['123456789012345678']);
  assert.deepEqual(calls.remove, ['123456789012345678']);
});

test('runMemberAction resolves explicit target IDs and mentions instead of the actor', async () => {
  const targetId = '323456789012345678';
  const target = {
    id: targetId,
    user: { username: 'target' },
    kick: async (reason) => { calls.kick.push(reason); },
    ban: async (options) => { calls.ban.push(options); },
    roles: { add: async () => {}, remove: async () => {} }
  };
  const calls = { kick: [], ban: [] };
  const actor = memberContext().member;
  const members = new Map([[targetId, target]]);
  const { ctx } = memberContext({
    guild: {
      ownerId: 'owner-1',
      roles: { cache: new Map([['123456789012345678', { id: '123456789012345678', name: 'Member' }]]), fetch: async () => null },
      members: {
        cache: new Map(),
        fetch: async (id) => {
          if (id === actor.id) return actor;
          if (members.has(id)) return members.get(id);
          throw new Error('Unknown member');
        }
      }
    }
  });
  await runMemberAction('kick_member', { requiredRoleId: GATE_ROLE_ID, targetUserId: `<@${targetId}>`, reason: 'Rule break' }, ctx);
  assert.deepEqual(calls.kick, ['Rule break']);
  await runMemberAction('ban_member', { requiredRoleId: GATE_ROLE_ID, targetUserId: targetId, deleteMessageSeconds: 3600 }, ctx);
  assert.deepEqual(calls.ban, [{ deleteMessageSeconds: 3600 }]);
});

test('runMemberAction resolves target users from variables and rejects invalid targets', async () => {
  const targetId = '323456789012345678';
  const target = {
    id: targetId,
    kick: async () => { kicked.push(true); }
  };
  const kicked = [];
  const actor = memberContext().member;
  const { ctx } = memberContext({
    values: [targetId],
    guild: {
      ownerId: 'owner-1',
      roles: { cache: new Map(), fetch: async () => null },
      members: {
        cache: new Map(),
        fetch: async (id) => {
          if (id === actor.id) return actor;
          if (id === targetId) return target;
          throw new Error('Unknown member');
        }
      }
    }
  });
  await runMemberAction('kick_member', { requiredRoleId: GATE_ROLE_ID, targetUserId: '{values}' }, ctx);
  assert.deepEqual(kicked, [true]);
  await assert.rejects(() => runMemberAction('kick_member', { requiredRoleId: GATE_ROLE_ID, targetUserId: 'not-a-user' }, ctx), /Target user/);
  await assert.rejects(() => runMemberAction('kick_member', { requiredRoleId: GATE_ROLE_ID, targetUserId: '999999999999999999' }, ctx), /Could not find/);
  await assert.rejects(() => runMemberAction('kick_member', { requiredRoleId: GATE_ROLE_ID, targetUserId: '{modal.missing}' }, ctx), /resolved to an empty value/);
});

test('runMemberAction enforces the required role for the actor', async () => {
  const roleId = GATE_ROLE_ID;
  const denied = memberContext({}, []);
  await assert.rejects(
    () => runMemberAction('kick_member', { requiredRoleId: roleId }, denied.ctx),
    /role can perform this action/
  );
  assert.deepEqual(denied.calls.kick, []);

  const allowed = memberContext({}, [roleId]);
  await runMemberAction('kick_member', { requiredRoleId: roleId, reason: 'Allowed' }, allowed.ctx);
  assert.deepEqual(allowed.calls.kick, ['Allowed']);

  const missingGate = memberContext();
  await assert.rejects(
    () => runMemberAction('kick_member', {}, missingGate.ctx),
    /needs a required role/
  );
  assert.deepEqual(missingGate.calls.kick, []);
});

test('temporary role actions skip permanent roles and schedule removal otherwise', async () => {
  const roleId = '123456789012345678';
  const targetId = '323456789012345678';
  const tasks = [];
  const added = [];
  let targetHasRole = true;
  const target = {
    id: targetId,
    roles: {
      cache: new Set([roleId]),
      add: async (role) => { added.push([targetId, role.id]); }
    }
  };
  target.roles.cache = { has: (id) => targetHasRole && id === roleId };
  target.roles.add = async (role) => {
    targetHasRole = true;
    added.push([targetId, role.id]);
  };
  const actor = memberContext().member;
  const { ctx } = memberContext({
    data: {
      getVariable: () => null,
      setVariable: () => {},
      deleteVariable: () => {},
      getStorage: () => null,
      setStorage: () => {},
      deleteStorage: () => {},
      addTask: (kind, payload, dueAt) => { tasks.push({ kind, payload, dueAt }); },
      listDueTasks: () => [],
      listTasks: () => [],
      removeTask: () => {}
    },
    guild: {
      id: '123456789012345678',
      ownerId: 'owner-1',
      roles: { cache: new Map([[roleId, { id: roleId, name: 'Temp' }]]), fetch: async () => null },
      members: {
        cache: new Map(),
        fetch: async (id) => {
          if (id === actor.id) return actor;
          if (id === targetId) return target;
          throw new Error('Unknown member');
        }
      }
    }
  });
  const flow = {
    actions: [{
      id: 'action-001',
      type: 'temp_role',
      roleId,
      durationMinutes: 30,
      targetUserId: targetId,
      requiredRoleId: GATE_ROLE_ID
    }]
  };
  await executeActions(flow, ctx);
  assert.deepEqual(added, []);
  assert.equal(tasks.length, 0);

  targetHasRole = false;
  await executeActions(flow, ctx);
  assert.deepEqual(added, [[targetId, roleId]]);
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].kind, 'remove_role');
  assert.equal(tasks[0].payload.userId, targetId);
  assert.equal(tasks[0].payload.roleId, roleId);
});

test('command default permissions include moderation action bits', () => {
  assert.equal(commandDefaultPermissions({ actions: [{ type: 'send_message' }] }), null);
  const permissions = commandDefaultPermissions({
    actions: [
      { type: 'kick_member' },
      { type: 'add_role', buttons: [{ action: 'ban_member' }] }
    ]
  });
  assert.equal(permissions & (1n << 1n), 1n << 1n);
  assert.equal(permissions & (1n << 2n), 1n << 2n);
  assert.equal(permissions & (1n << 28n), 1n << 28n);
});

test('component custom IDs parse and reject malformed values', () => {
  assert.deepEqual(parseSelectCustomId(selectMenuCustomId('action-001')), { actionId: 'action-001' });
  assert.equal(parseSelectCustomId('zfsm:bad'), null);
  assert.deepEqual(parseModalCustomId(modalCustomId({ id: 'action-001', customId: '' })), { actionId: 'action-001' });
  assert.deepEqual(parseModalCustomId(modalCustomId({ id: 'action-001', customId: 'feedback_form' })), null);
  assert.deepEqual(parseGiveawayCustomId(giveawayCustomId('123456789012345678')), { messageId: '123456789012345678' });
  assert.equal(parseGiveawayCustomId('zfg:123'), null);
  assert.deepEqual(parseSuggestionCustomId(suggestionCustomId('123456789012345678', 'up')), { messageId: '123456789012345678', vote: 'up' });
  assert.equal(parseSuggestionCustomId('zfs:123456789012345678:sideways'), null);
});

test('level formula grows with XP and stays non-negative', () => {
  assert.equal(levelFromXp(0), 1);
  assert.equal(levelFromXp(-50), 1);
  assert.equal(levelFromXp(100), 2);
  assert.equal(levelFromXp(300), 3);
  assert.equal(levelFromXp(1000), 5);
});

test('interpolate resolves variables, XP, level, balance, modal values, and roles', () => {
  const userVars = new Map([
    ['__xp', 300],
    ['__balance', 75],
    ['points', 42],
    ['profile', { rank: 'gold' }]
  ]);
  const serverVars = new Map([['count', 9]]);
  const ctx = {
    guild: { id: '123456789012345678', name: 'Test Server', memberCount: 12 },
    channel: { id: '223456789012345678' },
    user: { id: '323456789012345678', username: 'alex' },
    member: { displayName: 'Alex' },
    client: { user: { username: 'ZharBot' } },
    role: { id: '423456789012345678', name: 'Moderator' },
    voiceChannel: { id: '523456789012345678' },
    values: ['Red', 'Blue'],
    modalValues: { answer: 'Hello' },
    data: {
      getVariable: (scope, _scopeId, key) => (scope === 'user' ? userVars.get(key) : serverVars.get(key))
    }
  };
  const text = interpolate(
    '{user} {username} {displayName} {server} {memberCount} {channel} {bot} {xp} {level} {balance} {values} {role} {roleName} {voiceChannel} {modal.answer} {userVar:points} {serverVar:count} {userVar:profile} {unknown}',
    ctx
  );
  assert.equal(
    text,
    '<@323456789012345678> alex Alex Test Server 12 <#223456789012345678> ZharBot 300 3 75 Red, Blue <@&423456789012345678> Moderator <#523456789012345678> Hello 42 9 {"rank":"gold"} {unknown}'
  );
});

test('reaction emoji matching supports unicode and custom emoji forms', () => {
  const custom = { name: 'star', id: '123456789012345678', animated: false };
  assert.equal(matchesTriggerEmoji('', custom), true);
  assert.equal(matchesTriggerEmoji('star', custom), true);
  assert.equal(matchesTriggerEmoji('star:123456789012345678', custom), true);
  assert.equal(matchesTriggerEmoji('<:star:123456789012345678>', custom), true);
  assert.equal(matchesTriggerEmoji('123456789012345678', custom), true);
  assert.equal(matchesTriggerEmoji('⭐', { name: '⭐', id: null }), true);
  assert.equal(matchesTriggerEmoji('🔥', custom), false);
});

function buildContext(data = {}) {
  return {
    guild: { id: '123456789012345678', name: 'Test Server', memberCount: 12 },
    channel: { id: '223456789012345678', name: 'general' },
    user: { id: '323456789012345678', username: 'alex' },
    member: { displayName: 'Alex' },
    client: { user: { username: 'ZharBot' } },
    values: ['red'],
    modalValues: { answer: 'Hello' },
    data: {
      getVariable: () => null,
      setVariable: () => {},
      deleteVariable: () => {},
      getStorage: () => null,
      setStorage: () => {},
      deleteStorage: () => {},
      addTask: () => {},
      listDueTasks: () => [],
      listTasks: () => [],
      removeTask: () => {}
    },
    ...data
  };
}

test('select menu builder interpolates labels and writes expected component JSON', () => {
  const action = {
    id: 'action-001',
    select: {
      enabled: true,
      placeholder: 'Pick a color',
      minValues: 1,
      maxValues: 2,
      options: [
        { label: 'Hi {username}', value: 'hello-{username}', description: 'For {username}' },
        { label: 'Plain', value: '', description: '' }
      ]
    }
  };
  const row = buildSelectMenu(action, buildContext(), buildContext().channel).toJSON();
  const menu = row.components[0];
  assert.equal(row.components.length, 1);
  assert.equal(menu.custom_id, 'zfsm:action-001');
  assert.equal(menu.placeholder, 'Pick a color');
  assert.equal(menu.min_values, 1);
  assert.equal(menu.max_values, 2);
  assert.deepEqual(menu.options.map((option) => option.value), ['hello-alex', 'Plain']);
  assert.equal(menu.options[0].label, 'Hi alex');
  assert.equal(menu.options[0].description, 'For alex');
  assert.equal(buildSelectMenu({ ...action, select: { ...action.select, enabled: false } }, buildContext(), buildContext().channel), null);
});

test('poll builder returns Discord poll payload with interpolated answers', () => {
  const poll = buildPollOptions(
    { question: 'Hello {username}?', answers: ['Yes {username}', 'No', ''], durationHours: 12, allowMultiselect: true },
    buildContext(),
    buildContext().channel
  );
  assert.deepEqual(poll, {
    question: { text: 'Hello alex?' },
    answers: [{ text: 'Yes alex' }, { text: 'No' }],
    duration: 12,
    allowMultiselect: true,
    layoutType: 1
  });
});

test('modal builder maps fields, styles, placeholders, max length and required flag', () => {
  const modal = buildModal({
    id: 'action-001',
    customId: 'feedback_form',
    title: 'Feedback',
    fields: [
      { id: 'short', label: 'Short', style: 'short', placeholder: 'Type here', required: true, maxLength: 100 },
      { id: 'long', label: 'Long', style: 'paragraph', placeholder: '', required: false, maxLength: 0 }
    ]
  }).toJSON();
  assert.equal(modal.custom_id, 'feedback_form');
  assert.equal(modal.title, 'Feedback');
  assert.equal(modal.components.length, 2);
  assert.deepEqual(modal.components[0].components[0], {
    type: 4,
    custom_id: 'short',
    label: 'Short',
    style: 1,
    placeholder: 'Type here',
    required: true,
    max_length: 100
  });
  assert.equal(modal.components[1].components[0].style, 2);
  assert.equal(modal.components[1].components[0].required, false);
  assert.equal(modal.components[1].components[0].max_length, undefined);
});

test('giveaway and suggestion builders produce embeds and buttons from records', () => {
  const record = {
    messageId: '123456789012345678',
    prize: 'Nitro',
    description: 'One winner',
    winners: 2,
    endsAt: Date.UTC(2026, 0, 1, 12, 0, 0),
    entries: ['111', '222']
  };
  const embed = buildGiveawayEmbed(record).toJSON();
  assert.equal(embed.title, '🎉 Nitro');
  assert.equal(embed.color, 0xff3b3f);
  assert.equal(embed.description, 'One winner');
  assert.deepEqual(embed.fields.map((field) => [field.name, field.value]), [
    ['Ends', `<t:${Math.floor(record.endsAt / 1000)}:R>`],
    ['Winners', '2'],
    ['Entries', '2']
  ]);
  const ended = buildGiveawayEmbed(record, { ended: true, winners: ['111'] }).toJSON();
  assert.equal(ended.color, 0x2ecc71);
  assert.equal(ended.title, '🎉 Nitro — ended');
  assert.match(ended.description, /Winners: <@111>/);

  const suggestion = {
    messageId: '123456789012345678',
    text: 'More events',
    authorName: 'Alex',
    up: ['111', '222'],
    down: ['333']
  };
  const suggestionEmbed = buildSuggestionEmbed(suggestion).toJSON();
  assert.equal(suggestionEmbed.description, 'More events');
  assert.equal(suggestionEmbed.footer.text, 'Suggested by Alex');
  assert.deepEqual(suggestionEmbed.fields.map((field) => field.value), ['2', '1']);
  const row = buildSuggestionRow(suggestion).toJSON().components;
  assert.deepEqual(row.map((button) => button.custom_id), [
    'zfs:123456789012345678:up',
    'zfs:123456789012345678:down'
  ]);
  assert.equal(row[0].label, '👍 2');
  assert.equal(row[1].label, '👎 1');
});
