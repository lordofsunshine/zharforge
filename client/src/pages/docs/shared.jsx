import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, Info } from 'lucide-react';

export const SECTIONS = [
  { id: 'overview', label: 'How it works' },
  { id: 'quickstart', label: 'Import and run' },
  { id: 'file-format', label: 'File format' },
  { id: 'flow', label: 'Flow object' },
  { id: 'triggers', label: 'Triggers' },
  { id: 'execution', label: 'Execution' },
  { id: 'send-message', label: 'Send message' },
  { id: 'rich-messages', label: 'Rich messages' },
  { id: 'other-actions', label: 'Other actions' },
  { id: 'buttons', label: 'Buttons' },
  { id: 'variables', label: 'Variables' },
  { id: 'starboard', label: 'Starboard' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'permissions', label: 'Discord setup' },
  { id: 'limits', label: 'Limits' },
  { id: 'examples', label: 'Complete examples' },
  { id: 'troubleshooting', label: 'Common failures' }
];

export const QUICK_START = `{
  "format": "zharforge-flows",
  "version": 1,
  "flows": [
    {
      "name": "Hello command",
      "enabled": true,
      "cooldown": 5,
      "stopOnError": true,
      "parallelActions": false,
      "trigger": {
        "type": "command",
        "command": { "name": "hello", "description": "Say hello to the bot" }
      },
      "actions": [
        {
          "type": "send_message",
          "destination": "current",
          "channelId": "",
          "content": "Hey {user}, you found the command.",
          "embed": { "enabled": false },
          "attachments": [],
          "buttons": []
        }
      ]
    }
  ]
}`;

export const ROLE_BUTTONS = `{
  "format": "zharforge-flows",
  "version": 1,
  "flows": [
    {
      "name": "Announcement roles",
      "trigger": {
        "type": "command",
        "command": { "name": "roles", "description": "Choose announcement roles" }
      },
      "actions": [
        {
          "type": "send_message",
          "destination": "current",
          "content": "Use the buttons below to manage your announcement role.",
          "buttons": [
            {
              "label": "Get announcements",
              "style": "primary",
              "action": "add_role",
              "roleId": "123456789012345678",
              "requiredRoleId": "423456789012345678",
              "response": "You now have the announcements role."
            },
            {
              "label": "Remove announcements",
              "style": "secondary",
              "action": "remove_role",
              "roleId": "123456789012345678",
              "requiredRoleId": "423456789012345678",
              "response": "The announcements role was removed."
            },
            {
              "label": "Server guide",
              "style": "link",
              "url": "https://example.com/guide"
            }
          ]
        }
      ]
    }
  ]
}`;

export const MODERATION_ACTIONS = `[
  {
    "type": "kick_member",
    "id": "kick-action-01",
    "targetUserId": "<@323456789012345678>",
    "requiredRoleId": "423456789012345678",
    "reason": "Repeated rule violations on {server}"
  },
  {
    "type": "ban_member",
    "id": "ban-action-01",
    "requiredRoleId": "423456789012345678",
    "reason": "Serious rule violations",
    "deleteMessageSeconds": 86400
  }
]`;

export const BAN_BUTTON = `{
  "label": "Ban user",
  "style": "danger",
  "action": "ban_member",
  "targetUserId": "<@323456789012345678>",
  "requiredRoleId": "423456789012345678",
  "reason": "Confirmed abuse",
  "deleteMessageSeconds": 86400,
  "response": "The user was banned."
}`;

export const RICH_MESSAGE = `{
  "type": "send_message",
  "destination": "current",
  "content": "Pick your roles below.",
  "select": {
    "enabled": true,
    "placeholder": "Choose interests",
    "minValues": 1,
    "maxValues": 2,
    "options": [
      { "label": "Events", "value": "events", "description": "Event announcements" },
      { "label": "Updates", "value": "updates", "description": "Release news" }
    ]
  }
}`;

export const POLL_ACTION = `{
  "type": "send_poll",
  "destination": "current",
  "question": "What should we build next?",
  "answers": ["Music bot", "Moderation tools", "Mini games"],
  "durationHours": 24,
  "allowMultiselect": false
}`;

export const GIVEAWAY_ACTION = `{
  "type": "start_giveaway",
  "destination": "current",
  "prize": "Nitro Classic",
  "description": "One lucky member wins a month of Nitro.",
  "durationMinutes": 120,
  "winners": 1
}`;

export const SUGGESTION_ACTION = `{
  "type": "send_suggestion",
  "destination": "current",
  "text": "Add a weekly community event."
}`;

export const MODAL_ACTION = `{
  "type": "show_modal",
  "title": "Feedback",
  "customId": "",
  "fields": [
    {
      "id": "answer",
      "label": "Your feedback",
      "style": "paragraph",
      "placeholder": "Tell us more",
      "required": true,
      "maxLength": 500
    },
    {
      "id": "contact",
      "label": "Contact",
      "style": "short",
      "placeholder": "@username",
      "required": false,
      "maxLength": 100
    }
  ]
}`;

export const VARIABLE_ACTIONS = `[
  {
    "type": "set_variable",
    "scope": "user",
    "key": "points",
    "operation": "add",
    "value": "5"
  },
  {
    "type": "add_xp",
    "amount": 25
  },
  {
    "type": "add_balance",
    "amount": 10
  },
  {
    "type": "temp_role",
    "roleId": "123456789012345678",
    "durationMinutes": 60
  },
  {
    "type": "timeout_member",
    "durationMinutes": 10,
    "reason": "Cool down"
  },
  {
    "type": "temp_channel",
    "name": "temp-{username}",
    "kind": "voice",
    "private": true,
    "durationMinutes": 30
  }
]`;

export function CodeBlock({ title, code }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="docs-code">
      <div className="docs-code-head">
        <span><FileJson size={13} />{title}</span>
        <button type="button" className={`docs-copy${copied ? ' is-copied' : ''}`} onClick={copy} aria-label={`Copy ${title}`}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

export function Note({ children, warning = false }) {
  return (
    <div className={`docs-note${warning ? ' docs-note-warning' : ''}`}>
      {warning ? <AlertTriangle size={17} /> : <Info size={17} />}
      <div>{children}</div>
    </div>
  );
}

export function Section({ id, eyebrow, title, icon: Icon, children }) {
  return (
    <section id={id} className="docs-section">
      <div className="docs-section-head">
        <span className="docs-section-icon"><Icon size={17} /></span>
        <div>
          <span className="docs-section-eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
        </div>
      </div>
      <div className="docs-prose">{children}</div>
    </section>
  );
}

export function WorkflowIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={props.size || 17} height={props.size || 17} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <path d="M10 6.5h4a2 2 0 0 1 2 2V14" />
      <path d="M6.5 10v4a2 2 0 0 0 2 2H14" />
    </svg>
  );
}

export function MouseIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={props.size || 17} height={props.size || 17} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="2.5" width="12" height="19" rx="6" />
      <path d="M12 6.5v4" />
    </svg>
  );
}

export function BracesIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={props.size || 17} height={props.size || 17} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3H7a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1" />
      <path d="M16 3h1a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-1" />
    </svg>
  );
}

export function KeyIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={props.size || 17} height={props.size || 17} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="15" r="4" />
      <path d="m10.8 12.2 8.7-8.7" />
      <path d="m16 7 2.5 2.5" />
      <path d="m18.5 4.5 2 2" />
    </svg>
  );
}
