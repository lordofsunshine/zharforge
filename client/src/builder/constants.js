export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENTS = 5;
export const MAX_BUTTONS = 5;
export const MAX_SELECT_OPTIONS = 25;
export const MAX_POLL_ANSWERS = 10;
export const MAX_MODAL_FIELDS = 5;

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
  { token: '{bot}', label: 'Bot name' },
  { token: '{xp}', label: 'User XP' },
  { token: '{level}', label: 'User level' },
  { token: '{balance}', label: 'User balance' },
  { token: '{values}', label: 'Selected values' }
];

export const EXTRA_VARIABLES = [
  { token: '{userVar:key}', label: 'User variable' },
  { token: '{serverVar:key}', label: 'Server variable' },
  { token: '{role}', label: 'Role mention' },
  { token: '{roleName}', label: 'Role name' },
  { token: '{voiceChannel}', label: 'Voice channel' },
  { token: '{modal.fieldId}', label: 'Modal field value' }
];

export const EMOJI_PRESETS = ['👍', '🔥', '❤️', '🎉', '👀', '✅', '😂', '🤖'];

export const TRIGGER_GROUPS = [
  { id: 'basics', label: 'Messages and commands', types: ['command', 'keyword', 'welcome', 'leave'] },
  { id: 'components', label: 'Components', types: ['reaction', 'button', 'select', 'modal'] },
  { id: 'server', label: 'Server activity', types: ['role', 'thread', 'voice'] }
];

export const TRIGGER_OPTIONS = [
  { type: 'command', label: 'Slash command', hint: 'Runs when someone uses /command' },
  { type: 'keyword', label: 'Keyword', hint: 'Replies when a message matches' },
  { type: 'welcome', label: 'Welcome', hint: 'Greets new server members' },
  { type: 'leave', label: 'Member leave', hint: 'Runs when a member leaves' },
  { type: 'reaction', label: 'Reaction', hint: 'Runs on message reactions' },
  { type: 'button', label: 'Button click', hint: 'Runs when a button is clicked' },
  { type: 'select', label: 'Select menu', hint: 'Runs when an option is chosen' },
  { type: 'modal', label: 'Modal submit', hint: 'Runs when a form is submitted' },
  { type: 'role', label: 'Role change', hint: 'Runs when member roles change' },
  { type: 'thread', label: 'Thread created', hint: 'Runs when a thread is created' },
  { type: 'voice', label: 'Voice state', hint: 'Join, leave, or move in voice' }
];

export const ACTION_GROUPS = [
  {
    id: 'common',
    label: 'Common actions',
    types: ['send_message', 'add_reaction', 'add_role', 'remove_role', 'kick_member', 'ban_member']
  },
  {
    id: 'more',
    label: 'More actions',
    types: [
      'set_variable',
      'add_xp',
      'add_balance',
      'temp_role',
      'timeout_member',
      'temp_channel',
      'send_poll',
      'start_giveaway',
      'send_suggestion',
      'show_modal'
    ]
  }
];

export const ACTION_OPTIONS = [
  { type: 'send_message', label: 'Send message', hint: 'Text, embed, files, buttons, select menus' },
  { type: 'add_reaction', label: 'Add reaction', hint: 'React with an emoji' },
  { type: 'add_role', label: 'Add role', hint: 'Give a role by ID' },
  { type: 'remove_role', label: 'Remove role', hint: 'Take a role by ID' },
  { type: 'kick_member', label: 'Kick member', hint: 'Remove the user from the server' },
  { type: 'ban_member', label: 'Ban member', hint: 'Ban the user and delete recent messages' },
  { type: 'set_variable', label: 'Set variable', hint: 'Store text or counters per user or server' },
  { type: 'add_xp', label: 'Add XP', hint: 'Give XP and update level' },
  { type: 'add_balance', label: 'Add balance', hint: 'Change a user balance' },
  { type: 'temp_role', label: 'Temporary role', hint: 'Add a role and remove it after a delay' },
  { type: 'timeout_member', label: 'Timeout member', hint: 'Mute a member for a set time' },
  { type: 'temp_channel', label: 'Temporary channel', hint: 'Create a channel and delete it later' },
  { type: 'send_poll', label: 'Send poll', hint: 'Post a native Discord poll' },
  { type: 'start_giveaway', label: 'Start giveaway', hint: 'Post a giveaway with an entry button' },
  { type: 'send_suggestion', label: 'Send suggestion', hint: 'Post an upvote and downvote card' },
  { type: 'show_modal', label: 'Show modal', hint: 'Open a popup form for user input' }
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

export function makeId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const TRIGGER_NAMES = {
  command: 'Slash command',
  keyword: 'Keyword reply',
  welcome: 'Welcome message',
  leave: 'Member leave',
  reaction: 'Reaction flow',
  button: 'Button flow',
  select: 'Select menu flow',
  modal: 'Modal flow',
  role: 'Role change flow',
  thread: 'Thread flow',
  voice: 'Voice flow'
};

const TRIGGER_CONTENT = {
  command: 'Hey {user}! 👋',
  keyword: 'Hey {user}! 👋',
  welcome: 'Welcome to {server}, {user}! 🎉',
  leave: 'Goodbye, {user}.',
  reaction: 'Hey {user}!',
  button: 'Button clicked, {user}!',
  select: 'You chose {values}.',
  modal: 'Thanks, {user}!',
  role: 'Role {roleName} changed for {user}.',
  thread: 'New thread {channel} was created.',
  voice: 'Voice update: {user} is now in {voiceChannel}.'
};

export function createTrigger(type, usedCommandNames = []) {
  if (type === 'keyword') {
    return { type: 'keyword', keyword: { text: 'hello', match: 'contains', caseSensitive: false, ignoreBots: true } };
  }
  if (type === 'welcome' || type === 'leave' || type === 'thread') {
    return { type };
  }
  if (type === 'reaction') {
    return { type: 'reaction', reaction: { emoji: '⭐', action: 'both', ignoreBots: true } };
  }
  if (type === 'button') {
    return { type: 'button', button: { customId: '' } };
  }
  if (type === 'select') {
    return { type: 'select', select: { customId: '' } };
  }
  if (type === 'modal') {
    return { type: 'modal', modal: { customId: '' } };
  }
  if (type === 'role') {
    return { type: 'role', role: { action: 'both', roleId: '' } };
  }
  if (type === 'voice') {
    return { type: 'voice', voice: { action: 'join', channelId: '' } };
  }
  let index = 1;
  let name = 'hello';
  while (usedCommandNames.includes(name)) {
    index += 1;
    name = `hello-${index}`;
  }
  return { type: 'command', command: { name, description: 'Say hello to the bot' } };
}

export function createEmptyFlow(type, existingFlows = []) {
  const names = new Set(existingFlows.map((flow) => flow.name));
  const commands = existingFlows
    .filter((flow) => flow.trigger.type === 'command')
    .map((flow) => flow.trigger.command.name);
  const baseName = TRIGGER_NAMES[type] || 'Flow';
  let name = baseName;
  let counter = 2;
  while (names.has(name)) {
    name = `${baseName} ${counter}`;
    counter += 1;
  }
  return {
    id: makeId(),
    name,
    enabled: true,
    cooldown: 0,
    trigger: createTrigger(type, commands),
    actions: [
      {
        id: makeId(),
        type: 'send_message',
        destination: 'current',
        channelId: '',
        content: TRIGGER_CONTENT[type] || 'Hey {user}! 👋',
        embed: { enabled: false, title: '', description: '', color: '#ff3b3f', footer: '', imageUrl: '' },
        attachments: [],
        buttons: [],
        select: { enabled: false, placeholder: '', minValues: 1, maxValues: 1, options: [] }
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
    targetUserId: '',
    requiredRoleId: '',
    response: '',
    ephemeral: true
  };
}

export function createSelectOption(label = '') {
  return { label, value: '', description: '' };
}

export function createModalField(existingFields = []) {
  const used = new Set((existingFields || []).map((field) => field.id));
  let index = (existingFields?.length || 0) + 1;
  let id = `field${index}`;
  while (used.has(id)) {
    index += 1;
    id = `field${index}`;
  }
  return { id, label: '', style: 'short', placeholder: '', required: true, maxLength: 0 };
}

export function createAction(type) {
  const id = makeId();
  if (type === 'add_reaction') {
    return { id, type, emoji: '👍' };
  }
  if (type === 'add_role' || type === 'remove_role') {
    return { id, type, roleId: '', targetUserId: '', requiredRoleId: '' };
  }
  if (type === 'kick_member') {
    return { id, type, reason: '', targetUserId: '', requiredRoleId: '' };
  }
  if (type === 'ban_member') {
    return { id, type, reason: '', deleteMessageSeconds: 0, targetUserId: '', requiredRoleId: '' };
  }
  if (type === 'set_variable') {
    return { id, type, scope: 'user', key: 'points', operation: 'set', value: '' };
  }
  if (type === 'add_xp') {
    return { id, type, amount: 10 };
  }
  if (type === 'add_balance') {
    return { id, type, amount: 10 };
  }
  if (type === 'temp_role') {
    return { id, type, roleId: '', durationMinutes: 60, targetUserId: '', requiredRoleId: '' };
  }
  if (type === 'timeout_member') {
    return { id, type, durationMinutes: 10, reason: '', targetUserId: '', requiredRoleId: '' };
  }
  if (type === 'temp_channel') {
    return { id, type, name: 'temp-{username}', kind: 'text', private: false, durationMinutes: 60 };
  }
  if (type === 'send_poll') {
    return {
      id,
      type,
      destination: 'current',
      channelId: '',
      question: '',
      answers: ['Yes', 'No'],
      durationHours: 24,
      allowMultiselect: false
    };
  }
  if (type === 'start_giveaway') {
    return {
      id,
      type,
      destination: 'current',
      channelId: '',
      prize: '',
      description: '',
      durationMinutes: 60,
      winners: 1
    };
  }
  if (type === 'send_suggestion') {
    return { id, type, destination: 'current', channelId: '', text: '' };
  }
  if (type === 'show_modal') {
    return {
      id,
      type,
      title: '',
      customId: '',
      fields: [createModalField([])]
    };
  }
  return {
    id,
    type: 'send_message',
    destination: 'current',
    channelId: '',
    content: '',
    embed: { enabled: false, title: '', description: '', color: '#ff3b3f', footer: '', imageUrl: '' },
    attachments: [],
    buttons: [],
    select: { enabled: false, placeholder: '', minValues: 1, maxValues: 1, options: [] }
  };
}
