import { AlertTriangle, BarChart3, FileJson, Info, KeyIcon, Star } from 'lucide-react';
import {
  BracesIcon,
  CodeBlock,
  MODERATION_ACTIONS,
  Note,
  ROLE_BUTTONS,
  Section
} from './shared.jsx';

export default function DocsReference() {
  return (
    <>
          <Section id="variables" eyebrow="11" title="Variables" icon={BracesIcon}>
            <p>
              Variables are replaced at run time in message content, embed title, description and footer, button labels, button responses, poll questions and answers, select labels and values, temp channel names, and kick, ban, timeout or button reasons. Unknown tokens are left unchanged.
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
                  <tr><td><code>{'{xp}'}</code></td><td>XP of the triggering user in this server. Missing XP reads as <code>0</code>.</td></tr>
                  <tr><td><code>{'{level}'}</code></td><td>Level calculated from user XP. Level 1 starts at 0 XP.</td></tr>
                  <tr><td><code>{'{balance}'}</code></td><td>Balance of the triggering user in this server. Missing balance reads as <code>0</code>.</td></tr>
                  <tr><td><code>{'{values}'}</code></td><td>Values chosen in a select menu or the clicked component ID, joined with commas when there are several.</td></tr>
                  <tr><td><code>{'{role}'}</code></td><td>Mention of the role that changed for a role trigger, or empty.</td></tr>
                  <tr><td><code>{'{roleName}'}</code></td><td>Name of that role, or empty.</td></tr>
                  <tr><td><code>{'{voiceChannel}'}</code></td><td>Mention of the connected or disconnected voice channel for a voice trigger, or empty.</td></tr>
                  <tr><td><code>{'{modal.fieldId}'}</code></td><td>Value submitted in that modal field. Unknown fields read as empty when the field exists in the modal context.</td></tr>
                  <tr><td><code>{'{userVar:key}'}</code></td><td>User-scoped variable for the triggering user in this server. Objects and arrays are rendered as JSON. Missing or empty values render as empty.</td></tr>
                  <tr><td><code>{'{serverVar:key}'}</code></td><td>Server-scoped variable for the current server. Objects and arrays are rendered as JSON.</td></tr>
                </tbody>
              </table>
            </div>
            <p>
              Variables work in text only. They are not evaluated inside URLs, channel IDs or role IDs.
            </p>
          </Section>

          <Section id="starboard" eyebrow="12" title="Starboard" icon={Star}>
            <p>
              Starboard reposts messages that collect enough reactions into a chosen channel. Configure it in Bot settings, not in flow JSON. Starboard needs the Message Content Intent.
            </p>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Setting</th><th>Behavior</th></tr>
                </thead>
                <tbody>
                  <tr><td><code>starboardChannelId</code></td><td>Numeric channel ID where starred messages are posted. Empty turns starboard off.</td></tr>
                  <tr><td><code>starboardThreshold</code></td><td>Whole number from 1 to 20, default 3. The message is posted or updated when the chosen reaction count reaches this value.</td></tr>
                  <tr><td><code>starboardEmoji</code></td><td>Unicode emoji or custom emoji in <code>name:id</code> form, default <code>⭐</code>.</td></tr>
                </tbody>
              </table>
            </div>
            <p>
              The runtime tracks each source message in the database, posts an embed with the author, text, link, first image attachment and channel, and updates the entry when reactions change or fall below the threshold. Messages in the starboard channel, bot messages and reactions from bots are ignored. Only public source channels are reposted: private threads and channels where <code>@everyone</code> lacks View Channel are skipped. The bot needs View Channel, Send Messages, Embed Links, Read Message History and Add Reactions in the source and starboard channels. Starred records, giveaways and suggestions are removed after 30 days, and records tied to a deleted message are cleaned up right away.
            </p>
          </Section>

          <Section id="analytics" eyebrow="13" title="Analytics" icon={BarChart3}>
            <p>
              Analytics is available from the bot sidebar and updates while the bot runs. The panel has four tabs:
            </p>
            <ul>
              <li><strong>Overview</strong>: total connected time, average ping, current ping, command executions, and quick cards for commands, servers and latency.</li>
              <li><strong>Commands</strong>: an hourly command activity chart and the command or trigger breakdown. The range switch shows the last 24 or 48 hours.</li>
              <li><strong>Servers</strong>: connected server total, combined member count, and the last five servers the bot joined or reported, with member counts and join dates.</li>
              <li><strong>Latency</strong>: hourly gateway ping in milliseconds with the selected range.</li>
            </ul>
            <p>
              Hourly samples are kept for 48 hours. Server member counts refresh while the bot is connected. Trigger labels such as <code>/hello</code>, keyword matches, reactions and welcome flows are counted when they execute.
            </p>
          </Section>

          <Section id="permissions" eyebrow="14" title="Discord setup" icon={KeyIcon}>
            <p>
              Create an application in the Discord Developer Portal, add a bot, and copy its token into Bot settings. The token is verified with Discord, encrypted, and never returned to the browser.
            </p>
            <h3>Invite permissions</h3>
            <p>
              The Invite link in Bot settings requests these server permissions: View Channels, Send Messages, Embed Links, Attach Files, Read Message History, Add Reactions, Manage Roles, Manage Channels, Kick Members, Ban Members and Moderate Members. If the bot was invited before newer permissions were included, invite it again with the new link or grant those permissions to its role manually.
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
                  <tr><td>Keyword triggers and starboard</td><td>Message Content Intent</td></tr>
                  <tr><td>Welcome, leave and role triggers</td><td>Server Members Intent</td></tr>
                  <tr><td>Reaction triggers</td><td>None beyond the default intents. The runtime requests Guild Messages and Guild Message Reactions automatically, and Message Content Intent is needed only when keyword triggers or starboard are configured.</td></tr>
                  <tr><td>Voice triggers</td><td>None privileged. The runtime requests Guild Voice States automatically.</td></tr>
                  <tr><td>Slash commands, buttons, select menus, modals, thread triggers, kick, ban, timeout and role actions</td><td>None beyond the default Guilds intent</td></tr>
                </tbody>
              </table>
            </div>
            <p>
              Enable intents in the Developer Portal under your application, then Bot, then Privileged Gateway Intents. Restart the bot after changing them. For instant slash command updates, set a Test Server ID in Bot settings. Without it, commands are registered globally and Discord may take a few minutes to show them.
            </p>
          </Section>

          <Section id="limits" eyebrow="15" title="Limits" icon={AlertTriangle}>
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
                  <tr><td>Select menu options</td><td>1 to 25 options; label, value and description up to 100 characters each</td></tr>
                  <tr><td>Poll question, answers and duration</td><td>300 characters, 2 to 10 answers up to 55 characters, 1 to 768 hours</td></tr>
                  <tr><td>Giveaway prize and description</td><td>200 and 1000 characters; 1 to 20 winners</td></tr>
                  <tr><td>Suggestion text</td><td>1000 characters</td></tr>
                  <tr><td>Modal title, fields and field label</td><td>45 characters, 1 to 5 fields, field label 45 characters</td></tr>
                  <tr><td>Variable key and value</td><td>1 to 48 key characters and 2000 value characters</td></tr>
                  <tr><td>XP amount and balance change</td><td>1 to 100000 and -1000000000 to 1000000000</td></tr>
                  <tr><td>Temp role, channel and giveaway duration</td><td>1 minute to 30 days (43200 minutes)</td></tr>
                  <tr><td>Timeout duration</td><td>1 minute to 28 days (40320 minutes)</td></tr>
                  <tr><td>Kick, ban or timeout reason</td><td>512 characters</td></tr>
                  <tr><td>Starboard threshold</td><td>1 to 20 reactions</td></tr>
                  <tr><td>Ban message deletion window</td><td>0 to 604800 seconds</td></tr>
                  <tr><td>Flow time limit and queue wait</td><td>30 seconds each by default (<code>FLOW_TIMEOUT_MS</code>, <code>FLOW_QUEUE_TIMEOUT_MS</code>)</td></tr>
                  <tr><td>Concurrent flows and queue per bot</td><td>10 and 100 by default (<code>MAX_CONCURRENT_FLOWS</code>, <code>MAX_QUEUED_FLOWS</code>)</td></tr>
                  <tr><td>Bot processes on host and per user</td><td>20 on the host and 5 per user by default (<code>MAX_BOT_PROCESSES</code>, <code>MAX_BOT_PROCESSES_PER_USER</code>)</td></tr>
                  <tr><td>Starboard, giveaway and suggestion records</td><td>Removed after 30 days of inactivity, or when their source message is deleted</td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="examples" eyebrow="16" title="Complete examples" icon={FileJson}>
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
              These two objects can be placed in the <code>actions</code> array of a flow. Both include the role gate <code>423456789012345678</code>. The first kicks the member with ID <code>323456789012345678</code>. The second bans the triggering member and deletes messages from the last day. Put them after any <code>send_message</code> if you want the channel to receive a notice first.
            </p>
            <CodeBlock title="moderation-actions.json" code={MODERATION_ACTIONS} />
            <Note warning>
              <p>
                A flow with <code>kick_member</code> or <code>ban_member</code> and an empty <code>targetUserId</code> targets the user who triggered it. A public slash command or keyword that contains either action lets every member with the required role use it on themselves. Set <code>targetUserId</code> for an explicit target and choose <code>requiredRoleId</code> carefully: the gate is mandatory for every role and moderation action, including button actions.
              </p>
            </Note>
          </Section>

          <Section id="troubleshooting" eyebrow="17" title="Common failures" icon={Info}>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr><th>Message or symptom</th><th>Fix</th></tr>
                </thead>
                <tbody>
                  <tr><td>Missing Permissions</td><td>Grant the permission named in the log, then move the bot role above the target role or member.</td></tr>
                  <tr><td>Unknown Channel or Missing Access</td><td>Check <code>channelId</code> and allow the bot to view and send messages in that channel.</td></tr>
                  <tr><td>Disallowed Intents on start</td><td>Enable Message Content Intent for keywords and starboard, and Server Members Intent for welcome flows, then restart the bot.</td></tr>
                  <tr><td>Ephemeral message only works with a slash command trigger</td><td>Use destination <code>current</code>, <code>channel</code> or <code>dm</code> for keyword and welcome flows.</td></tr>
                  <tr><td>This button is no longer active</td><td>The flow was disabled, deleted or replaced after the message was sent. Send a new message with the updated buttons.</td></tr>
                  <tr><td>The bot cannot target itself or the server owner cannot be kicked or banned</td><td>Discord protects the server owner and the bot account. Use a member account you are allowed to moderate.</td></tr>
                  <tr><td>Target user must be a Discord user ID or mention</td><td>Check <code>targetUserId</code> and the variable that fills it. A variable must resolve to a numeric user ID or mention before the action runs.</td></tr>
                  <tr><td>Target user variable resolved to an empty value</td><td>A configured <code>targetUserId</code> variable returned nothing. The action does not fall back to the triggering user. Set the variable before this action runs.</td></tr>
                  <tr><td>Could not find user ... in this server</td><td>The target user is not in the server or the ID is wrong. Use a current member ID and copy it with Developer Mode enabled.</td></tr>
                  <tr><td>Only members with the ... role can perform this action</td><td>The user who triggered the flow or clicked the button does not have <code>requiredRoleId</code>. Give them that role or choose a different role gate in the editor.</td></tr>
                  <tr><td>needs a required role ID or needs a required role</td><td>The flow or button has a member action without a role gate. Open the action in the builder, choose the role that may run it, and save the bot again.</td></tr>
                  <tr><td>Cannot send messages to this user</td><td>The user closed direct messages. Use a channel destination or ask them to allow DMs from server members.</td></tr>
                  <tr><td>Missing Permissions on timeout, temporary role or temporary channel</td><td>Grant Moderate Members, Manage Roles or Manage Channels. Move the bot role above the target role or member.</td></tr>
                  <tr><td>Starboard never posts</td><td>Check the channel ID, the reaction emoji setting and the threshold. Enable Message Content Intent for the bot. Starboard only reposts public source channels where <code>@everyone</code> can view the channel. The bot needs View Channel, Send Messages, Embed Links and Read Message History in both channels.</td></tr>
                  <tr><td>Poll, giveaway or suggestion fails in DM</td><td>Giveaways and suggestions require a server channel. Use destination <code>current</code> or <code>channel</code>. Polls accept <code>dm</code> only when the user allows DMs.</td></tr>
                  <tr><td>Modal does not open or fields are empty</td><td>A modal must be opened before the interaction is acknowledged. Keep <code>show_modal</code> as the first action for slash commands, and check that the modal field IDs match the <code>{'{modal.fieldId}'}</code> tokens.</td></tr>
                  <tr><td>Giveaway ends a few seconds late</td><td>Scheduled tasks are checked every 5 seconds. Expect a short delay around the exact end time.</td></tr>
                </tbody>
              </table>
            </div>
          </Section>
    </>
  );
}
