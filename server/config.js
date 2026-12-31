import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDir = path.dirname(fileURLToPath(import.meta.url));
export const rootDir = path.resolve(serverDir, '..');
const envPath = path.join(rootDir, '.env');

if (!process.env.ZHARFORGE_BOT_CHILD && fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const port = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function positiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function enabled(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase());
}

function parseTrustedProxies(value) {
  if (!value || value.trim().toLowerCase() === 'false') return false;
  if (value.trim().toLowerCase() === 'true') return false;
  const entries = value.split(',').map((item) => item.trim()).filter(Boolean);
  return entries.length ? entries : false;
}

export const config = {
  port,
  host: process.env.HOST || '0.0.0.0',
  botChild: process.env.ZHARFORGE_BOT_CHILD === '1',
  trustProxy: parseTrustedProxies(process.env.TRUST_PROXY || ''),
  clientId: process.env.DISCORD_CLIENT_ID || '',
  clientSecret: process.env.DISCORD_CLIENT_SECRET || '',
  redirectUri: process.env.DISCORD_REDIRECT_URI || `http://localhost:${port}/callback`,
  dataDir: path.join(rootDir, 'data'),
  uploadsDir: path.join(rootDir, 'data', 'uploads'),
  distDir: path.join(rootDir, 'dist', 'client'),
  publicOrigin: (process.env.PUBLIC_ORIGIN || `http://localhost:${port}`).replace(/\/+$/, ''),
  sessionDays: 30,
  cookieSecure: enabled(process.env.COOKIE_SECURE, isProduction),
  maxUploadBytes: 10 * 1024 * 1024,
  maxUploadsPerBot: positiveInt(process.env.MAX_UPLOADS_PER_BOT, 100),
  maxUploadBytesPerBot: positiveInt(process.env.MAX_UPLOAD_BYTES_PER_BOT, 100 * 1024 * 1024),
  maxTotalUploadBytes: positiveInt(process.env.MAX_TOTAL_UPLOAD_BYTES, 10 * 1024 * 1024 * 1024),
  allowedDiscordUserIds: (process.env.ALLOWED_DISCORD_USER_IDS || '').split(',').map((value) => value.trim()).filter((value) => /^\d{17,20}$/.test(value)),
  resumeStaggerMs: positiveInt(process.env.RESUME_STAGGER_MS, 1500),
  restrictedMode: enabled(process.env.RESTRICTED_MODE, false),
  restrictedRunMs: 15 * 60 * 1000,
  maxBotProcesses: positiveInt(process.env.MAX_BOT_PROCESSES, 20),
  maxBotProcessesPerUser: positiveInt(process.env.MAX_BOT_PROCESSES_PER_USER, 5),
  botMemoryMb: positiveInt(process.env.BOT_MEMORY_MB, 256),
  maxBotCpuPercent: Math.min(100, positiveInt(process.env.MAX_BOT_CPU_PERCENT, 90)),
  maxConcurrentFlows: positiveInt(process.env.MAX_CONCURRENT_FLOWS, 10),
  maxQueuedFlows: positiveInt(process.env.MAX_QUEUED_FLOWS, 100),
  flowQueueTimeoutMs: positiveInt(process.env.FLOW_QUEUE_TIMEOUT_MS, 30000),
  flowTimeoutMs: positiveInt(process.env.FLOW_TIMEOUT_MS, 30000),
  limits: {
    maxBotsPerUser: positiveInt(process.env.MAX_BOTS_PER_USER, 3),
    maxFlowsPerBot: positiveInt(process.env.MAX_FLOWS_PER_BOT, 100)
  }
};

fs.mkdirSync(config.uploadsDir, { recursive: true });
