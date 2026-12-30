export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENTS = 5;
export const MAX_BUTTONS = 5;

export const BUTTON_STYLES = [
  { value: 'primary', label: 'Primary' },
  { value: 'secondary', label: 'Secondary' },
  { value: 'success', label: 'Success' },
  { value: 'danger', label: 'Danger' },
  { value: 'link', label: 'Link' }
];

export const BUTTON_ACTION_OPTIONS = [
  { value: 'reply', label: 'Reply with text' },
  { value: 'add_role', label: 'Add role to user' },
  { value: 'remove_role', label: 'Remove role from user' },
  { value: 'kick_member', label: 'Kick user' },
  { value: 'ban_member', label: 'Ban user' }
];

export const BUTTON_ACTION_LABELS = {
  reply: 'Reply',
  add_role: 'Add role',
  remove_role: 'Remove role',
  kick_member: 'Kick',
  ban_member: 'Ban'
};

export const BAN_DELETE_OPTIONS = [
  { value: 0, label: "Don't delete any messages" },
  { value: 3600, label: 'Last hour' },
  { value: 21600, label: 'Last 6 hours' },
  { value: 43200, label: 'Last 12 hours' },
  { value: 86400, label: 'Last 24 hours' },
  { value: 259200, label: 'Last 3 days' },
  { value: 604800, label: 'Last 7 days' }
];

export const VARIABLES = [
  { token: '{user}', label: 'User mention' },
  { token: '{username}', label: 'Username' },
  { token: '{displayName}', label: 'Display name' },
  { token: '{server}', label: 'Server name' },
  { token: '{memberCount}', label: 'Member count' },
  { token: '{channel}', label: 'Channel mention' },
  { token: '{bot}', label: 'Bot name' }
];

export const EMOJI_PRESETS = ['👍', '🔥', '❤️', '🎉', '👀', '✅', '😂', '🤖'];

export const TRIGGER_OPTIONS = [
  { type: 'command', label: 'Slash command', hint: 'Runs when someone uses /command' },
  { type: 'keyword', label: 'Keyword', hint: 'Replies when a message matches' },
  { type: 'welcome', label: 'Welcome', hint: 'Greets new server members' }
];

export const ACTION_OPTIONS = [
  { type: 'send_message', label: 'Send message', hint: 'Text, embed, files, and buttons' },
  { type: 'add_reaction', label: 'Add reaction', hint: 'React with an emoji' },
  { type: 'add_role', label: 'Add role', hint: 'Give a role by ID' },
  { type: 'remove_role', label: 'Remove role', hint: 'Take a role by ID' },
  { type: 'kick_member', label: 'Kick member', hint: 'Remove the user from the server' },
  { type: 'ban_member', label: 'Ban member', hint: 'Ban the user and delete recent messages' }
];

export const STATUS_OPTIONS = [
  { value: 'online', label: 'Online' },
  { value: 'idle', label: 'Idle' },
  { value: 'dnd', label: 'Do Not Disturb' },
  { value: 'invisible', label: 'Invisible' }
];

export const ACTIVITY_OPTIONS = [
  { value: 'Playing', label: 'Playing' },
  { value: 'Watching', label: 'Watching' },
  { value: 'Listening', label: 'Listening to' },
  { value: 'Competing', label: 'Competing in' }
];

export const MATCH_OPTIONS = [
  { value: 'contains', label: 'Message contains the keyword' },
  { value: 'exact', label: 'Message equals the keyword' },
  { value: 'starts_with', label: 'Message starts with the keyword' }
];

export function makeId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptyFlow(type, existingFlows = []) {
  const names = new Set(existingFlows.map((flow) => flow.name));
  const commands = new Set(
    existingFlows
      .filter((flow) => flow.trigger.type === 'command')
      .map((flow) => flow.trigger.command.name)
  );

  let baseName = 'Slash command';
  if (type === 'keyword') baseName = 'Keyword reply';
  if (type === 'welcome') baseName = 'Welcome message';
  let name = baseName;
  let counter = 2;
  while (names.has(name)) {
    name = `${baseName} ${counter}`;
    counter += 1;
  }

  let trigger;
  let content;
  if (type === 'keyword') {
    trigger = { type: 'keyword', keyword: { text: 'hello', match: 'contains', caseSensitive: false, ignoreBots: true } };
    content = 'Hey {user}! 👋';
  } else if (type === 'welcome') {
    trigger = { type: 'welcome' };
    content = 'Welcome to {server}, {user}! 🎉';
  } else {
    let commandName = 'hello';
    counter = 2;
    while (commands.has(commandName)) {
      commandName = `hello-${counter}`;
      counter += 1;
    }
    trigger = { type: 'command', command: { name: commandName, description: 'Say hello to the bot' } };
    content = 'Hey {user}! 👋';
  }

  return {
    id: makeId(),
    name,
    enabled: true,
    cooldown: 0,
    trigger,
    actions: [
      {
        id: makeId(),
        type: 'send_message',
        destination: 'current',
        channelId: '',
        content,
        embed: { enabled: false, title: '', description: '', color: '#ff3b3f', footer: '', imageUrl: '' },
        attachments: [],
        buttons: []
      }
    ]
  };
}

export function createButton() {
  return {
    id: makeId(),
    label: '',
    style: 'primary',
    url: '',
    action: 'reply',
    roleId: '',
    reason: '',
    deleteMessageSeconds: 0,
    response: '',
    ephemeral: true
  };
}

export function createAction(type) {
  const id = makeId();
  if (type === 'add_reaction') {
    return { id, type, emoji: '👍' };
  }
  if (type === 'add_role' || type === 'remove_role') {
    return { id, type, roleId: '' };
  }
  if (type === 'kick_member') {
    return { id, type, reason: '' };
  }
  if (type === 'ban_member') {
    return { id, type, reason: '', deleteMessageSeconds: 0 };
  }
  return {
    id,
    type: 'send_message',
    destination: 'current',
    channelId: '',
    content: '',
    embed: { enabled: false, title: '', description: '', color: '#ff3b3f', footer: '', imageUrl: '' },
    attachments: [],
    buttons: []
  };
}
