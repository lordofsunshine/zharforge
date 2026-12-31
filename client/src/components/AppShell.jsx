import { Link, useNavigate } from 'react-router-dom';
import { LayoutGrid, LogOut, Plus } from 'lucide-react';
import { Logo } from './Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useBusy } from '../lib/useBusy.js';
import { displayName, userAvatarUrl } from '../lib/utils.js';

export function AppShell({ children, onCreate, createDisabled = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, beginLogout, endLogout] = useBusy(false);

  const handleLogout = async () => {
    if (!beginLogout()) return;
    await logout();
    await endLogout();
    navigate('/', { viewTransition: true });
  };

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <Link to="/app" viewTransition className="sidebar-brand" aria-label="Zharforge dashboard">
          <Logo />
        </Link>

        <div className="sidebar-section">
          <div className="sidebar-label">Workspace</div>
          <Link to="/app" viewTransition className="sidebar-link active">
            <LayoutGrid size={18} />
            <span>My bots</span>
          </Link>
          <button type="button" className="sidebar-link" onClick={onCreate} disabled={createDisabled}>
            <Plus size={18} />
            <span>New bot</span>
          </button>
        </div>

        <div className="sidebar-spacer" />

        <div className="sidebar-user">
          <img className="avatar avatar-sm" src={userAvatarUrl(user, 64)} alt="" />
          <div className="sidebar-user-info">
            <strong>{displayName(user)}</strong>
            <span>@{user?.username}</span>
          </div>
          <button type="button" className={`icon-btn${loggingOut ? ' is-busy' : ''}`} title="Log out" onClick={handleLogout} disabled={loggingOut}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <main className="app-main">{children}</main>
    </div>
  );
}
