import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Code2,
  Copy,
  FileJson,
  Info,
  ListTree,
  Play,
  Shield
} from 'lucide-react';
import { Logo } from '../components/Logo.jsx';

const SECTIONS = [
  { id: 'overview', label: 'How it works' },
  { id: 'quickstart', label: 'Import and run' },
  { id: 'file-format', label: 'File format' },
  { id: 'flow', label: 'Flow object' },
  { id: 'triggers', label: 'Triggers' },
  { id: 'execution', label: 'Execution' },
  { id: 'send-message', label: 'Send message' },
  { id: 'other-actions', label: 'Other actions' },
  { id: 'buttons', label: 'Buttons' },
  { id: 'variables', label: 'Variables' },
  { id: 'permissions', label: 'Discord setup' },
  { id: 'limits', label: 'Limits' },
  { id: 'examples', label: 'Complete examples' },
  { id: 'troubleshooting', label: 'Common failures' }
];

const QUICK_START = `{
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

const ROLE_BUTTONS = `{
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
              "response": "You now have the announcements role."
            },
            {
              "label": "Remove announcements",
              "style": "secondary",
              "action": "remove_role",
              "roleId": "123456789012345678",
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

const MODERATION_ACTIONS = `[
  {
    "type": "kick_member",
    "id": "kick-action-01",
    "reason": "Repeated rule violations on {server}"
  },
  {
    "type": "ban_member",
    "id": "ban-action-01",
    "reason": "Serious rule violations",
    "deleteMessageSeconds": 86400
  }
]`;

const BAN_BUTTON = `{
  "label": "Ban user",
  "style": "danger",
  "action": "ban_member",
  "reason": "Confirmed abuse",
  "deleteMessageSeconds": 86400,
  "response": "The user was banned."
}`;

function CodeBlock({ title, code }) {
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
        <button type="button" className="docs-copy" onClick={copy} aria-label={`Copy ${title}`}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

function Note({ children, warning = false }) {
  return (
    <div className={`docs-note${warning ? ' docs-note-warning' : ''}`}>
      {warning ? <AlertTriangle size={17} /> : <Info size={17} />}
      <div>{children}</div>
    </div>
  );
}

function Section({ id, eyebrow, title, icon: Icon, children }) {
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

export default function Docs() {
  useEffect(() => {
    const previous = document.title;
    document.title = 'Zharforge Docs: Discord Bot Flow JSON Reference';
    return () => { document.title = previous; };
  }, []);

  return (
    <div className="docs-page">
      <header className="docs-topbar">
        <div className="docs-topbar-inner">
          <Link to="/" className="docs-brand" aria-label="Zharforge home">
            <Logo />
            <span className="docs-brand-tag">Docs</span>
          </Link>
          <nav className="docs-top-actions" aria-label="Documentation navigation">
            <Link to="/" className="btn btn-ghost btn-sm">Home</Link>
            <Link to="/app" className="btn btn-primary btn-sm">
              Open builder <ArrowRight size={15} />
            </Link>
          </nav>
        </div>
      </header>

      <div className="docs-hero">
        <div className="docs-hero-copy">
          <h1>Build bot flows as JSON</h1>
          <p>
            This page is the reference for every trigger, action and button available in Zharforge, and for the JSON file the builder imports. Write the file by hand or generate it with a script, import it into a bot, save, and start the bot. Zharforge runs the flows on its own runtime, so imported JSON never executes arbitrary code.
          </p>
          <div className="docs-hero-actions">
            <a href="#file-format" className="btn btn-primary">
              <Code2 size={16} /> JSON format
            </a>
            <a href="#examples" className="btn btn-secondary">
              <Play size={15} /> Complete examples
            </a>
          </div>
        </div>
        <div className="docs-hero-panel" aria-label="Format summary">
          <div className="docs-hero-row">
            <span>Format</span>
            <code>zharforge-flows</code>
          </div>
          <div className="docs-hero-row">
            <span>Version</span>
            <code>1</code>
          </div>
          <div className="docs-hero-row">
            <span>Triggers</span>
            <code>3 types</code>
          </div>
          <div className="docs-hero-row">
            <span>Actions</span>
            <code>6 types</code>
          </div>
          <div className="docs-hero-row">
            <span>Button actions</span>
            <code>5 types</code>
          </div>
        </div>
      </div>

      <div className="docs-layout">
        <aside className="docs-toc" aria-label="On this page">
          <div className="docs-toc-title"><ListTree size={14} /> On this page</div>
          <nav>
            {SECTIONS.map((section, index) => (
              <a key={section.id} href={`#${section.id}`}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                {section.label}
              </a>
            ))}
          </nav>
        </aside>

        <main className="docs-content">
          <Section id="overview" eyebrow="01" title="How it works" icon={BookOpen}>
            <p>
              A bot is a list of flows. Each flow has one trigger, up to 20 actions, and a few execution settings. When Discord fires the trigger, the runtime runs the actions in order and logs each result in the builder.
            </p>
            <p>
              There are two ways to create flows: use the visual builder or import a JSON file with the <strong>Import flows</strong> button. Both paths edit the same data. Export writes the selected flow, or all flows when no flow is open, in the format described here.
            </p>
            <div className="docs-card-grid">
              <div className="docs-mini-card">
                <span className="docs-mini-icon"><Code2 size={16} /></span>
                <strong>Write or generate JSON</strong>
                <p>Create flow files in any editor. A script can produce the same objects from a template or database.</p>
              </div>
              <div className="docs-mini-card">
                <span className="docs-mini-icon"><FileJson size={16} /></span>
                <strong>Import into a bot</strong>
                <p>Import adds flows to the current draft. Nothing runs until you save and start the bot.</p>
              </div>
              <div className="docs-mini-card">
                <span className="docs-mini-icon"><Play size={16} /></span>
                <strong>Run on Zharforge</strong>
                <p>The hosted runtime connects to Discord and executes the flows. Bot tokens stay encrypted on the server.</p>
              </div>
            </div>
            <Note>
              <p>
                Imported files describe bot behavior, not executable code. JavaScript, Python and shell commands cannot be submitted through flow JSON, and templates such as <code>{'${...}'}</code> are treated as plain text.
              </p>
            </Note>
          </Section>

          <Section id="quickstart" eyebrow="02" title="Import and run" icon={Play}>
            <ol className="docs-steps">
              <li>
                <span>1</span>
                <div>
                  <strong>Prepare the JSON.</strong>
                  Start from one of the <a href="#examples">complete examples</a>. Keep the file as UTF-8 JSON.
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <strong>Open the bot in the builder.</strong>
                  Connect the bot token in Bot settings if you have not done that yet.
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <strong>Press Import flows.</strong>
                  The icon sits in the top bar. The file is validated in the browser first, and the server validates it again when you save.
                </div>
              </li>
              <li>
                <span>4</span>
                <div>
                  <strong>Review and save.</strong>
                  Fix any inline errors, press Save, then Start bot. New flows are enabled by default unless the file sets <code>"enabled": false</code>.
                </div>
              </li>
            </ol>
            <p>
              Import accepts three shapes: an export envelope with a <code>flows</code> array, a plain array of flows, or a single flow object. A <code>{'{ "flow": { ... } }'}</code> wrapper is also accepted.
            </p>
            <CodeBlock title="minimal-import.json" code={QUICK_START} />
          </Section>

          <Section id="file-format" eyebrow="03" title="File format" icon={FileJson}>
            <p>
              Export uses an envelope with format metadata. Import does not require that metadata: the array under <code>flows</code> is what matters.
            </p>
            <CodeBlock
              title="envelope.json"
              code={`{
  "format": "zharforge-flows",
  "version": 1,
  "exportedAt": "2026-01-15T12:00:00.000Z",
  "flows": []
}`}
            />
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Field</th><th>Type</th><th>Meaning</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>format</code></td><td>string</td><td>Always <code>zharforge-flows</code> in exported files. Import ignores it.</td></tr>
                  <tr><td><code>version</code></td><td>number</td><td>Currently <code>1</code>. Import ignores it and applies the current schema.</td></tr>
                  <tr><td><code>exportedAt</code></td><td>string</td><td>ISO timestamp written by Export. Not used on import.</td></tr>
                  <tr><td><code>flows</code></td><td>array</td><td>Flow objects. Each flow is imported and validated separately.</td></tr>
                </tbody>
              </table>
            </div>
            <h3>What import changes</h3>
            <ul>
              <li>Every imported flow, action and button gets a new ID. Existing IDs are kept only when they are valid inside the same saved flow.</li>
              <li>A slash command name that already exists on the bot is renamed with a numeric suffix, for example <code>hello-2</code>.</li>
              <li>Attachment references that do not belong to the target bot are removed. Upload the files to that bot and attach them again in the editor.</li>
              <li>Flows beyond the bot limit are skipped. The import message reports how many were added and skipped.</li>
              <li>Unknown fields are discarded by server validation, so only documented fields survive a save.</li>
            </ul>
            <Note warning>
              <p>
                Import only checks that each item has a trigger and an actions array. Field-level validation, such as a missing Role ID or an invalid URL, runs when you press Save. Check the error message, fix the field, and save again.
              </p>
            </Note>
          </Section>

          <Section id="flow" eyebrow="04" title="Flow object" icon={ListTree}>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Field</th><th>Required</th><th>Description</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>name</code></td><td>No</td><td>Display name, up to 60 characters. Defaults to <code>Flow N</code>.</td></tr>
                  <tr><td><code>enabled</code></td><td>No</td><td>Boolean, default <code>true</code>. Disabled flows stay saved but never start.</td></tr>
                  <tr><td><code>cooldown</code></td><td>No</td><td>Whole seconds from 0 to 3600, default 0. One user cannot trigger the same command or keyword flow again until it expires. Welcome flows ignore it.</td></tr>
                  <tr><td><code>stopOnError</code></td><td>No</td><td>Boolean, default <code>true</code>. When an action fails, later actions are skipped.</td></tr>
                  <tr><td><code>parallelActions</code></td><td>No</td><td>Boolean, default <code>false</code>. Runs all actions at once. Only allowed when there are at least two actions and every action is a non-ephemeral <code>send_message</code>; otherwise it is saved as <code>false</code>.</td></tr>
                  <tr><td><code>trigger</code></td><td>Yes</td><td>One trigger object. See <a href="#triggers">Triggers</a>.</td></tr>
                  <tr><td><code>actions</code></td><td>Yes</td><td>Ordered array of 0 to 20 actions. Supported types are listed under <a href="#send-message">Send message</a> and <a href="#other-actions">Other actions</a>.</td></tr>
                  <tr><td><code>id</code></td><td>No</td><td>Flow ID using 8 to 64 letters, numbers or hyphens. Generated when missing or invalid. Import always assigns a new one.</td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="triggers" eyebrow="05" title="Triggers" icon={BookOpen}>
            <p>
              A flow has exactly one trigger. Slash commands are registered when the bot starts. Keyword and welcome triggers listen to gateway events and may need privileged intents, described under <a href="#permissions">Discord setup</a>.
            </p>

            <h3>Slash command</h3>
            <CodeBlock
              title="trigger-command.json"
              code={`{
  "type": "command",
  "command": {
    "name": "hello",
    "description": "Say hello to the bot"
  }
}`}
            />
            <ul>
              <li><code>name</code>: 1 to 32 lowercase letters, numbers, hyphens or underscores. Each command name must be unique in a bot. A leading slash is removed.</li>
              <li><code>description</code>: up to 100 characters. Defaults to <code>No description</code>.</li>
              <li>Slash command options and arguments are not supported. The runtime replies to the command without reading extra input.</li>
            </ul>

            <h3>Keyword</h3>
            <CodeBlock
              title="trigger-keyword.json"
              code={`{
  "type": "keyword",
  "keyword": {
    "text": "hello",
    "match": "contains",
    "caseSensitive": false,
    "ignoreBots": true
  }
}`}
            />
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Field</th><th>Description</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>text</code></td><td>Required phrase, up to 200 characters.</td></tr>
                  <tr><td><code>match</code></td><td><code>contains</code> checks anywhere in the message, <code>exact</code> compares the trimmed message, <code>starts_with</code> checks the beginning of the trimmed message. Default <code>contains</code>.</td></tr>
                  <tr><td><code>caseSensitive</code></td><td>Boolean, default <code>false</code>.</td></tr>
                  <tr><td><code>ignoreBots</code></td><td>Boolean, default <code>true</code>. Keeps bots from answering each other in a loop.</td></tr>
                </tbody>
              </table>
            </div>
            <p>
              Every enabled keyword flow that matches runs for the same message. Keyword triggers require the Message Content Intent.
            </p>

            <h3>Welcome</h3>
            <CodeBlock title="trigger-welcome.json" code={`{ "type": "welcome" }`} />
            <p>
              Runs when a member joins the server. The new member becomes the target for variables and member actions. A <code>send_message</code> with destination <code>current</code> uses the server system channel when the bot can post there, otherwise the first text channel where it can view and send. Set <code>destination</code> to <code>channel</code> to pick a channel yourself. Welcome triggers require the Server Members Intent.
            </p>
          </Section>

          <Section id="execution" eyebrow="06" title="Execution" icon={WorkflowIcon}>
            <ul>
              <li>Actions run from top to bottom. If <code>stopOnError</code> is <code>true</code>, the first failing action stops the flow.</li>
              <li>Keywords and slash commands check the user cooldown before any action runs. A blocked slash command gets an ephemeral cooldown notice.</li>
              <li>A user can trigger different flows, or the same flow after its cooldown, while an earlier run is still active.</li>
              <li>Flows run in the bot process with a concurrency limit and a queue. A run that exceeds the timeout is reported as failed and its cancellation signal prevents further actions.</li>
              <li>Errors appear in Live logs and in the runtime banner. A failed role, kick or ban action never reports success.</li>
            </ul>
          </Section>

          <Section id="send-message" eyebrow="07" title="Send message" icon={Code2}>
            <p>
              <code>send_message</code> posts text, an embed, uploaded files and buttons. The action needs at least one of those four things. Mentions in message text are rendered but never ping anyone.
            </p>
            <CodeBlock
              title="send-message.json"
              code={`{
  "type": "send_message",
  "destination": "current",
  "channelId": "",
  "content": "Welcome to {server}, {user}!",
  "embed": {
    "enabled": true,
    "title": "Getting started",
    "description": "Read the rules and pick your roles.",
    "color": "#ff3b3f",
    "footer": "Zharforge",
    "imageUrl": "https://example.com/banner.png"
  },
  "attachments": [],
  "buttons": []
}`}
            />
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Field</th><th>Rules</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>destination</code></td><td><code>current</code> (default), <code>dm</code>, <code>channel</code> or <code>ephemeral</code>.</td></tr>
                  <tr><td><code>channelId</code></td><td>Numeric channel ID, required when destination is <code>channel</code>. The bot must be able to view the channel and send messages there.</td></tr>
                  <tr><td><code>content</code></td><td>Message text, up to 2000 characters. Supports <a href="#variables">variables</a>.</td></tr>
                  <tr><td><code>embed.enabled</code></td><td>Boolean. When <code>false</code>, the other embed fields are cleared on save.</td></tr>
                  <tr><td><code>embed.title</code></td><td>Up to 256 characters.</td></tr>
                  <tr><td><code>embed.description</code></td><td>Up to 4096 characters.</td></tr>
                  <tr><td><code>embed.footer</code></td><td>Up to 2048 characters.</td></tr>
                  <tr><td><code>embed.color</code></td><td>Hex color in <code>#rrggbb</code> form. Default <code>#ff3b3f</code>.</td></tr>
                  <tr><td><code>embed.imageUrl</code></td><td>HTTPS image URL, up to 2000 characters.</td></tr>
                  <tr><td><code>attachments</code></td><td>Array of up to 5 upload IDs that belong to this bot. Files are uploaded in the message editor. Each file can be at most 10 MiB.</td></tr>
                  <tr><td><code>buttons</code></td><td>Array of up to 5 button objects. See <a href="#buttons">Buttons</a>.</td></tr>
                </tbody>
              </table>
            </div>
            <p>
              Title, description and footer together can use at most 6000 characters. An embed with only a color does not count as message content.
            </p>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Destination</th><th>Behavior</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>current</code></td><td>Uses the channel where the trigger happened. For welcome flows, uses the welcome fallback described above.</td></tr>
                  <tr><td><code>dm</code></td><td>Sends a direct message to the user who triggered the flow. Fails if the user does not accept DMs from the bot.</td></tr>
                  <tr><td><code>channel</code></td><td>Fetches the channel by ID and posts there. Works from any trigger type.</td></tr>
                  <tr><td><code>ephemeral</code></td><td>Only the command user sees the message. Works only with slash command triggers, fails for keyword and welcome flows.</td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="other-actions" eyebrow="08" title="Other actions" icon={Shield}>
            <p>
              These actions target the user whose event triggered the flow. For buttons, the target is the user who clicked the button instead.
            </p>

            <h3>Add reaction</h3>
            <CodeBlock
              title="add-reaction.json"
              code={`{
  "type": "add_reaction",
  "id": "react-action-01",
  "emoji": "👍"
}`}
            />
            <p>
              <code>emoji</code> is a Unicode emoji or a custom emoji in <code>name:id</code> form, up to 100 characters. With a keyword trigger, the bot reacts to the triggering message. With a slash command, it reacts to the last message the flow sent, so place this action after <code>send_message</code>. Welcome flows have no message to react to and fail.
            </p>

            <h3>Add role and remove role</h3>
            <CodeBlock
              title="role-action.json"
              code={`{
  "type": "add_role",
  "id": "role-action-01",
  "roleId": "123456789012345678"
}`}
            />
            <p>
              Set <code>type</code> to <code>remove_role</code> to take the role away. <code>roleId</code> must be a numeric Discord role ID. The bot needs Manage Roles, and its highest role must be above the target role. Discord rejects managed roles and roles above the bot.
            </p>

            <h3>Kick member</h3>
            <CodeBlock
              title="kick-action.json"
              code={`{
  "type": "kick_member",
  "id": "kick-action-01",
  "reason": "Repeated rule violations on {server}"
}`}
            />
            <p>
              Calls Discord&apos;s member kick with an optional audit log reason of up to 512 characters. The member is removed from the server and can rejoin with a new invite. The bot needs Kick Members, and its highest role must be above the target member. The server owner and the bot itself cannot be kicked.
            </p>

            <h3>Ban member</h3>
            <CodeBlock
              title="ban-action.json"
              code={`{
  "type": "ban_member",
  "id": "ban-action-01",
  "reason": "Serious rule violations",
  "deleteMessageSeconds": 86400
}`}
            />
            <p>
              Bans the member and blocks them from rejoining until the ban is removed in Discord. <code>reason</code> is optional and limited to 512 characters. <code>deleteMessageSeconds</code> is a whole number from 0 to 604800, default 0: Discord deletes messages this user sent in the given number of seconds before the ban. The values 3600, 21600, 43200, 86400, 259200 and 604800 match the choices in the editor. The bot needs Ban Members, and its highest role must be above the target member. The server owner and the bot itself cannot be banned.
            </p>
            <Note warning>
              <p>
                Kick and ban act on the user who triggered the flow. A slash command or keyword that runs <code>kick_member</code> or <code>ban_member</code> applies it to the person who used that command or wrote that keyword, so test carefully in a server where you are not the owner.
              </p>
            </Note>
          </Section>

          <Section id="buttons" eyebrow="09" title="Buttons" icon={MouseIcon}>
            <p>
              A message can carry up to five buttons in one row. Link buttons open a URL. The other four styles run a click action for the member who pressed the button.
            </p>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Field</th><th>Rules</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>label</code></td><td>Required, up to 80 characters. Supports variables.</td></tr>
                  <tr><td><code>style</code></td><td><code>primary</code>, <code>secondary</code>, <code>success</code>, <code>danger</code> or <code>link</code>. Default <code>primary</code>.</td></tr>
                  <tr><td><code>url</code></td><td>Required for <code>link</code> buttons. Must start with <code>https://</code> and be at most 512 characters. Link buttons ignore <code>action</code> and <code>response</code>.</td></tr>
                  <tr><td><code>action</code></td><td>Click action for non-link buttons: <code>reply</code> (default), <code>add_role</code>, <code>remove_role</code>, <code>kick_member</code> or <code>ban_member</code>.</td></tr>
                  <tr><td><code>response</code></td><td>Up to 2000 characters. Required and non-empty for <code>reply</code>. Optional confirmation text for other actions; defaults to <code>Done.</code> when empty. Supports variables.</td></tr>
                  <tr><td><code>ephemeral</code></td><td>Boolean, default <code>true</code>. Makes the response and any error visible only to the clicking user. Set to <code>false</code> for a public response.</td></tr>
                  <tr><td><code>roleId</code></td><td>Required for <code>add_role</code> and <code>remove_role</code>. Numeric role ID.</td></tr>
                  <tr><td><code>reason</code></td><td>Optional for <code>kick_member</code> and <code>ban_member</code>, up to 512 characters. Supports variables.</td></tr>
                  <tr><td><code>deleteMessageSeconds</code></td><td>Only for <code>ban_member</code>. Whole number from 0 to 604800, default 0.</td></tr>
                </tbody>
              </table>
            </div>

            <h3>Reply button</h3>
            <CodeBlock
              title="reply-button.json"
              code={`{
  "label": "Say hello",
  "style": "primary",
  "action": "reply",
  "response": "Hello, {user}!",
  "ephemeral": true
}`}
            />
            <p>
              A button with no <code>action</code> field is treated as <code>reply</code>, so older exports keep working. The reply is ephemeral unless <code>ephemeral</code> is <code>false</code>.
            </p>

            <h3>Role button</h3>
            <CodeBlock
              title="role-button.json"
              code={`{
  "label": "Get announcements",
  "style": "success",
  "action": "add_role",
  "roleId": "123456789012345678",
  "response": "You now have the announcements role."
}`}
            />
            <p>
              Use <code>remove_role</code> to reverse it. The role is added to or removed from the member who clicked the button.
            </p>

            <h3>Kick and ban buttons</h3>
            <CodeBlock title="ban-button.json" code={BAN_BUTTON} />
            <p>
              For <code>kick_member</code>, omit <code>deleteMessageSeconds</code>. The clicking member is kicked or banned after the interaction is acknowledged. If Discord rejects the operation, the confirmation is replaced by an error explaining why.
            </p>
            <Note warning>
              <p>
                Anyone who can see a message can press its action buttons. Ephemeral responses only hide the reply; they do not restrict who may click. Only post role, kick or ban buttons in channels where every viewer should have that power.
              </p>
            </Note>
            <p>
              Button clicks have no flow cooldown. Each press asks Discord to run the action again, and Discord&apos;s own rate limits apply. Button IDs are internal custom IDs generated from the action and button IDs; you do not need to set them, and imported buttons receive new IDs.
            </p>
          </Section>

          <Section id="variables" eyebrow="10" title="Variables" icon={BracesIcon}>
            <p>
              Variables are replaced at run time in message content, embed title, description and footer, button labels, button responses, and kick or ban reasons. Unknown tokens are left unchanged.
            </p>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Token</th><th>Result</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>{'{user}'}</code></td><td>Mention of the triggering user, or of the button clicker for button text.</td></tr>
                  <tr><td><code>{'{username}'}</code></td><td>Discord username without a discriminator.</td></tr>
                  <tr><td><code>{'{displayName}'}</code></td><td>Server nickname, or global display name, or username, whichever exists first.</td></tr>
                  <tr><td><code>{'{server}'}</code></td><td>Server name, or <code>the server</code> outside a server.</td></tr>
                  <tr><td><code>{'{memberCount}'}</code></td><td>Current member count from the Discord gateway.</td></tr>
                  <tr><td><code>{'{channel}'}</code></td><td>Mention of the destination channel, or <code>this channel</code> when none exists.</td></tr>
                  <tr><td><code>{'{bot}'}</code></td><td>Bot username.</td></tr>
                </tbody>
              </table>
            </div>
            <p>
              Variables work in text only. They are not evaluated inside URLs, channel IDs or role IDs.
            </p>
          </Section>

          <Section id="permissions" eyebrow="11" title="Discord setup" icon={KeyIcon}>
            <p>
              Create an application in the Discord Developer Portal, add a bot, and copy its token into Bot settings. The token is verified with Discord, encrypted, and never returned to the browser.
            </p>
            <h3>Invite permissions</h3>
            <p>
              The Invite link in Bot settings requests these server permissions: View Channels, Send Messages, Embed Links, Attach Files, Read Message History, Add Reactions, Manage Roles, Kick Members and Ban Members. If the bot was invited before Kick Members or Ban Members were included, invite it again with the new link or grant those permissions to its role manually.
            </p>
            <h3>Role hierarchy</h3>
            <p>
              Drag the bot&apos;s role above every role and member it should manage. A bot cannot add or remove a role above its highest role, and it cannot kick or ban a member whose highest role is equal to or above its own. The server owner is always protected.
            </p>
            <h3>Privileged intents</h3>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Feature</th><th>Intent to enable</th></tr>
                </thead>
                <tbody>
                  <tr><td>Keyword triggers</td><td>Message Content Intent</td></tr>
                  <tr><td>Welcome triggers</td><td>Server Members Intent</td></tr>
                  <tr><td>Slash commands, buttons, role, kick and ban actions</td><td>None beyond the default Guilds intent</td></tr>
                </tbody>
              </table>
            </div>
            <p>
              Enable intents in the Developer Portal under your application, then Bot, then Privileged Gateway Intents. Restart the bot after changing them. For instant slash command updates, set a Test Server ID in Bot settings. Without it, commands are registered globally and Discord may take a few minutes to show them.
            </p>
          </Section>

          <Section id="limits" eyebrow="12" title="Limits" icon={AlertTriangle}>
            <p>
              Values marked with an environment variable are defaults. A deployment can change them in <code>.env</code>.
            </p>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Item</th><th>Limit</th></tr>
                </thead>
                <tbody>
                  <tr><td>Flows per bot</td><td>100 by default (<code>MAX_FLOWS_PER_BOT</code>)</td></tr>
                  <tr><td>Actions per flow</td><td>20</td></tr>
                  <tr><td>Buttons per message</td><td>5</td></tr>
                  <tr><td>Attachments per message</td><td>5</td></tr>
                  <tr><td>Size of one uploaded file</td><td>10 MiB</td></tr>
                  <tr><td>Uploaded files per bot</td><td>100 by default (<code>MAX_UPLOADS_PER_BOT</code>)</td></tr>
                  <tr><td>Upload storage per bot</td><td>100 MiB by default (<code>MAX_UPLOAD_BYTES_PER_BOT</code>)</td></tr>
                  <tr><td>Flow name</td><td>60 characters</td></tr>
                  <tr><td>Slash command name and description</td><td>32 and 100 characters</td></tr>
                  <tr><td>Keyword text</td><td>200 characters</td></tr>
                  <tr><td>Cooldown</td><td>0 to 3600 seconds</td></tr>
                  <tr><td>Message content</td><td>2000 characters</td></tr>
                  <tr><td>Embed title, description, footer</td><td>256, 4096 and 2048 characters</td></tr>
                  <tr><td>Embed text combined</td><td>6000 characters</td></tr>
                  <tr><td>Embed image and link button URL</td><td>2000 and 512 characters, HTTPS only</td></tr>
                  <tr><td>Button label and response</td><td>80 and 2000 characters</td></tr>
                  <tr><td>Kick or ban reason</td><td>512 characters</td></tr>
                  <tr><td>Ban message deletion window</td><td>0 to 604800 seconds</td></tr>
                  <tr><td>Flow time limit and queue wait</td><td>30 seconds each by default (<code>FLOW_TIMEOUT_MS</code>, <code>FLOW_QUEUE_TIMEOUT_MS</code>)</td></tr>
                  <tr><td>Concurrent flows and queue per bot</td><td>10 and 100 by default (<code>MAX_CONCURRENT_FLOWS</code>, <code>MAX_QUEUED_FLOWS</code>)</td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="examples" eyebrow="13" title="Complete examples" icon={FileJson}>
            <p>
              Both files below can be saved as <code>.json</code> and imported as they are. Replace the example role ID and URLs with real values before saving.
            </p>
            <h3>Role buttons on a slash command</h3>
            <p>
              The command <code>/roles</code> posts a message with two role buttons and one link button. IDs for the flow, action and buttons are generated on import, and <code>ephemeral</code> defaults to <code>true</code>.
            </p>
            <CodeBlock title="announcement-roles.json" code={ROLE_BUTTONS} />
            <h3>Moderation actions</h3>
            <p>
              These two objects can be placed in the <code>actions</code> array of a flow. The first kicks the triggering member, the second bans them and deletes messages from the last day. Put them after any <code>send_message</code> if you want the channel to receive a notice first.
            </p>
            <CodeBlock title="moderation-actions.json" code={MODERATION_ACTIONS} />
            <Note warning>
              <p>
                A flow with <code>kick_member</code> or <code>ban_member</code> targets the user who triggered it. A public slash command or keyword that contains either action gives every member who can use it the same power over themselves. Use role checks in Discord, place the command in a staff-only channel, or use buttons where the flow design expects a member to press one.
              </p>
            </Note>
          </Section>

          <Section id="troubleshooting" eyebrow="14" title="Common failures" icon={Info}>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Message or symptom</th><th>Fix</th></tr>
                </thead>
                <tbody>
                  <tr><td>Missing Permissions</td><td>Grant the permission named in the log, then move the bot role above the target role or member.</td></tr>
                  <tr><td>Unknown Channel or Missing Access</td><td>Check <code>channelId</code> and allow the bot to view and send messages in that channel.</td></tr>
                  <tr><td>Disallowed Intents on start</td><td>Enable Message Content Intent for keywords, Server Members Intent for welcome flows, then restart the bot.</td></tr>
                  <tr><td>Ephemeral message only works with a slash command trigger</td><td>Use destination <code>current</code>, <code>channel</code> or <code>dm</code> for keyword and welcome flows.</td></tr>
                  <tr><td>This button is no longer active</td><td>The flow was disabled, deleted or replaced after the message was sent. Send a new message with the updated buttons.</td></tr>
                  <tr><td>The bot cannot target itself or the server owner cannot be kicked or banned</td><td>Discord protects the server owner and the bot account. Use a member account you are allowed to moderate.</td></tr>
                  <tr><td>Cannot send messages to this user</td><td>The user closed direct messages. Use a channel destination or ask them to allow DMs from server members.</td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          <div className="docs-end">
            <div>
              <strong>Ready to try a file?</strong>
              <span>Open your bot, import the JSON and press Save.</span>
            </div>
            <Link to="/app" className="btn btn-primary">
              Open builder <ArrowRight size={15} />
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}

function WorkflowIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={props.size || 17} height={props.size || 17} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <path d="M10 6.5h4a2 2 0 0 1 2 2V14" />
      <path d="M6.5 10v4a2 2 0 0 0 2 2H14" />
    </svg>
  );
}

function MouseIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={props.size || 17} height={props.size || 17} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="2.5" width="12" height="19" rx="6" />
      <path d="M12 6.5v4" />
    </svg>
  );
}

function BracesIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={props.size || 17} height={props.size || 17} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3H7a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1" />
      <path d="M16 3h1a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-1" />
    </svg>
  );
}

function KeyIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={props.size || 17} height={props.size || 17} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="15" r="4" />
      <path d="m10.8 12.2 8.7-8.7" />
      <path d="m16 7 2.5 2.5" />
      <path d="m18.5 4.5 2 2" />
    </svg>
  );
}
