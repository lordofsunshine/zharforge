import { useCallback, useEffect, useRef, useState } from 'react';

export const MIN_BUSY_MS = 1500;

export function settleBusy(startedAt, minMs = MIN_BUSY_MS) {
  const remaining = Math.max(0, minMs - (performance.now() - startedAt));
  if (remaining === 0) return Promise.resolve();
  return new Promise((resolve) => {
    window.setTimeout(resolve, remaining);
  });
}

export function useBusy(initialValue = false, minMs = MIN_BUSY_MS) {
  const [busy, setBusy] = useState(initialValue);
  const stateRef = useRef({
    value: initialValue,
    startedAt: 0,
    timer: 0,
    token: 0,
    resolver: null,
    mounted: false
  });

  useEffect(() => {
    const state = stateRef.current;
    state.mounted = true;
    return () => {
      state.mounted = false;
      if (state.timer) window.clearTimeout(state.timer);
      state.timer = 0;
      if (state.resolver) state.resolver(false);
      state.resolver = null;
    };
  }, []);

  const begin = useCallback((value = true) => {
    const state = stateRef.current;
    if (state.value) return false;
    if (state.timer) window.clearTimeout(state.timer);
    state.timer = 0;
    state.token += 1;
    state.value = value;
    state.startedAt = performance.now();
    setBusy(value);
    return true;
  }, []);

  const end = useCallback((next = false) => {
    const state = stateRef.current;
    const token = state.token;
    const remaining = Math.max(0, minMs - (performance.now() - state.startedAt));
    if (state.timer) window.clearTimeout(state.timer);
    if (state.resolver) state.resolver(false);
    state.resolver = null;
    return new Promise((resolve) => {
      state.resolver = resolve;
      state.timer = window.setTimeout(() => {
        state.timer = 0;
        state.resolver = null;
        if (state.token !== token) {
          resolve(false);
          return;
        }
        state.value = false;
        if (state.mounted) setBusy(next);
        resolve(true);
      }, remaining);
    });
  }, [minMs]);

  const reset = useCallback((value = initialValue) => {
    const state = stateRef.current;
    if (state.timer) window.clearTimeout(state.timer);
    state.timer = 0;
    if (state.resolver) state.resolver(false);
    state.resolver = null;
    state.token += 1;
    state.value = value;
    if (state.mounted) setBusy(value);
  }, [initialValue]);

  return [busy, begin, end, reset];
}
