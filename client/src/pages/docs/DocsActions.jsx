import { Code2, Shield } from 'lucide-react';
import {
  BAN_BUTTON,
  CodeBlock,
  GIVEAWAY_ACTION,
  MODAL_ACTION,
  MouseIcon,
  Note,
  POLL_ACTION,
  RICH_MESSAGE,
  Section,
  SUGGESTION_ACTION,
  VARIABLE_ACTIONS,
  WorkflowIcon
} from './shared.jsx';

export default function DocsActions() {
  return (
    <>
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
              <code>send_message</code> posts text, an embed, uploaded files, buttons and an optional select menu. The action needs at least one of those things. Message text accepts Discord markdown, and the builder previews it live. Only the triggering user can be mentioned from message text; mentions of other users and roles are rendered without sending a notification.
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
                  <tr><td><code>select</code></td><td>Optional select menu object. See <a href="#rich-messages">Rich messages</a>.</td></tr>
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

          <Section id="rich-messages" eyebrow="08" title="Rich messages" icon={Code2}>
            <p>
              Rich messages add interactive components beyond plain text: select menus, polls, giveaways, suggestions and modals. The builder shows a preview of each one, and IDs for interactive components are generated automatically.
            </p>

            <h3>Select menu</h3>
            <p>
              Add a <code>select</code> object to a <code>send_message</code> action. A message can carry buttons and one select menu together. Values selected by members are passed to matching select triggers as <code>{'{values}'}</code>.
            </p>
            <CodeBlock title="select-menu.json" code={RICH_MESSAGE} />
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Field</th><th>Rules</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>enabled</code></td><td>Boolean. When <code>false</code>, the rest of the select object is cleared on save.</td></tr>
                  <tr><td><code>placeholder</code></td><td>Up to 150 characters. Defaults to <code>Choose an option</code>.</td></tr>
                  <tr><td><code>minValues</code> and <code>maxValues</code></td><td>0 to options count and 1 to options count. Default 1. Minimum cannot exceed maximum.</td></tr>
                  <tr><td><code>options</code></td><td>1 to 25 options. Each option has a required <code>label</code> up to 100 characters, an optional unique <code>value</code> up to 100 characters (defaults to label) and an optional <code>description</code> up to 100 characters. Supports variables.</td></tr>
                </tbody>
              </table>
            </div>

            <h3>Poll</h3>
            <p>
              <code>send_poll</code> posts a native Discord poll. Destination can be <code>current</code>, <code>channel</code> or <code>dm</code>. The question is up to 300 characters, answers are 2 to 10 entries up to 55 characters each, and duration is 1 to 768 hours. <code>allowMultiselect</code> allows several answers.
            </p>
            <CodeBlock title="poll-action.json" code={POLL_ACTION} />

            <h3>Giveaway</h3>
            <p>
              <code>start_giveaway</code> posts an embed with an entry button. Destination can be <code>current</code> or <code>channel</code>. The giveaway is stored in the database and ends after <code>durationMinutes</code> (1 minute to 30 days), picking up to 20 winners. Members enter or leave with the button, and the ended embed lists the winners. Scheduled checks run about every 5 seconds, so the end time can lag by a few seconds. The bot needs View Channel, Send Messages, Embed Links and Read Message History in the giveaway channel.
            </p>
            <CodeBlock title="giveaway-action.json" code={GIVEAWAY_ACTION} />

            <h3>Suggestion</h3>
            <p>
              <code>send_suggestion</code> posts an embed with up and down buttons. Destination can be <code>current</code> or <code>channel</code>. Votes are stored in the database and the counts update on the message. Text is limited to 1000 characters.
            </p>
            <CodeBlock title="suggestion-action.json" code={SUGGESTION_ACTION} />

            <h3>Modal</h3>
            <p>
              <code>show_modal</code> opens a Discord modal with 1 to 5 fields. It works after a slash command, button, select menu or modal trigger. In a slash command flow it must be the first action, and the flow can contain only one modal. When a slash command flow starts with <code>show_modal</code>, the runtime does not defer the command response, so the modal opens immediately. Field values are available to later actions as <code>{'{modal.fieldId}'}</code>. Leave <code>customId</code> empty to use the generated modal ID; set a custom value to match a <code>modal</code> trigger.
            </p>
            <CodeBlock title="modal-action.json" code={MODAL_ACTION} />
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Modal field</th><th>Rules</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>id</code></td><td>Letters, numbers, hyphens or underscores. Must be unique inside the modal.</td></tr>
                  <tr><td><code>label</code></td><td>Required, up to 45 characters.</td></tr>
                  <tr><td><code>style</code></td><td><code>short</code> (default) or <code>paragraph</code>.</td></tr>
                  <tr><td><code>placeholder</code></td><td>Optional, up to 100 characters.</td></tr>
                  <tr><td><code>required</code></td><td>Boolean, default <code>true</code>.</td></tr>
                  <tr><td><code>maxLength</code></td><td>0 to 4000. 0 means Discord default.</td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="other-actions" eyebrow="09" title="Other actions" icon={Shield}>
            <p>
              By default these actions target the user whose event triggered the flow. For buttons, the default target is the user who clicked the button instead. Member actions can also target another server member, and every role or moderation action requires a role gate for the user who runs it.
            </p>

            <h3>Target user and role check</h3>
            <p>
              <code>add_role</code>, <code>remove_role</code>, <code>kick_member</code>, <code>ban_member</code>, <code>temp_role</code> and <code>timeout_member</code> accept two fields:
            </p>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Field</th><th>Rules</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>targetUserId</code></td><td>Empty by default, which targets the triggering user or clicking member. Accepts a numeric Discord user ID, a mention such as <code>&lt;@323456789012345678&gt;</code>, or a variable that resolves to one, such as <code>{'{values}'}</code> or <code>{'{modal.userId}'}</code>. The user must be a current member of the server. If a configured target variable resolves to an empty value, the action fails instead of falling back to the triggering user. Up to 100 characters.</td></tr>
                  <tr><td><code>requiredRoleId</code></td><td>Required for every role and moderation action. Must be a numeric Discord role ID. Only users who have that role can run the action. The check applies to the user who triggered the flow or clicked the button, not to the target user. The server owner is not exempt. Saving a flow without this gate fails validation.</td></tr>
                </tbody>
              </table>
            </div>
            <Note>
              <p>
                Bot role hierarchy, server owner protection and the bot self-protection still apply to the resolved target. A failed role check stops the action before Discord is called, and the error is written to Live logs or shown in the button response. A missing or invalid <code>requiredRoleId</code> fails both validation and the runtime check.
              </p>
            </Note>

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
  "roleId": "123456789012345678",
  "requiredRoleId": "423456789012345678"
}`}
            />
            <p>
              Set <code>type</code> to <code>remove_role</code> to take the role away. <code>roleId</code> must be a numeric Discord role ID. The bot needs Manage Roles, and its highest role must be above the target role. Discord rejects managed roles and roles above the bot. Use <code>targetUserId</code> to give or remove the role for another member. <code>requiredRoleId</code> is mandatory and selects which role may run the action.
            </p>

            <h3>Kick member</h3>
            <CodeBlock
              title="kick-action.json"
              code={`{
  "type": "kick_member",
  "id": "kick-action-01",
  "requiredRoleId": "423456789012345678",
  "reason": "Repeated rule violations on {server}"
}`}
            />
            <p>
              Calls Discord&apos;s member kick with an optional audit log reason of up to 512 characters. The member is removed from the server and can rejoin with a new invite. The bot needs Kick Members, and its highest role must be above the target member. The server owner and the bot itself cannot be kicked. Set <code>targetUserId</code> to kick a specific member. <code>requiredRoleId</code> is mandatory and selects which role may run the action.
            </p>

            <h3>Ban member</h3>
            <CodeBlock
              title="ban-action.json"
              code={`{
  "type": "ban_member",
  "id": "ban-action-01",
  "requiredRoleId": "423456789012345678",
  "reason": "Serious rule violations",
  "deleteMessageSeconds": 86400
}`}
            />
            <p>
              Bans the member and blocks them from rejoining until the ban is removed in Discord. <code>reason</code> is optional and limited to 512 characters. <code>deleteMessageSeconds</code> is a whole number from 0 to 604800, default 0: Discord deletes messages this user sent in the given number of seconds before the ban. The values 3600, 21600, 43200, 86400, 259200 and 604800 match the choices in the editor. The bot needs Ban Members, and its highest role must be above the target member. The server owner and the bot itself cannot be banned. Set <code>targetUserId</code> to ban a specific member. <code>requiredRoleId</code> is mandatory and selects which role may run the action.
            </p>

            <h3>Variables, XP and balance</h3>
            <CodeBlock title="variable-actions.json" code={VARIABLE_ACTIONS} />
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Action</th><th>Fields</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>set_variable</code></td><td><code>scope</code> is <code>user</code> (default) or <code>server</code>. <code>key</code> uses 1 to 48 letters, numbers, dots, hyphens or underscores. <code>operation</code> is <code>set</code> (default), <code>add</code> or <code>delete</code>. <code>value</code> is up to 2000 characters; for <code>add</code> it must be a number. Values persist in the database and read back with <code>{'{userVar:key}'}</code> or <code>{'{serverVar:key}'}</code>.</td></tr>
                  <tr><td><code>add_xp</code></td><td>Whole number from 1 to 100000, default 10. Adds XP to the user and updates <code>{'{xp}'}</code> and <code>{'{level}'}</code>. Level starts at 1 and grows with XP.</td></tr>
                  <tr><td><code>add_balance</code></td><td>Whole number from -1000000000 to 1000000000, default 10. Updates <code>{'{balance}'}</code>.</td></tr>
                </tbody>
              </table>
            </div>

            <h3>Temporary role, timeout and channel</h3>
            <p>
              Temporary actions store a scheduled task in the database. The runtime checks due tasks every 5 seconds, so cleanup happens shortly after the duration ends. Tasks survive bot restarts. A task that fails stays queued and is retried on the next check instead of being discarded.
            </p>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Action</th><th>Fields</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>temp_role</code></td><td><code>roleId</code>, mandatory <code>requiredRoleId</code> and <code>durationMinutes</code> from 1 minute to 30 days (default 60). Adds the role now and removes it when the task is due. Supports <code>targetUserId</code>; removal is scheduled for the resolved target. If the target already has the role permanently, the action skips scheduling a removal. The bot needs Manage Roles and a role above the target role.</td></tr>
                  <tr><td><code>timeout_member</code></td><td>Mandatory <code>requiredRoleId</code>, <code>durationMinutes</code> from 1 minute to 28 days (default 10) and optional <code>reason</code> up to 512 characters. Supports <code>targetUserId</code>. The bot needs Moderate Members and a role above the target member.</td></tr>
                  <tr><td><code>temp_channel</code></td><td><code>name</code> up to 90 characters, <code>kind</code> <code>text</code> (default) or <code>voice</code>, <code>private</code> boolean, and <code>durationMinutes</code> from 1 minute to 30 days (default 60). Creates the channel now and deletes it when due. The bot needs Manage Channels.</td></tr>
                </tbody>
              </table>
            </div>
            <Note warning>
              <p>
                A member action with an empty <code>targetUserId</code> acts on the user who triggered the flow. A public slash command or keyword that kicks or bans without <code>targetUserId</code> applies it to the person who used that command or wrote that keyword. Set <code>targetUserId</code> for a clear target and <code>requiredRoleId</code> to choose which staff role can run the action. The role gate is mandatory for every role and moderation action, so flows without it cannot be saved.
              </p>
            </Note>
          </Section>

          <Section id="buttons" eyebrow="10" title="Buttons" icon={MouseIcon}>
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
                  <tr><td><code>targetUserId</code></td><td>Optional for role, kick and ban buttons. Empty by default, which targets the clicking member. Accepts a user ID, mention or variable that resolves to one. Up to 100 characters.</td></tr>
                  <tr><td><code>requiredRoleId</code></td><td>Required for role, kick and ban buttons. Must be a numeric role ID. Only clicking members who have that role can run the action. Saving a button without this gate fails validation.</td></tr>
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
  "requiredRoleId": "987654321098765432",
  "response": "You now have the announcements role."
}`}
            />
            <p>
              Use <code>remove_role</code> to reverse it. By default the role is added to or removed from the member who clicked the button. Set <code>targetUserId</code> to act on another member. <code>requiredRoleId</code> is mandatory and limits the action to members with that role.
            </p>

            <h3>Kick and ban buttons</h3>
            <CodeBlock title="ban-button.json" code={BAN_BUTTON} />
            <p>
              For <code>kick_member</code>, omit <code>deleteMessageSeconds</code>. The resolved target is kicked or banned after the interaction is acknowledged. If the target is not set, the clicking member is used. If Discord rejects the operation or the role check fails, the confirmation is replaced by an error explaining why.
            </p>
            <Note warning>
              <p>
                Anyone who can see a message can press its action buttons. Ephemeral responses only hide the reply; they do not restrict who may click. Role, kick and ban buttons require a required role, which limits who may use them. Post those buttons only in staff channels and choose a role that matches the staff who should run the action.
              </p>
            </Note>
            <p>
              Button clicks have no flow cooldown. Each press asks Discord to run the action again, and Discord&apos;s own rate limits apply. Button IDs are internal custom IDs generated from the action and button IDs; you do not need to set them, and imported buttons receive new IDs.
            </p>
            <p>
              To run a full flow from a button instead of the configured click action, add a <a href="#triggers">button trigger</a> with the exact <code>customId</code> of a component that another bot or application posted. Buttons from <code>send_message</code>, giveaways and suggestions use generated Zharforge custom IDs starting with <code>zf:</code>, <code>zfg:</code> or <code>zfs:</code>. Those managed buttons always run their configured click behavior first, and button triggers with an empty <code>customId</code> ignore them. A fixed <code>customId</code> matches only an unmanaged component with that exact ID.
            </p>
          </Section>
    </>
  );
}
