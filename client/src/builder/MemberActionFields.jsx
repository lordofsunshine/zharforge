import { ShieldCheck, UserRound } from 'lucide-react';

export function MemberActionFields({ action, onPatch, discordOptions, idPrefix }) {
  const roles = discordOptions?.roles || [];
  const selectedRole = roles.some((role) => role.id === action.requiredRoleId) ? action.requiredRoleId : '';
  return (
    <div className="extra-grid extra-grid-two member-action-fields">
      <div className="field">
        <label htmlFor={`${idPrefix}-target-${action.id}`}>Target user (optional)</label>
        <div className="input-icon-wrap">
          <UserRound size={16} />
          <input
            id={`${idPrefix}-target-${action.id}`}
            className="input input-mono input-with-icon"
            type="text"
            value={action.targetUserId || ''}
            onChange={(event) => onPatch({ targetUserId: event.target.value.slice(0, 100) })}
            placeholder="Default: user who triggered the flow"
            maxLength={100}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <span className="field-hint">Discord user ID, mention or variable such as {'{values}'}. Leave empty to target the user who triggered the flow or clicked the button.</span>
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-required-role-${action.id}`}>Only members with role (optional)</label>
        {roles.length > 0 && (
          <select
            className="select"
            aria-label="Required role from the test server"
            value={selectedRole}
            onChange={(event) => onPatch({ requiredRoleId: event.target.value })}
          >
            <option value="">Any member</option>
            {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
          </select>
        )}
        <div className="input-icon-wrap">
          <ShieldCheck size={16} />
          <input
            id={`${idPrefix}-required-role-${action.id}`}
            className="input input-mono input-with-icon"
            type="text"
            inputMode="numeric"
            value={action.requiredRoleId || ''}
            onChange={(event) => onPatch({ requiredRoleId: event.target.value.replace(/[^\d]/g, '').slice(0, 20) })}
            placeholder="Any member"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <span className="field-hint">When set, only members with this role can run the action. Leave empty to allow everyone.</span>
      </div>
    </div>
  );
}
