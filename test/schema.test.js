import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInviteUrl, sanitizeFlows, sanitizeSettings } from '../server/bots/schema.js';

const GATE_ROLE_ID = '423456789012345678';

function baseFlow(patch = {}) {
  return {
    id: 'flow-0001',
    name: 'Test flow',
    enabled: true,
    cooldown: 0,
    trigger: {
      type: 'command',
      command: { name: 'hello', description: 'Say hello' }
    },
    actions: [
      {
        id: 'action-001',
        type: 'send_message',
        destination: 'current',
        content: 'Hello',
        embed: { enabled: false },
        attachments: [],
        buttons: []
      }
    ],
    ...patch
  };
}

test('flows default to stopping after a failed action', () => {
  const [flow] = sanitizeFlows([baseFlow()]);
  assert.equal(flow.stopOnError, true);
  assert.equal(flow.parallelActions, false);
});

test('parallel execution is limited to independent non-ephemeral messages', () => {
  const flow = baseFlow({
    parallelActions: true,
    actions: [
      { id: 'action-001', type: 'send_message', destination: 'current', content: 'One', embed: {}, attachments: [], buttons: [] },
      { id: 'action-002', type: 'send_message', destination: 'dm', content: 'Two', embed: {}, attachments: [], buttons: [] }
    ]
  });
  assert.equal(sanitizeFlows([flow])[0].parallelActions, true);
  flow.actions[1].destination = 'ephemeral';
  assert.equal(sanitizeFlows([flow])[0].parallelActions, false);
});

test('footer-only embeds are retained', () => {
  const flow = baseFlow();
  flow.actions[0].content = '';
  flow.actions[0].embed = { enabled: true, footer: 'Footer only', color: '#123456' };
  const [saved] = sanitizeFlows([flow]);
  assert.equal(saved.actions[0].embed.footer, 'Footer only');
});

test('non-HTTPS embed images are rejected', () => {
  const flow = baseFlow();
  flow.actions[0].embed = { enabled: true, imageUrl: 'http://example.com/image.png' };
  assert.throws(() => sanitizeFlows([flow]), /HTTPS/);
});

test('embed text over the Discord limit is rejected', () => {
  const flow = baseFlow();
  flow.actions[0].embed = {
    enabled: true,
    title: 't'.repeat(256),
    description: 'd'.repeat(4096),
    footer: 'f'.repeat(1650)
  };
  assert.throws(() => sanitizeFlows([flow]), /6000 characters/);
});

test('duplicate button IDs are replaced with unique IDs', () => {
  const flow = baseFlow();
  flow.actions[0].content = '';
  flow.actions[0].buttons = [
    { id: 'button-001', label: 'One', style: 'primary', response: 'First' },
    { id: 'button-001', label: 'Two', style: 'primary', response: 'Second' }
  ];
  const [saved] = sanitizeFlows([flow]);
  assert.notEqual(saved.actions[0].buttons[0].id, saved.actions[0].buttons[1].id);
});

test('action IDs stay unique across flows', () => {
  const first = baseFlow({ id: 'flow-0001' });
  const second = baseFlow({ id: 'flow-0002', trigger: { type: 'keyword', keyword: { text: 'hello' } } });
  const saved = sanitizeFlows([first, second]);
  assert.notEqual(saved[0].actions[0].id, saved[1].actions[0].id);
});

test('kick and ban actions sanitize reason and delete window', () => {
  const flow = baseFlow({
    actions: [
      { id: 'action-001', type: 'kick_member', reason: '  Spam  ', requiredRoleId: GATE_ROLE_ID },
      { id: 'action-002', type: 'ban_member', reason: 'Abuse', deleteMessageSeconds: 86400, requiredRoleId: GATE_ROLE_ID },
      { id: 'action-003', type: 'ban_member', requiredRoleId: GATE_ROLE_ID }
    ]
  });
  const [saved] = sanitizeFlows([flow]);
  assert.deepEqual(saved.actions[0], {
    id: 'action-001',
    type: 'kick_member',
    reason: 'Spam',
    targetUserId: '',
    requiredRoleId: GATE_ROLE_ID
  });
  assert.equal(saved.actions[1].deleteMessageSeconds, 86400);
  assert.equal(saved.actions[2].deleteMessageSeconds, 0);
});

test('member actions sanitize target users and required role checks', () => {
  const targetId = '323456789012345678';
  const roleId = '423456789012345678';
  const flow = baseFlow({
    actions: [
      { id: 'action-001', type: 'kick_member', targetUserId: ` <@${targetId}> `, requiredRoleId: roleId, reason: 'Spam' },
      { id: 'action-002', type: 'add_role', roleId: '123456789012345678', targetUserId: '{values}', requiredRoleId: roleId },
      { id: 'action-003', type: 'timeout_member', targetUserId: targetId, requiredRoleId: roleId }
    ]
  });
  const [saved] = sanitizeFlows([flow]);
  assert.equal(saved.actions[0].targetUserId, `<@${targetId}>`);
  assert.equal(saved.actions[0].requiredRoleId, roleId);
  assert.equal(saved.actions[1].targetUserId, '{values}');
  assert.equal(saved.actions[1].requiredRoleId, roleId);
  assert.equal(saved.actions[2].targetUserId, targetId);
  assert.equal(saved.actions[2].requiredRoleId, roleId);
  assert.throws(
    () => sanitizeFlows([baseFlow({ actions: [{ id: 'action-001', type: 'kick_member', targetUserId: 'x'.repeat(101), requiredRoleId: roleId }] })]),
    /target user/
  );
  assert.throws(
    () => sanitizeFlows([baseFlow({ actions: [{ id: 'action-001', type: 'kick_member', requiredRoleId: 'bad' }] })]),
    /required role ID/
  );
  assert.throws(
    () => sanitizeFlows([baseFlow({ actions: [{ id: 'action-001', type: 'kick_member' }] })]),
    /required role ID/
  );
  const buttonFlow = baseFlow();
  buttonFlow.actions[0].content = '';
  buttonFlow.actions[0].buttons = [
    { label: 'Kick', style: 'danger', action: 'kick_member', targetUserId: targetId, requiredRoleId: roleId, response: 'Done' }
  ];
  const [savedButtons] = sanitizeFlows([buttonFlow]);
  assert.equal(savedButtons.actions[0].buttons[0].targetUserId, targetId);
  assert.equal(savedButtons.actions[0].buttons[0].requiredRoleId, roleId);
  const badButton = baseFlow();
  badButton.actions[0].content = '';
  badButton.actions[0].buttons = [{ label: 'Kick', style: 'danger', action: 'kick_member', requiredRoleId: 'bad', response: 'Done' }];
  assert.throws(() => sanitizeFlows([badButton]), /required role ID/);
  const missingGateButton = baseFlow();
  missingGateButton.actions[0].content = '';
  missingGateButton.actions[0].buttons = [{ label: 'Kick', style: 'danger', action: 'kick_member', response: 'Done' }];
  assert.throws(() => sanitizeFlows([missingGateButton]), /required role ID/);
});

test('ban action rejects invalid delete windows and long reasons', () => {
  const badWindow = baseFlow({ actions: [{ id: 'action-001', type: 'ban_member', deleteMessageSeconds: 604801, requiredRoleId: GATE_ROLE_ID }] });
  assert.throws(() => sanitizeFlows([badWindow]), /delete message window/);
  const fractional = baseFlow({ actions: [{ id: 'action-001', type: 'ban_member', deleteMessageSeconds: 1.5, requiredRoleId: GATE_ROLE_ID }] });
  assert.throws(() => sanitizeFlows([fractional]), /whole number/);
  const longReason = baseFlow({ actions: [{ id: 'action-001', type: 'kick_member', reason: 'r'.repeat(513), requiredRoleId: GATE_ROLE_ID }] });
  assert.throws(() => sanitizeFlows([longReason]), /512 characters/);
});

test('buttons default to reply and validate action fields', () => {
  const flow = baseFlow();
  flow.actions[0].content = '';
  flow.actions[0].buttons = [
    { label: 'Old', style: 'primary', response: 'Hi' },
    { label: 'Role', style: 'success', action: 'add_role', roleId: '123456789012345678', requiredRoleId: GATE_ROLE_ID, response: 'Given' },
    { label: 'Ban', style: 'danger', action: 'ban_member', reason: 'Spam', deleteMessageSeconds: 3600, requiredRoleId: GATE_ROLE_ID },
    { label: 'Docs', style: 'link', url: 'https://example.com/docs' }
  ];
  const [saved] = sanitizeFlows([flow]);
  const [old, role, ban, link] = saved.actions[0].buttons;
  assert.equal(old.action, 'reply');
  assert.equal(role.action, 'add_role');
  assert.equal(role.roleId, '123456789012345678');
  assert.equal(ban.deleteMessageSeconds, 3600);
  assert.equal(ban.response, '');
  assert.equal(link.action, undefined);
});

test('button actions reject missing role IDs and invalid ban windows', () => {
  const roleFlow = baseFlow();
  roleFlow.actions[0].content = '';
  roleFlow.actions[0].buttons = [{ label: 'Role', style: 'success', action: 'add_role', response: 'Done' }];
  assert.throws(() => sanitizeFlows([roleFlow]), /Role ID/);

  const banFlow = baseFlow();
  banFlow.actions[0].content = '';
  banFlow.actions[0].buttons = [{ label: 'Ban', style: 'danger', action: 'ban_member', deleteMessageSeconds: 700000 }];
  assert.throws(() => sanitizeFlows([banFlow]), /delete message window/);
});

test('invite URL requests kick, ban, role, channel, and timeout permissions', () => {
  const url = new URL(buildInviteUrl('123456789012345678'));
  assert.equal(url.searchParams.get('permissions'), '1099780181078');
  const mask = BigInt(url.searchParams.get('permissions'));
  assert.equal(mask & 2n, 2n);
  assert.equal(mask & 4n, 4n);
  assert.equal(mask & (1n << 28n), 1n << 28n);
  assert.equal(mask & (1n << 4n), 1n << 4n);
  assert.equal(mask & (1n << 40n), 1n << 40n);
});

test('settings sanitize starboard fields and bounds', () => {
  const saved = sanitizeSettings({
    starboardChannelId: '123456789012345678',
    starboardThreshold: 7,
    starboardEmoji: ' 🔥 '
  });
  assert.equal(saved.starboardChannelId, '123456789012345678');
  assert.equal(saved.starboardThreshold, 7);
  assert.equal(saved.starboardEmoji, '🔥');
  assert.equal(sanitizeSettings({ starboardThreshold: 0 }).starboardThreshold, 1);
  assert.equal(sanitizeSettings({ starboardThreshold: 99 }).starboardThreshold, 20);
  assert.equal(sanitizeSettings({}).starboardEmoji, '⭐');
  assert.throws(() => sanitizeSettings({ starboardChannelId: 'abc' }), /Starboard channel ID/);
});

test('new trigger types sanitize with safe defaults', () => {
  const triggers = [
    { type: 'leave' },
    { type: 'reaction', reaction: { emoji: '🔥', action: 'add', ignoreBots: false } },
    { type: 'button', button: { customId: 'confirm' } },
    { type: 'select', select: { customId: 'pick' } },
    { type: 'modal', modal: { customId: 'feedback' } },
    { type: 'role', role: { action: 'add', roleId: '123456789012345678' } },
    { type: 'thread' },
    { type: 'voice', voice: { action: 'move', channelId: '123456789012345678' } }
  ];
  const saved = sanitizeFlows(triggers.map((trigger, index) => baseFlow({ id: `flow-000${index + 1}`, trigger })));
  assert.equal(saved[0].trigger.type, 'leave');
  assert.deepEqual(saved[1].trigger.reaction, { emoji: '🔥', action: 'add', ignoreBots: false });
  assert.equal(saved[2].trigger.button.customId, 'confirm');
  assert.equal(saved[3].trigger.select.customId, 'pick');
  assert.equal(saved[4].trigger.modal.customId, 'feedback');
  assert.deepEqual(saved[5].trigger.role, { action: 'add', roleId: '123456789012345678' });
  assert.equal(saved[6].trigger.type, 'thread');
  assert.deepEqual(saved[7].trigger.voice, { action: 'move', channelId: '123456789012345678' });
  assert.throws(
    () => sanitizeFlows([baseFlow({ trigger: { type: 'role', role: { roleId: 'bad' } } })]),
    /role ID/
  );
});

test('select menus sanitize options and enforce unique values', () => {
  const flow = baseFlow();
  flow.actions[0].content = '';
  flow.actions[0].select = {
    enabled: true,
    placeholder: 'Pick one',
    minValues: 1,
    maxValues: 2,
    options: [
      { label: 'Red', value: '', description: 'Warm color' },
      { label: 'Blue', value: 'blue', description: 'Cool color' }
    ]
  };
  const [saved] = sanitizeFlows([flow]);
  assert.equal(saved.actions[0].select.enabled, true);
  assert.equal(saved.actions[0].select.placeholder, 'Pick one');
  assert.equal(saved.actions[0].select.maxValues, 2);
  assert.deepEqual(saved.actions[0].select.options[0], { label: 'Red', value: 'Red', description: 'Warm color' });

  flow.actions[0].select.options[1].value = 'Red';
  assert.throws(() => sanitizeFlows([flow]), /value must be unique/);
  flow.actions[0].select.options = [];
  assert.throws(() => sanitizeFlows([flow]), /at least one option/);
});

test('variable, XP, balance, temporary, poll, giveaway, suggestion, and modal actions sanitize', () => {
  const flow = baseFlow({
    actions: [
      { id: 'action-001', type: 'set_variable', scope: 'server', key: 'count', operation: 'add', value: '5' },
      { id: 'action-002', type: 'set_variable', key: 'name', operation: 'delete', value: 'ignored' },
      { id: 'action-003', type: 'add_xp', amount: 25 },
      { id: 'action-004', type: 'add_balance', amount: -15 },
      { id: 'action-005', type: 'temp_role', roleId: '123456789012345678', durationMinutes: 30, requiredRoleId: GATE_ROLE_ID },
      { id: 'action-006', type: 'timeout_member', durationMinutes: 15, reason: '  Cool down  ', requiredRoleId: GATE_ROLE_ID },
      { id: 'action-007', type: 'temp_channel', name: 'temp-{username}', kind: 'voice', private: true, durationMinutes: 20 },
      { id: 'action-008', type: 'send_poll', question: 'Build?', answers: ['Yes', 'No'], durationHours: 12, allowMultiselect: true },
      { id: 'action-009', type: 'start_giveaway', prize: 'Nitro', durationMinutes: 90, winners: 2 },
      { id: 'action-010', type: 'send_suggestion', text: 'More events' }
    ]
  });
  const [saved] = sanitizeFlows([flow]);
  assert.deepEqual(saved.actions[0], { id: 'action-001', type: 'set_variable', scope: 'server', key: 'count', operation: 'add', value: '5' });
  assert.equal(saved.actions[1].value, '');
  assert.equal(saved.actions[2].amount, 25);
  assert.equal(saved.actions[3].amount, -15);
  assert.equal(saved.actions[4].durationMinutes, 30);
  assert.deepEqual(saved.actions[5], {
    id: 'action-006',
    type: 'timeout_member',
    durationMinutes: 15,
    reason: 'Cool down',
    targetUserId: '',
    requiredRoleId: GATE_ROLE_ID
  });
  assert.deepEqual(saved.actions[6], { id: 'action-007', type: 'temp_channel', name: 'temp-{username}', kind: 'voice', private: true, durationMinutes: 20 });
  assert.deepEqual(saved.actions[7], { id: 'action-008', type: 'send_poll', destination: 'current', channelId: '', question: 'Build?', answers: ['Yes', 'No'], durationHours: 12, allowMultiselect: true });
  assert.deepEqual(saved.actions[8], { id: 'action-009', type: 'start_giveaway', destination: 'current', channelId: '', prize: 'Nitro', description: '', durationMinutes: 90, winners: 2 });
  assert.equal(saved.actions[9].text, 'More events');

  const modalFlow = baseFlow({
    id: 'flow-0002',
    actions: [
      { id: 'action-011', type: 'show_modal', title: 'Feedback', customId: 'feedback_form', fields: [{ id: 'answer', label: 'Your answer', style: 'paragraph', required: false, maxLength: 500 }] }
    ]
  });
  const [savedModal] = sanitizeFlows([modalFlow]);
  assert.deepEqual(savedModal.actions[0].fields, [{ id: 'answer', label: 'Your answer', style: 'paragraph', placeholder: '', required: false, maxLength: 500 }]);
});

test('show modal must be the first action in a slash command flow', () => {
  const lateModal = baseFlow({
    actions: [
      { id: 'action-001', type: 'send_message', destination: 'current', content: 'Hello', embed: {}, attachments: [], buttons: [] },
      { id: 'action-002', type: 'show_modal', title: 'Form', fields: [{ id: 'answer', label: 'Answer' }] }
    ]
  });
  assert.throws(() => sanitizeFlows([lateModal]), /Show modal must be the first action/);
  const twoModals = baseFlow({
    actions: [
      { id: 'action-001', type: 'show_modal', title: 'One', fields: [{ id: 'answer', label: 'Answer' }] },
      { id: 'action-002', type: 'show_modal', title: 'Two', fields: [{ id: 'other', label: 'Other' }] }
    ]
  });
  assert.throws(() => sanitizeFlows([twoModals]), /Show modal must be the first action/);
  const keywordModal = baseFlow({
    trigger: { type: 'keyword', keyword: { text: 'form' } },
    actions: [
      { id: 'action-001', type: 'send_message', destination: 'current', content: 'Hello', embed: {}, attachments: [], buttons: [] },
      { id: 'action-002', type: 'show_modal', title: 'Form', fields: [{ id: 'answer', label: 'Answer' }] }
    ]
  });
  assert.equal(sanitizeFlows([keywordModal])[0].actions.length, 2);
});

test('new actions reject invalid poll, giveaway, variable, modal, and channel values', () => {
  assert.throws(
    () => sanitizeFlows([baseFlow({ actions: [{ id: 'action-001', type: 'send_poll', question: 'Q', answers: ['Only one'] }] })]),
    /2-10 answers/
  );
  assert.throws(
    () => sanitizeFlows([baseFlow({ actions: [{ id: 'action-001', type: 'send_poll', destination: 'ephemeral', question: 'Q', answers: ['A', 'B'] }] })]),
    /unsupported poll destination/
  );
  assert.throws(
    () => sanitizeFlows([baseFlow({ actions: [{ id: 'action-001', type: 'start_giveaway', prize: 'Prize', destination: 'channel', channelId: '' }] })]),
    /Channel ID/
  );
  assert.throws(
    () => sanitizeFlows([baseFlow({ actions: [{ id: 'action-001', type: 'set_variable', key: 'bad key', operation: 'set', value: '1' }] })]),
    /variable key/
  );
  assert.throws(
    () => sanitizeFlows([baseFlow({ actions: [{ id: 'action-001', type: 'show_modal', title: 'Form', fields: [] }] })]),
    /1-5 fields/
  );
  assert.throws(
    () => sanitizeFlows([baseFlow({ actions: [{ id: 'action-001', type: 'timeout_member', durationMinutes: 50000 }] })]),
    /timeout duration/
  );
});
