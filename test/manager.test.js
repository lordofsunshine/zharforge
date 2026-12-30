import test from 'node:test';
import assert from 'node:assert/strict';
import { RuntimeManager, restrictedRunRemainingMs } from '../server/runtime/manager.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('manager serializes operations for one bot', async () => {
  const manager = new RuntimeManager();
  const events = [];
  const first = manager.enqueue('bot-1', async () => {
    events.push('first-start');
    await wait(20);
    events.push('first-end');
  });
  const second = manager.enqueue('bot-1', async () => {
    events.push('second-start');
    events.push('second-end');
  });
  await Promise.all([first, second]);
  assert.deepEqual(events, ['first-start', 'first-end', 'second-start', 'second-end']);
});

test('different bots can be processed independently', async () => {
  const manager = new RuntimeManager();
  const events = [];
  await Promise.all([
    manager.enqueue('bot-a', async () => { await wait(10); events.push('a'); }),
    manager.enqueue('bot-b', async () => { events.push('b'); })
  ]);
  assert.deepEqual(events, ['b', 'a']);
});

test('runtime snapshots can omit logs and return incremental logs', () => {
  const manager = new RuntimeManager();
  manager.states.set('bot-1', {
    status: 'running',
    error: null,
    logs: [
      { id: 1, message: 'one' },
      { id: 2, message: 'two' }
    ],
    startedAt: null,
    expiresAt: null,
    ping: 20,
    lastReportAt: Date.now(),
    cpuPercent: 4,
    memoryRss: 1024
  });
  assert.deepEqual(manager.snapshot('bot-1', { includeLogs: false }).logs, []);
  assert.deepEqual(manager.logsSince('bot-1', 1).map((entry) => entry.id), [2]);
});

test('restricted sessions preserve the original 15-minute deadline', () => {
  const start = '2026-12-30T09:00:00.000Z';
  const now = Date.parse('2026-12-30T09:10:00.000Z');
  assert.equal(restrictedRunRemainingMs(start, now), 5 * 60 * 1000);
  assert.equal(restrictedRunRemainingMs(start, now + 5 * 60 * 1000), 0);
  assert.equal(restrictedRunRemainingMs('invalid', now), 0);
});
