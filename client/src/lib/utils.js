export function cx(...values) {
  return values.filter(Boolean).join(' ');
}

function defaultAvatarIndex(id) {
  try {
    return Number((BigInt(id) >> 22n) % 6n);
  } catch {
    return 0;
  }
}

export function userAvatarUrl(user, size = 128) {
  if (!user) return '';
  if (user.avatar) {
    const extension = user.avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${extension}?size=${size}`;
  }
  return `https://cdn.discordapp.com/embed/avatars/${defaultAvatarIndex(user.id)}.png`;
}

export function botAvatarUrl(bot, size = 128) {
  if (!bot) return '';
  if (bot.botAvatar) {
    const extension = bot.botAvatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${bot.applicationId}/${bot.botAvatar}.${extension}?size=${size}`;
  }
  return `https://cdn.discordapp.com/embed/avatars/${defaultAvatarIndex(bot.applicationId)}.png`;
}

export function displayName(user) {
  if (!user) return '';
  return user.globalName || user.username;
}

export function timeAgo(value) {
  if (!value) return 'never';
  const diff = Date.now() - new Date(value).getTime();
  if (Number.isNaN(diff)) return 'unknown';
  const seconds = Math.max(0, Math.floor(diff / 1000));
  if (seconds < 10) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(value < 10240 ? 1 : 0)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

export function formatClock(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--:--:--';
  return date.toLocaleTimeString('en-GB', { hour12: false });
}

export function triggerSummary(flow) {
  const trigger = flow?.trigger;
  if (!trigger) return '';
  if (trigger.type === 'command') return `/${trigger.command?.name || 'command'}`;
  if (trigger.type === 'keyword') {
    const text = trigger.keyword?.text || '';
    return text.length > 22 ? `"${text.slice(0, 22)}…"` : `"${text}"`;
  }
  if (trigger.type === 'welcome') return 'New member joins';
  if (trigger.type === 'leave') return 'Member leaves the server';
  if (trigger.type === 'reaction') {
    const emoji = trigger.reaction?.emoji || 'any emoji';
    if (trigger.reaction?.action === 'add') return `Reaction added: ${emoji}`;
    if (trigger.reaction?.action === 'remove') return `Reaction removed: ${emoji}`;
    return `Reaction: ${emoji}`;
  }
  if (trigger.type === 'button') return trigger.button?.customId ? `ID ${trigger.button.customId}` : 'Any button';
  if (trigger.type === 'select') return trigger.select?.customId ? `ID ${trigger.select.customId}` : 'Any select menu';
  if (trigger.type === 'modal') return trigger.modal?.customId ? `ID ${trigger.modal.customId}` : 'Any modal';
  if (trigger.type === 'role') {
    const action = trigger.role?.action === 'add' ? 'Role added' : trigger.role?.action === 'remove' ? 'Role removed' : 'Role changed';
    return trigger.role?.roleId ? `${action}: ${trigger.role.roleId}` : action;
  }
  if (trigger.type === 'thread') return 'New thread created';
  if (trigger.type === 'voice') {
    const action = trigger.voice?.action === 'leave' ? 'Voice leave' : trigger.voice?.action === 'move' ? 'Voice move' : trigger.voice?.action === 'both' ? 'Voice join or leave' : 'Voice join';
    return trigger.voice?.channelId ? `${action}: ${trigger.voice.channelId}` : action;
  }
  return '';
}

export function fileKind(mime = '', filename = '') {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.includes('pdf') || /\.pdf$/i.test(filename)) return 'pdf';
  if (mime.includes('zip') || /\.(zip|rar|7z)$/i.test(filename)) return 'archive';
  return 'file';
}
