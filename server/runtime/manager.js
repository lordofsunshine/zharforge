import { fork } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildRuntimeConfig,
  clearBotStartedAt,
  getBotRow,
  listDesiredRunningBotIds,
  markBotStarted,
  setBotLastError,
  setDesiredRunning,
  setLastTestGuildId
} from '../bots/repository.js';
import { decryptToken } from '../security.js';
import { config } from '../config.js';
import { recordGuilds, recordMetrics } from '../analytics/repository.js';

const runtimeDir = path.dirname(fileURLToPath(import.meta.url));
const runnerPath = path.join(runtimeDir, 'runner.js');
const MAX_LOGS = 250;
const START_TIMEOUT_MS = 30000;
const STOP_TIMEOUT_MS = 4000;
const MAX_RESTART_ATTEMPTS = 5;

let logSequence = 0;

function pushLog(state, level, message) {
  const text = String(message ?? '').trim();
  if (!text) return;
  const safeLevel = ['info', 'success', 'warn', 'error'].includes(level) ? level : 'info';
  state.logs.push({
    id: logSequence += 1,
    ts: new Date().toISOString(),
    level: safeLevel,
    message: text.slice(0, 2000)
  });
  if (state.logs.length > MAX_LOGS) state.logs.splice(0, state.logs.length - MAX_LOGS);
}

function createState() {
  return {
    status: 'stopped',
    error: null,
    logs: [],
    startedAt: null,
    expiresAt: null,
    ping: null,
    lastReportAt: null,
    cpuPercent: 0,
    memoryRss: 0,
    cpuLimitWindows: 0
  };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isPermanentFailure(message) {
  return /invalid bot token|disallowed gateway intents|stored token could not be decrypted|session was invalidated/i.test(message);
}

export function restrictedRunRemainingMs(startedAt, now = Date.now(), limitMs = 15 * 60 * 1000) {
  const started = Date.parse(startedAt || '');
  if (!Number.isFinite(started)) return 0;
  return Math.max(0, limitMs - (now - started));
}

function childEnvironment() {
  const allowed = ['PATH', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'HOME', 'USERPROFILE'];
  return Object.fromEntries(
    allowed
      .filter((key) => process.env[key])
      .map((key) => [key, process.env[key]])
      .concat([['NODE_ENV', 'production'], ['ZHARFORGE_BOT_CHILD', '1']])
  );
}

export class RuntimeManager {
  constructor() {
    this.processes = new Map();
    this.processOwners = new Map();
    this.states = new Map();
    this.locks = new Map();
    this.runTimers = new Map();
    this.retryTimers = new Map();
    this.retryAttempts = new Map();
  }

  userProcessCount(userId) {
    let count = 0;
    for (const id of this.processes.keys()) {
      if (this.processOwners.get(id) === userId) count += 1;
    }
    return count;
  }

  enqueue(botId, operation) {
    const previous = this.locks.get(botId) || Promise.resolve();
    const current = previous.catch(() => {}).then(operation);
    this.locks.set(botId, current);
    return current.finally(() => {
      if (this.locks.get(botId) === current) this.locks.delete(botId);
    });
  }

  snapshot(botId, { includeLogs = true } = {}) {
    const state = this.states.get(botId);
    if (!state) {
      return {
        status: 'stopped',
        error: null,
        logs: [],
        startedAt: null,
        expiresAt: null,
        ping: null,
        lastReportAt: null,
        cpuPercent: 0,
        memoryRss: 0
      };
    }
    return {
      status: state.status,
      error: state.error,
      logs: includeLogs ? state.logs.map((entry) => ({ ...entry })) : [],
      startedAt: state.startedAt,
      expiresAt: state.expiresAt,
      ping: state.ping,
      lastReportAt: state.lastReportAt,
      cpuPercent: state.cpuPercent || 0,
      memoryRss: state.memoryRss || 0
    };
  }

  logsSince(botId, sinceId = 0, limit = 100) {
    const state = this.states.get(botId);
    if (!state) return [];
    const cursor = Math.max(0, Number.parseInt(sinceId, 10) || 0);
    const count = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 100));
    return state.logs.filter((entry) => entry.id > cursor).slice(-count).map((entry) => ({ ...entry }));
  }


  start(botId, { resume = false } = {}) {
    return this.enqueue(botId, () => {
      if (!resume) {
        this.clearRetryTimer(botId);
        this.retryAttempts.delete(botId);
      }
      return this.startInternal(botId, { resume });
    });
  }

  async startInternal(botId, { resume = false } = {}) {
    const current = this.states.get(botId);
    if (this.processes.has(botId) && current && ['starting', 'running'].includes(current.status)) {
      return this.snapshot(botId);
    }

    const row = getBotRow(botId);
    if (!row) return this.snapshot(botId);
    if (resume && row.desired_running !== 1) return this.snapshot(botId);

    if (!this.processes.has(botId)) {
      const hostLimit = this.processes.size >= config.maxBotProcesses;
      const userLimit = this.userProcessCount(row.user_id) >= config.maxBotProcessesPerUser;
      if (hostLimit || userLimit) {
        const message = hostLimit
          ? `The host has reached its limit of ${config.maxBotProcesses} active bot processes.`
          : `You have reached the limit of ${config.maxBotProcessesPerUser} active bot processes. Stop another bot before starting this one.`;
        const state = current || createState();
        state.status = 'error';
        state.error = message;
        this.states.set(botId, state);
        pushLog(state, 'error', message);
        setBotLastError(botId, message);
        if (!resume) setDesiredRunning(botId, 0);
        else this.scheduleRestart(botId, message);
        return this.snapshot(botId);
      }
    }

    if (!resume) {
      setDesiredRunning(botId, 1);
      clearBotStartedAt(botId);
      row.started_at = null;
      this.retryAttempts.delete(botId);
    }

    if (config.restrictedMode && resume && row.started_at) {
      const remaining = restrictedRunRemainingMs(row.started_at, Date.now(), config.restrictedRunMs);
      if (remaining <= 0) {
        setDesiredRunning(botId, 0);
        clearBotStartedAt(botId);
        const state = current || createState();
        state.status = 'stopped';
        state.error = null;
        state.startedAt = null;
        state.expiresAt = null;
        this.states.set(botId, state);
        pushLog(state, 'warn', 'Restricted mode: the 15-minute test session has expired. Start the bot again to begin a new session.');
        return this.snapshot(botId);
      }
    }

    let token;
    try {
      token = decryptToken(row.token_enc);
    } catch {
      const state = createState();
      state.status = 'error';
      state.error = 'Stored token could not be decrypted. Update the bot token and try again.';
      this.states.set(botId, state);
      pushLog(state, 'error', state.error);
      setDesiredRunning(botId, 0);
      clearBotStartedAt(botId);
      setBotLastError(botId, state.error);
      return this.snapshot(botId);
    }

    const state = current || createState();
    state.status = 'starting';
    state.error = null;
    state.startedAt = resume ? row.started_at || null : null;
    state.expiresAt = null;
    state.ping = null;
    state.lastReportAt = null;
    state.cpuPercent = 0;
    state.memoryRss = 0;
    state.cpuLimitWindows = 0;
    state.logs = state.logs || [];
    this.states.set(botId, state);
    pushLog(state, 'info', 'Starting bot...');

    let child;
    try {
      child = fork(runnerPath, [], {
        env: childEnvironment(),
        execArgv: [`--max-old-space-size=${config.botMemoryMb}`],
        stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
        windowsHide: true
      });
    } catch (error) {
      const message = `Could not launch bot process: ${error?.message || 'unknown error'}`;
      this.markError(botId, state, message);
      this.scheduleRestart(botId, message);
      return this.snapshot(botId);
    }

    this.processes.set(botId, child);
    this.processOwners.set(botId, row.user_id);
    let settled = false;
    let timer;

    const finalize = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
    };

    const failStart = (message) => {
      if (settled) return;
      this.markError(botId, state, message);
      this.scheduleRestart(botId, message);
      finalize();
      try {
        child.kill();
      } catch {
        void 0;
      }
    };

    timer = setTimeout(() => {
      failStart('Bot startup timed out after 30 seconds. Check the connection and try again.');
    }, START_TIMEOUT_MS);

    child.on('message', (message) => {
      if (!message || typeof message !== 'object') return;
      if (message.type === 'log') {
        pushLog(state, message.level, message.message);
        return;
      }
      if (message.type === 'metrics') {
        if (state.status === 'stopping' || state.status === 'stopped') return;
        try {
          recordMetrics(botId, message);
        } catch (error) {
          pushLog(state, 'warn', `Could not save metrics: ${error?.message || 'unknown error'}`);
        }
        state.lastReportAt = Date.now();
        if (Number.isFinite(message.ping) && message.ping >= 0) state.ping = Math.round(message.ping);
        return;
      }
      if (message.type === 'guilds') {
        if (state.status === 'stopping' || state.status === 'stopped') return;
        try {
          recordGuilds(botId, message.guilds);
        } catch (error) {
          pushLog(state, 'warn', `Could not save server list: ${error?.message || 'unknown error'}`);
        }
        return;
      }
      if (message.type === 'resources') {
        state.cpuPercent = Number.isFinite(message.cpuPercent) ? Math.max(0, Math.min(100, message.cpuPercent)) : 0;
        state.memoryRss = Number.isSafeInteger(message.memoryRss) ? Math.max(0, message.memoryRss) : 0;
        state.cpuLimitWindows = state.cpuPercent > config.maxBotCpuPercent ? state.cpuLimitWindows + 1 : 0;
        const memoryLimitBytes = config.botMemoryMb * 1024 * 1024 * 1.5;
        if (state.memoryRss > memoryLimitBytes || state.cpuLimitWindows >= 3) {
          const reason = state.memoryRss > memoryLimitBytes
            ? `memory usage exceeded the ${Math.round(memoryLimitBytes / 1024 / 1024)} MiB host limit`
            : `CPU usage stayed above ${config.maxBotCpuPercent}% for 15 seconds`;
          const failure = `Bot stopped because a resource limit was exceeded: ${reason}.`;
          this.markError(botId, state, failure);
          setDesiredRunning(botId, 0);
          clearBotStartedAt(botId);
          this.clearRunTimer(botId);
          try {
            child.kill();
          } catch {
            void 0;
          }
        }
        return;
      }
      if (message.type === 'ready') {
        if (state.status !== 'starting') return;
        state.status = 'running';
        state.error = null;
        state.startedAt ||= new Date().toISOString();
        state.lastReportAt = Date.now();
        state.ping = null;
        markBotStarted(botId, state.startedAt);
        this.clearRetryTimer(botId);
        this.scheduleRestrictedStop(botId, child, state);
        pushLog(state, 'success', 'Bot is running.');
        finalize();
        return;
      }
      if (message.type === 'test-guild-synced') {
        setLastTestGuildId(botId, String(message.guildId || ''));
        return;
      }
      if (message.type === 'fatal') {
        const text = String(message.message || 'Bot failed to start.');
        if (state.status !== 'stopping' && state.status !== 'stopped') {
          this.markError(botId, state, text);
          this.scheduleRestart(botId, text);
          try {
            child.kill();
          } catch {
            void 0;
          }
        }
        finalize();
      }
    });

    child.stdout?.on('data', (chunk) => {
      const text = String(chunk).trim();
      if (text) pushLog(state, 'info', text);
    });

    child.stderr?.on('data', (chunk) => {
      const text = String(chunk).trim();
      if (text) pushLog(state, 'warn', text);
    });

    child.on('error', (error) => {
      failStart(`Bot process error: ${error?.message || 'unknown error'}`);
    });

    child.on('exit', (code, signal) => {
      if (this.processes.get(botId) === child) {
        this.processes.delete(botId);
        this.processOwners.delete(botId);
      }
      this.clearRunTimer(botId);
      state.ping = null;
      state.lastReportAt = null;
      if (state.status === 'stopping' || state.status === 'stopped') {
        const wasStopping = state.status === 'stopping';
        state.status = 'stopped';
        state.error = null;
        state.startedAt = null;
        state.expiresAt = null;
        if (wasStopping) pushLog(state, 'info', 'Bot stopped.');
        finalize();
        return;
      }
      if (state.status === 'error') {
        finalize();
        return;
      }
      const reason = code !== null && code !== undefined ? `exit code ${code}` : `signal ${signal || 'unknown'}`;
      const messageText = `Bot process stopped unexpectedly (${reason}).`;
      this.markError(botId, state, `${messageText} A restart will be attempted automatically.`);
      this.scheduleRestart(botId, messageText);
      finalize();
    });

    const runtimeConfig = buildRuntimeConfig(row);
    runtimeConfig.token = token;
    runtimeConfig.runtimeLimits = {
      maxConcurrentFlows: config.maxConcurrentFlows,
      maxQueuedFlows: config.maxQueuedFlows,
      flowQueueTimeoutMs: config.flowQueueTimeoutMs,
      flowTimeoutMs: config.flowTimeoutMs
    };

    try {
      child.send({ type: 'init', config: runtimeConfig }, (error) => {
        if (error) failStart(`Could not send configuration to bot process: ${error.message}`);
      });
    } catch (error) {
      failStart(`Could not send configuration to bot process: ${error?.message || 'unknown error'}`);
    }

    return new Promise((resolve) => {
      const check = () => {
        if (settled) {
          resolve(this.snapshot(botId));
          return;
        }
        const activeState = this.states.get(botId);
        if (activeState?.status === 'running' || activeState?.status === 'error') {
          finalize();
          resolve(this.snapshot(botId));
          return;
        }
        setTimeout(check, 25);
      };
      check();
    });
  }

  markError(botId, state, message) {
    if (this.processes.has(botId)) {
      this.processes.delete(botId);
      this.processOwners.delete(botId);
    }
    state.status = 'error';
    state.error = message;
    state.ping = null;
    state.lastReportAt = null;
    setBotLastError(botId, message);
    pushLog(state, 'error', message);
  }

  clearRunTimer(botId) {
    const timer = this.runTimers.get(botId);
    if (timer) clearTimeout(timer);
    this.runTimers.delete(botId);
  }

  clearRetryTimer(botId) {
    const timer = this.retryTimers.get(botId);
    if (timer) clearTimeout(timer);
    this.retryTimers.delete(botId);
  }

  scheduleRestrictedStop(botId, child, state) {
    this.clearRunTimer(botId);
    if (!config.restrictedMode) return;
    const remaining = state.startedAt
      ? restrictedRunRemainingMs(state.startedAt, Date.now(), config.restrictedRunMs)
      : config.restrictedRunMs;
    state.expiresAt = new Date(Date.now() + remaining).toISOString();
    const timer = setTimeout(() => {
      this.enqueue(botId, async () => {
        if (this.processes.get(botId) !== child) return this.snapshot(botId);
        pushLog(state, 'warn', 'Restricted mode: the 15-minute test session ended. Start the bot again to begin a new session.');
        return this.stopInternal(botId, { preserveDesired: false, clearTimer: false });
      }).catch(() => {});
    }, remaining);
    timer.unref?.();
    this.runTimers.set(botId, timer);
  }

  scheduleRestart(botId, message) {
    const row = getBotRow(botId);
    if (!row || row.desired_running !== 1 || isPermanentFailure(message)) {
      setDesiredRunning(botId, 0);
      clearBotStartedAt(botId);
      return;
    }
    if (config.restrictedMode && row.started_at) {
      const started = Date.parse(row.started_at);
      if (!Number.isFinite(started) || Date.now() - started >= config.restrictedRunMs) {
        setDesiredRunning(botId, 0);
        clearBotStartedAt(botId);
        return;
      }
    }
    const attempts = this.retryAttempts.get(botId) || 0;
    if (attempts >= MAX_RESTART_ATTEMPTS) {
      setDesiredRunning(botId, 0);
      clearBotStartedAt(botId);
      pushLog(this.states.get(botId), 'error', 'Automatic restart limit reached. Check the logs and start the bot manually.');
      return;
    }
    this.retryAttempts.set(botId, attempts + 1);
    this.clearRetryTimer(botId);
    const wait = Math.min(60000, 5000 * (2 ** attempts));
    const timer = setTimeout(() => {
      this.retryTimers.delete(botId);
      this.start(botId, { resume: true }).catch(() => {});
    }, wait);
    timer.unref?.();
    this.retryTimers.set(botId, timer);
    pushLog(this.states.get(botId), 'warn', `Automatic restart scheduled in ${Math.round(wait / 1000)} seconds.`);
  }

  stop(botId, options = {}) {
    return this.enqueue(botId, () => this.stopInternal(botId, options));
  }

  async stopInternal(botId, { preserveDesired = false, reason = '', clearTimer = true } = {}) {
    if (!preserveDesired) {
      setDesiredRunning(botId, 0);
      clearBotStartedAt(botId);
    }
    this.clearRetryTimer(botId);
    if (clearTimer) this.clearRunTimer(botId);
    const child = this.processes.get(botId);
    const state = this.states.get(botId);

    if (!child) {
      if (!state) this.states.set(botId, createState());
      else {
        state.status = 'stopped';
        state.error = null;
        state.startedAt = null;
        state.expiresAt = null;
        state.ping = null;
        state.lastReportAt = null;
      }
      return this.snapshot(botId);
    }

    if (state) {
      state.status = 'stopping';
      state.error = null;
      state.ping = null;
      state.lastReportAt = null;
    }

    await new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        try {
          child.kill();
        } catch {
          void 0;
        }
        setTimeout(finish, 500);
      }, STOP_TIMEOUT_MS);
      child.once('exit', finish);
      try {
        child.send({ type: 'shutdown' });
      } catch {
        try {
          child.kill();
        } catch {
          void 0;
        }
      }
    });

    if (this.processes.get(botId) === child) {
      this.processes.delete(botId);
      this.processOwners.delete(botId);
    }
    if (state) {
      state.status = 'stopped';
      state.error = null;
      if (!preserveDesired) state.startedAt = null;
      state.expiresAt = null;
      state.ping = null;
      state.lastReportAt = null;
      if (reason) pushLog(state, 'warn', reason);
      else pushLog(state, 'info', 'Bot stopped.');
    }
    return this.snapshot(botId);
  }

  restartInternal(botId) {
    return (async () => {
      await this.stopInternal(botId, { preserveDesired: true });
      return this.startInternal(botId, { resume: true });
    })();
  }

  restart(botId) {
    return this.enqueue(botId, () => this.restartInternal(botId));
  }

  withBotLock(botId, operation) {
    return this.enqueue(botId, () => operation({
      stop: () => this.stopInternal(botId),
      stopPreservingDesired: () => this.stopInternal(botId, { preserveDesired: true }),
      resumeDesired: () => this.startInternal(botId, { resume: true })
    }));
  }

  async resumeAll() {
    const ids = listDesiredRunningBotIds();
    let first = true;
    for (const id of ids) {
      if (!first && config.resumeStaggerMs > 0) await delay(config.resumeStaggerMs);
      first = false;
      const row = getBotRow(id);
      if (!row || row.desired_running !== 1) continue;
      await this.start(id, { resume: true }).catch(() => {});
    }
  }

  async stopAll({ preserveDesired = true } = {}) {
    const ids = [...new Set([
      ...this.processes.keys(),
      ...this.locks.keys(),
      ...this.runTimers.keys(),
      ...this.retryTimers.keys()
    ])];
    await Promise.all(ids.map((id) => this.enqueue(id, () => this.stopInternal(id, { preserveDesired })).catch(() => {})));
  }

  forget(botId) {
    this.clearRunTimer(botId);
    this.clearRetryTimer(botId);
    this.retryAttempts.delete(botId);
    this.states.delete(botId);
    this.processOwners.delete(botId);
  }
}

export const runtimeManager = new RuntimeManager();
