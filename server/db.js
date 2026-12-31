import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

const db = new DatabaseSync(path.join(config.dataDir, 'app.db'));

db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    global_name TEXT,
    avatar TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bots (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    token_enc TEXT NOT NULL,
    token_hint TEXT NOT NULL,
    token_fingerprint TEXT NOT NULL UNIQUE,
    application_id TEXT NOT NULL,
    bot_username TEXT NOT NULL,
    bot_avatar TEXT,
    settings_json TEXT NOT NULL,
    flows_json TEXT NOT NULL,
    desired_running INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    started_at TEXT,
    version INTEGER NOT NULL DEFAULT 0,
    last_test_guild_id TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_bots_user ON bots(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

  CREATE TABLE IF NOT EXISTS uploads (
    id TEXT PRIMARY KEY,
    bot_id TEXT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    mime TEXT NOT NULL,
    size INTEGER NOT NULL,
    storage_name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_uploads_bot ON uploads(bot_id);

  CREATE TABLE IF NOT EXISTS bot_metrics (
    bot_id TEXT PRIMARY KEY REFERENCES bots(id) ON DELETE CASCADE,
    uptime_seconds INTEGER NOT NULL DEFAULT 0,
    ping_samples INTEGER NOT NULL DEFAULT 0,
    ping_sum INTEGER NOT NULL DEFAULT 0,
    commands_total INTEGER NOT NULL DEFAULT 0,
    commands_json TEXT NOT NULL DEFAULT '{}',
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bot_metric_hours (
    bot_id TEXT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    hour INTEGER NOT NULL,
    uptime_seconds INTEGER NOT NULL DEFAULT 0,
    ping_samples INTEGER NOT NULL DEFAULT 0,
    ping_sum INTEGER NOT NULL DEFAULT 0,
    commands INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (bot_id, hour)
  );

  CREATE INDEX IF NOT EXISTS idx_metric_hours_hour ON bot_metric_hours(hour);

  CREATE TABLE IF NOT EXISTS bot_storage (
    bot_id TEXT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    scope TEXT NOT NULL,
    scope_id TEXT NOT NULL,
    var_key TEXT NOT NULL,
    value_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (bot_id, scope, scope_id, var_key)
  );

  CREATE TABLE IF NOT EXISTS bot_tasks (
    id TEXT PRIMARY KEY,
    bot_id TEXT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    due_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_bot_tasks_due ON bot_tasks(bot_id, due_at);

  CREATE TABLE IF NOT EXISTS bot_guilds (
    bot_id TEXT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    guild_id TEXT NOT NULL,
    name TEXT NOT NULL,
    icon TEXT,
    member_count INTEGER NOT NULL DEFAULT 0,
    joined_at INTEGER,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (bot_id, guild_id)
  );
`);

export default db;

const botColumns = new Set(db.prepare('PRAGMA table_info(bots)').all().map((column) => column.name));
if (!botColumns.has('version')) {
  db.exec('ALTER TABLE bots ADD COLUMN version INTEGER NOT NULL DEFAULT 0');
}
if (!botColumns.has('last_test_guild_id')) {
  db.exec("ALTER TABLE bots ADD COLUMN last_test_guild_id TEXT NOT NULL DEFAULT ''");
}
