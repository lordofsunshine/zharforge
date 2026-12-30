import { TokenError } from '../errors.js';

const REQUEST_TIMEOUT_MS = 12000;

function messageForStatus(status) {
  if (status === 401) return 'Invalid bot token. Copy the token again from the Discord Developer Portal.';
  if (status === 403) return 'Discord rejected this bot token or the application is not available.';
  if (status === 429) return 'Discord rate-limited token verification. Try again shortly.';
  return `Discord could not verify this bot token (HTTP ${status}). Try again.`;
}

export async function verifyBotToken(rawToken) {
  const token = typeof rawToken === 'string' ? rawToken.trim().replace(/^Bot\s+/i, '') : '';
  if (!token) throw new TokenError('Bot token is required.');
  if (token.length > 300) {
    throw new TokenError('That does not look like a Discord bot token. Paste the full token from the Bot tab.');
  }

  let response;
  try {
    response = await fetch('https://discord.com/api/v10/users/@me', {
      headers: { Authorization: `Bot ${token}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new TokenError('Discord did not respond in time while verifying this token. Try again.');
    }
    throw new TokenError('Could not reach Discord while verifying this token. Check the connection and try again.');
  }

  if (!response.ok) throw new TokenError(messageForStatus(response.status));
  const user = await response.json().catch(() => null);
  if (!user?.id || !user?.username || !user.bot) {
    throw new TokenError('Discord did not return valid bot account details for this token.');
  }

  return {
    applicationId: user.id,
    username: user.username,
    avatar: user.avatar
  };
}
