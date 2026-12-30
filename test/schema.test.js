import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInviteUrl, sanitizeFlows } from '../server/bots/schema.js';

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
      { id: 'action-001', type: 'kick_member', reason: '  Spam  ' },
      { id: 'action-002', type: 'ban_member', reason: 'Abuse', deleteMessageSeconds: 86400 },
      { id: 'action-003', type: 'ban_member' }
    ]
  });
  const [saved] = sanitizeFlows([flow]);
  assert.deepEqual(saved.actions[0], { id: 'action-001', type: 'kick_member', reason: 'Spam' });
  assert.equal(saved.actions[1].deleteMessageSeconds, 86400);
  assert.equal(saved.actions[2].deleteMessageSeconds, 0);
});

test('ban action rejects invalid delete windows and long reasons', () => {
  const badWindow = baseFlow({ actions: [{ id: 'action-001', type: 'ban_member', deleteMessageSeconds: 604801 }] });
  assert.throws(() => sanitizeFlows([badWindow]), /delete message window/);
  const fractional = baseFlow({ actions: [{ id: 'action-001', type: 'ban_member', deleteMessageSeconds: 1.5 }] });
  assert.throws(() => sanitizeFlows([fractional]), /whole number/);
  const longReason = baseFlow({ actions: [{ id: 'action-001', type: 'kick_member', reason: 'r'.repeat(513) }] });
  assert.throws(() => sanitizeFlows([longReason]), /512 characters/);
});

test('buttons default to reply and validate action fields', () => {
  const flow = baseFlow();
  flow.actions[0].content = '';
  flow.actions[0].buttons = [
    { label: 'Old', style: 'primary', response: 'Hi' },
    { label: 'Role', style: 'success', action: 'add_role', roleId: '123456789012345678', response: 'Given' },
    { label: 'Ban', style: 'danger', action: 'ban_member', reason: 'Spam', deleteMessageSeconds: 3600 },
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

test('invite URL requests kick and ban permissions', () => {
  const url = new URL(buildInviteUrl('123456789012345678'));
  assert.equal(url.searchParams.get('permissions'), '268553286');
  const mask = Number(url.searchParams.get('permissions'));
  assert.equal(mask & 2, 2);
  assert.equal(mask & 4, 4);
});
