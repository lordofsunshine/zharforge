import test from 'node:test';
import assert from 'node:assert/strict';
import { createLimiter } from '../server/runtime/limiter.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('limiter keeps active work within the configured concurrency', async () => {
  const limiter = createLimiter({ concurrency: 2, maxQueue: 5 });
  const releases = await Promise.all([limiter.acquire(), limiter.acquire()]);
  assert.deepEqual(limiter.getStats(), { active: 2, queued: 0 });
  releases.forEach((release) => release());
  assert.deepEqual(limiter.getStats(), { active: 0, queued: 0 });
});

test('limiter rejects work when its queue is full', async () => {
  const limiter = createLimiter({ concurrency: 1, maxQueue: 1, queueTimeoutMs: 1000 });
  const release = await limiter.acquire();
  const queued = limiter.acquire();
  await assert.rejects(limiter.acquire(), /queue is full/);
  release();
  const releaseQueued = await queued;
  releaseQueued();
});

test('limiter removes work that waited past its queue timeout', async () => {
  const limiter = createLimiter({ concurrency: 1, maxQueue: 2, queueTimeoutMs: 10 });
  const release = await limiter.acquire();
  await assert.rejects(limiter.acquire(), /waited too long/);
  assert.deepEqual(limiter.getStats(), { active: 1, queued: 0 });
  release();
  await wait(1);
  assert.deepEqual(limiter.getStats(), { active: 0, queued: 0 });
});
