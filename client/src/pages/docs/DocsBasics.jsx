import { BookOpen, Code2, FileJson, ListTree, Play } from 'lucide-react';
import { CodeBlock, Note, QUICK_START, Section } from './shared.jsx';

export default function DocsBasics() {
  return (
    <>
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
                  <tr><td><code>cooldown</code></td><td>No</td><td>Whole seconds from 0 to 3600, default 0. One user cannot trigger the same flow again until it expires. Slash commands and keyword flows get an ephemeral cooldown notice when blocked.</td></tr>
                  <tr><td><code>stopOnError</code></td><td>No</td><td>Boolean, default <code>true</code>. When an action fails, later actions are skipped.</td></tr>
                  <tr><td><code>parallelActions</code></td><td>No</td><td>Boolean, default <code>false</code>. Runs all actions at once. Only allowed when there are at least two actions and every action is a non-ephemeral <code>send_message</code>; otherwise it is saved as <code>false</code>.</td></tr>
                  <tr><td><code>trigger</code></td><td>Yes</td><td>One trigger object. See <a href="#triggers">Triggers</a>.</td></tr>
                  <tr><td><code>actions</code></td><td>Yes</td><td>Ordered array of 0 to 20 actions. Supported types are listed under <a href="#send-message">Send message</a>, <a href="#rich-messages">Rich messages</a>, and <a href="#other-actions">Other actions</a>.</td></tr>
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
              <li>When a flow contains role or moderation actions, including the same actions on buttons, Discord registers the command with default member permissions for the matching Discord permissions: Manage Roles, Kick Members, Ban Members or Moderate Members. The required role gate still applies at run time, and server administrators can override command permissions in Discord.</li>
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

            <h3>Welcome and member leave</h3>
            <CodeBlock title="trigger-welcome.json" code={`{ "type": "welcome" }`} />
            <CodeBlock title="trigger-leave.json" code={`{ "type": "leave" }`} />
            <p>
              <code>welcome</code> runs when a member joins the server. <code>leave</code> runs when a member leaves. The member becomes the target for variables and member actions. A <code>send_message</code> with destination <code>current</code> uses the server system channel when the bot can post there, otherwise the first text channel where it can view and send. Set <code>destination</code> to <code>channel</code> to pick a channel yourself. Both triggers require the Server Members Intent.
            </p>

            <h3>Reaction</h3>
            <CodeBlock
              title="trigger-reaction.json"
              code={`{
  "type": "reaction",
  "reaction": {
    "emoji": "🔥",
    "action": "add",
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
                  <tr><td><code>emoji</code></td><td>Optional Unicode emoji or custom emoji in <code>name:id</code> or <code>name</code> form. Empty matches any reaction.</td></tr>
                  <tr><td><code>action</code></td><td><code>add</code>, <code>remove</code> or <code>both</code>. Default <code>both</code>.</td></tr>
                  <tr><td><code>ignoreBots</code></td><td>Boolean, default <code>true</code>.</td></tr>
                </tbody>
              </table>
            </div>

            <h3>Button, select menu and modal</h3>
            <CodeBlock
              title="trigger-components.json"
              code={`{
  "type": "button",
  "button": { "customId": "" }
}`}
            />
            <p>
              Use <code>type</code> <code>button</code>, <code>select</code> or <code>modal</code> with the matching object key. Set <code>customId</code> to match one component ID, or leave it empty to match any. Select menus and modals expose the chosen values or submitted fields as <code>{'{values}'}</code> and <code>{'{modal.fieldId}'}</code>. Button triggers with an empty <code>customId</code> ignore buttons managed by Zharforge, such as message buttons, giveaways and suggestions.
            </p>

            <h3>Role change</h3>
            <CodeBlock
              title="trigger-role.json"
              code={`{
  "type": "role",
  "role": {
    "action": "add",
    "roleId": "123456789012345678"
  }
}`}
            />
            <p>
              <code>action</code> is <code>add</code>, <code>remove</code> or <code>both</code> (default). Leave <code>roleId</code> empty to match any role. The changed role is available as <code>{'{role}'}</code> and <code>{'{roleName}'}</code>.
            </p>

            <h3>Thread created</h3>
            <CodeBlock title="trigger-thread.json" code={`{ "type": "thread" }`} />
            <p>
              Runs when a thread is created. The thread owner is the target, and the new thread is the current channel.
            </p>

            <h3>Voice state</h3>
            <CodeBlock
              title="trigger-voice.json"
              code={`{
  "type": "voice",
  "voice": {
    "action": "join",
    "channelId": ""
  }
}`}
            />
            <p>
              <code>action</code> is <code>join</code> (default), <code>leave</code>, <code>move</code> or <code>both</code> for join and leave. Leave <code>channelId</code> empty to match any voice channel. The channel is available as <code>{'{voiceChannel}'}</code>. Voice triggers require the Guild Voice States intent, which is enabled by default.
            </p>
          </Section>
    </>
  );
}
