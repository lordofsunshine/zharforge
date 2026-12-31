import crypto from 'node:crypto';
import { config } from './config.js';
import db from './db.js';
import { hashSession, randomToken, safeEqual } from './security.js';

const SESSION_COOKIE = 'rf_session';
const STATE_COOKIE = 'rf_oauth_state';
const PKCE_COOKIE = 'rf_oauth_verifier';
const SESSION_MS = config.sessionDays * 24 * 60 * 60 * 1000;
const OAUTH_TIMEOUT_MS = 12000;

const findUserBySessionStmt = db.prepare(`
  SELECT users.* FROM sessions
  JOIN users ON users.id = sessions.user_id
  WHERE sessions.id_hash = ? AND sessions.expires_at > ?
`);
const deleteExpiredSessionsStmt = db.prepare('DELETE FROM sessions WHERE expires_at < ?');
const insertSessionStmt = db.prepare(
  'INSERT INTO sessions (id_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
);
const deleteSessionStmt = db.prepare('DELETE FROM sessions WHERE id_hash = ?');
const upsertUserStmt = db.prepare(`
  INSERT INTO users (id, username, global_name, avatar, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    username = excluded.username,
    global_name = excluded.global_name,
    avatar = excluded.avatar,
    updated_at = excluded.updated_at
`);

function publicUser(row) {
  return {
    id: row.id,
    username: row.username,
    globalName: row.global_name || null,
    avatar: row.avatar || null
  };
}

function sessionCookieOptions(maxAgeSeconds) {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    maxAge: maxAgeSeconds
  };
}

function findUserBySession(token) {
  if (!token) return null;
  return findUserBySessionStmt.get(hashSession(token), Date.now()) || null;
}

export function sessionKeyForToken(token) {
  if (!token) return null;
  const row = findUserBySession(token);
  if (!row) return null;
  if (config.allowedDiscordUserIds.length > 0 && !config.allowedDiscordUserIds.includes(row.id)) return null;
  return hashSession(token);
}

function createSession(userId) {
  const token = randomToken(32);
  const now = Date.now();
  deleteExpiredSessionsStmt.run(now);
  insertSessionStmt.run(hashSession(token), userId, now + SESSION_MS, now);
  return token;
}

function parseQueryString(value) {
  return typeof value === 'string' ? value : '';
}

async function exchangeCode(code, verifier) {
  const response = await fetch('https://discord.com/api/v10/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: 'authorization_code',
      code,
      redirect_uri: config.redirectUri,
      code_verifier: verifier
    }),
    signal: AbortSignal.timeout(OAUTH_TIMEOUT_MS)
  });
  if (!response.ok) {
    throw new Error(`Token exchange returned ${response.status}`);
  }
  const data = await response.json();
  if (!data?.access_token) {
    throw new Error('Token exchange returned no access token');
  }
  return data.access_token;
}

async function fetchDiscordUser(accessToken) {
  const response = await fetch('https://discord.com/api/v10/users/@me', {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(OAUTH_TIMEOUT_MS)
  });
  if (!response.ok) {
    throw new Error(`User lookup returned ${response.status}`);
  }
  const user = await response.json();
  if (!user?.id || !user?.username) {
    throw new Error('Discord returned an incomplete user profile');
  }
  return user;
}

export async function requireAuth(request, reply) {
  const token = request.cookies?.[SESSION_COOKIE];
  const row = findUserBySession(token);
  if (!row || (config.allowedDiscordUserIds.length > 0 && !config.allowedDiscordUserIds.includes(row.id))) {
    if (token) deleteSessionStmt.run(hashSession(token));
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.code(401).send({ error: 'Not authenticated.' });
  }
  request.user = publicUser(row);
  request.sessionToken = token;
}

export async function authRoutes(app) {
  app.get('/api/auth/login', {
    config: { rateLimit: { max: 20, timeWindow: '10 minutes' } }
  }, async (request, reply) => {
    if (!config.clientId || !config.clientSecret) {
      return reply.redirect('/?auth_error=oauth_not_configured');
    }
    const state = randomToken(24);
    const verifier = randomToken(48);
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    reply.setCookie(STATE_COOKIE, state, sessionCookieOptions(600));
    reply.setCookie(PKCE_COOKIE, verifier, sessionCookieOptions(600));
    const params = new URLSearchParams({
      client_id: config.clientId,
      response_type: 'code',
      redirect_uri: config.redirectUri,
      scope: 'identify',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256'
    });
    return reply.redirect(`https://discord.com/oauth2/authorize?${params.toString()}`);
  });

  app.get('/callback', {
    config: { rateLimit: { max: 30, timeWindow: '10 minutes' } }
  }, async (request, reply) => {
    const stateCookie = request.cookies?.[STATE_COOKIE];
    const verifier = request.cookies?.[PKCE_COOKIE];
    reply.clearCookie(STATE_COOKIE, { path: '/' });
    reply.clearCookie(PKCE_COOKIE, { path: '/' });

    const query = request.query && typeof request.query === 'object' ? request.query : {};
    if (query.error) {
      return reply.redirect('/?auth_error=cancelled');
    }
    const code = parseQueryString(query.code);
    const state = parseQueryString(query.state);
    if (!code || !state || !stateCookie || !verifier || !safeEqual(state, stateCookie)) {
      return reply.redirect('/?auth_error=state_mismatch');
    }

    try {
      const accessToken = await exchangeCode(code, verifier);
      const discordUser = await fetchDiscordUser(accessToken);
      if (config.allowedDiscordUserIds.length > 0 && !config.allowedDiscordUserIds.includes(String(discordUser.id))) {
        return reply.redirect('/?auth_error=access_denied');
      }
      const now = new Date().toISOString();
      upsertUserStmt.run(
        String(discordUser.id),
        String(discordUser.username),
        discordUser.global_name ? String(discordUser.global_name) : null,
        discordUser.avatar ? String(discordUser.avatar) : null,
        now,
        now
      );
      const sessionToken = createSession(String(discordUser.id));
      reply.setCookie(SESSION_COOKIE, sessionToken, sessionCookieOptions(Math.floor(SESSION_MS / 1000)));
      return reply.redirect('/app');
    } catch (error) {
      console.error(`Discord OAuth failed: ${error?.message || 'unknown error'}`);
      return reply.redirect('/?auth_error=oauth_failed');
    }
  });

  app.post('/api/auth/logout', async (request, reply) => {
    const token = request.cookies?.[SESSION_COOKIE];
    if (token) {
      deleteSessionStmt.run(hashSession(token));
    }
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/api/auth/me', { preHandler: requireAuth }, async (request) => ({
    user: request.user
  }));
}
