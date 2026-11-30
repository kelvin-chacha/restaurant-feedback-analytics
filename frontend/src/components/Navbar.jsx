import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Alert from './Alert';
import ConfirmDialog from './ConfirmDialog';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [logoutConfirmationOpen, setLogoutConfirmationOpen] = useState(false);

  // Close menu on route change
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // Close on Escape + lock body scroll when open
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    if (open) {
      document.addEventListener('keydown', handleKey);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  const requestLogout = () => {
    setOpen(false);
    setLogoutConfirmationOpen(true);
  };

  const handleLogout = async () => {
    setLogoutConfirmationOpen(false);
    await logout();
    navigate('/login');
  };

  // Public links
  const publicLinks = [
    { to: '/', label: 'Home', end: true },
    { to: '/about', label: 'About' },
    { to: '/services', label: 'Services' },
    { to: '/contact', label: 'Contact' },
    { to: '/feedback', label: 'Feedback' },
  ];

  // Staff links
  const staffLinks = [];
  if (user && (user.role === 'WAITER' || user.role === 'MANAGER')) {
    staffLinks.push(
      { to: '/waiter/record', label: 'Record Feedback' },
      { to: '/waiter/complaints', label: 'Complaints' }
    );
  }
  if (user && user.role === 'MANAGER') {
    staffLinks.push(
      { to: '/manager/dashboard', label: 'Dashboard' },
      { to: '/manager/reports', label: 'Reports' },
      { to: '/manager/users', label: 'Users' }
    );
  }

  const navLinks = user ? staffLinks : publicLinks;

  return (
    <>
    <nav className="navbar">
      <style>{`
        @media (max-width: 768px) {
          .navbar-nav.open { background: #FFFFFF !important; }
          .navbar-nav.open > li > a,
          .navbar-nav.open .navbar-mobile-logout {
            align-items: center;
            background: #FFFFFF !important;
            color: #1D1D1F !important;
            display: flex;
            min-height: 44px;
          }
          .navbar-nav.open > li > a:hover,
          .navbar-nav.open > li > a:active {
            background: #E6F2F8 !important;
            color: #1D1D1F !important;
          }
          .navbar-nav.open .navbar-mobile-auth > a {
            align-items: center;
            background: #0077B6 !important;
            color: #FFFFFF !important;
            display: flex;
            justify-content: center;
            min-height: 44px;
            width: 100%;
          }
          .navbar-nav.open .navbar-mobile-auth > a:hover {
            background: #005F91 !important;
            color: #FFFFFF !important;
          }
          .navbar-nav.open .navbar-mobile-auth > a:active {
            background: #004B73 !important;
            color: #FFFFFF !important;
          }
          .navbar-nav.open .navbar-mobile-logout {
            width: 100%;
          }
          .navbar-nav.open .navbar-mobile-user {
            color: #1D1D1F !important;
          }
        }
      `}</style>
      <Link to="/" className="navbar-brand" onClick={() => setOpen(false)}>
        The Restaurant
      </Link>

      <ul id="primary-navigation" className={`navbar-nav${open ? ' open' : ''}`}>
        {navLinks.map((link) => (
          <li key={link.to}>
            <NavLink
              to={link.to}
              end={link.end}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </NavLink>
          </li>
        ))}

        {/* Mobile-only auth actions inside the menu */}
        <li className="navbar-mobile-auth">
          {user ? (
            <>
              <span className="navbar-mobile-user">{user.full_name}</span>
              <button
                className="btn btn-secondary btn-sm navbar-mobile-logout"
                onClick={requestLogout}
              >
                Log out
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="btn btn-primary btn-sm navbar-mobile-login"
              onClick={() => setOpen(false)}
            >
              Log in
            </Link>
          )}
        </li>
      </ul>

      <div className="navbar-actions">
        {user ? (
          <>
            <span className="navbar-user-name">{user.full_name}</span>
            <button
              className="btn btn-secondary btn-sm navbar-desktop-logout"
              onClick={requestLogout}
            >
              Log out
            </button>
          </>
        ) : (
          <Link to="/login" className="btn btn-primary btn-sm">
            Log in
          </Link>
        )}
      </div>

      <button
        className="navbar-toggle"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        aria-controls="primary-navigation"
      >
        <svg
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          {open ? (
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          ) : (
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 6h16M4 12h16M4 18h16"
            />
          )}
        </svg>
      </button>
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
    </nav>
    {location.state?.passwordChangeSuccess && (
      <Alert tone="success">Your password has been changed.</Alert>
    )}
    </>
  );
}