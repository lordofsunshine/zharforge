export function createLimiter({ concurrency = 10, maxQueue = 100, queueTimeoutMs = 30000 } = {}) {
  const limit = Math.max(1, Math.floor(concurrency));
  const queueLimit = Math.max(0, Math.floor(maxQueue));
  const waitTimeout = Math.max(1, Math.floor(queueTimeoutMs));
  const waiting = [];
  let active = 0;

  function createRelease() {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      active = Math.max(0, active - 1);
      while (waiting.length) {
        const next = waiting.shift();
        if (!next.pending) continue;
        next.pending = false;
        clearTimeout(next.timer);
        active += 1;
        next.resolve(createRelease());
        break;
      }
    };
  }

  function acquire() {
    if (active < limit) {
      active += 1;
      return Promise.resolve(createRelease());
    }
    if (waiting.length >= queueLimit) {
      return Promise.reject(new Error('The flow queue is full. Try again in a moment.'));
    }

    return new Promise((resolve, reject) => {
      const entry = { pending: true, resolve, timer: null };
      entry.timer = setTimeout(() => {
        if (!entry.pending) return;
        entry.pending = false;
        const index = waiting.indexOf(entry);
        if (index >= 0) waiting.splice(index, 1);
        reject(new Error('The flow waited too long for an execution slot. Try again in a moment.'));
      }, waitTimeout);
      waiting.push(entry);
    });
  }

  return {
    acquire,
    getStats() {
      return { active, queued: waiting.length };
    }
  };
}
