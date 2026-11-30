import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ConfirmDialog from './ConfirmDialog';

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [logoutConfirmationOpen, setLogoutConfirmationOpen] = useState(false);
  const links = user?.role === 'MANAGER'
    ? [
      { to: '/manager/dashboard', label: 'Dashboard', icon: 'grid' },
      { to: '/waiter/complaints', label: 'Complaints', icon: 'message' },
      { to: '/manager/reports', label: 'Reports', icon: 'chart' },
      { to: '/manager/users', label: 'Users', icon: 'users' },
      { to: '/change-password', label: 'Settings', icon: 'settings' },
    ]
    : [
      { to: '/waiter/record', label: 'Record Feedback', icon: 'edit' },
      { to: '/waiter/complaints', label: 'Complaints', icon: 'message' },
      { to: '/change-password', label: 'Settings', icon: 'settings' },
    ];

  async function handleLogout() {
    setLogoutConfirmationOpen(false);
    await logout();
    navigate('/login');
  }

  function requestLogout() {
    onClose();
    setLogoutConfirmationOpen(true);
  }

  return (
    <aside id="staff-sidebar" className={`staff-sidebar${open ? ' is-open' : ''}`} aria-label="Staff navigation">
      <style>{`
        @media (max-width: 768px) {
          #staff-sidebar { background: #FFFFFF !important; color: #1D1D1F !important; }
          #staff-sidebar .sidebar-link,
          #staff-sidebar .sidebar-profile,
          #staff-sidebar .sidebar-logout {
            background: #FFFFFF !important;
            color: #1D1D1F !important;
            min-height: 44px;
          }
          #staff-sidebar .sidebar-link:hover,
          #staff-sidebar .sidebar-link:active,
          #staff-sidebar .sidebar-link.is-active {
            background: #E6F2F8 !important;
            color: #1D1D1F !important;
          }
          #staff-sidebar .sidebar-logout { min-width: 44px; }
        }
      `}</style>
      <Link className="sidebar-brand" to="/" onClick={() => {
        onClose();
      }}>
        <span className="sidebar-brand-mark" aria-hidden="true">R</span>
        <span>
          <strong>The Restaurant</strong>
          <small>Guest experience</small>
        </span>
      </Link>

      <p className="sidebar-section-label">Workspace</p>
      <nav className="sidebar-nav">
        {links.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/manager/dashboard' || to === '/waiter/record'}
            className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`}
            onClick={onClose}
          >
            <SidebarIcon name={icon} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-profile">
        <span className="sidebar-avatar" aria-hidden="true">
          {(user?.full_name || 'S').trim().charAt(0).toUpperCase()}
        </span>
        <span className="sidebar-user-copy">
          <strong>{user?.full_name || 'Staff member'}</strong>
          <small>{user?.role === 'MANAGER' ? 'Manager' : 'Waiter'}</small>
        </span>
        <button className="sidebar-logout" type="button" onClick={requestLogout} aria-label="Log out">
          <SidebarIcon name="logout" />
        </button>
      </div>
      <ConfirmDialog
        open={logoutConfirmationOpen}
        title="Log out?"
        message="Are you sure you want to log out?"
        confirmText="Log out"
        cancelText="Cancel"
        tone="info"
        onConfirm={handleLogout}
        onCancel={() => setLogoutConfirmationOpen(false)}
      />
    </aside>
  );
}

function SidebarIcon({ name }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    message: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" /></>,
    chart: <><path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-5 5" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8z" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
    logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>,
  };

  return (
    <svg
      className="sidebar-icon"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
