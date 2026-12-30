export function Logo({ compact = false }) {
  return (
    <span className="brand">
      <span className="brand-mark">
        <svg viewBox="0 0 64 64" width="19" height="19" aria-hidden="true" focusable="false">
          <path d="M16 15H48V22L29 42H48V50H16V43L35 23H16Z" fill="currentColor" />
        </svg>
      </span>
      {!compact && (
        <span className="brand-word">
          zhar<span>forge</span>
        </span>
      )}
    </span>
  );
}
