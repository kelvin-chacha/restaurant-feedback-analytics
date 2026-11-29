import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand">The Restaurant</Link>

      <ul className={`navbar-nav${open ? ' open' : ''}`} onClick={() => setOpen(false)}>
        {!user && (
          <>
            <li><NavLink to="/">Home</NavLink></li>
            <li><NavLink to="/about">About</NavLink></li>
            <li><NavLink to="/services">Services</NavLink></li>
            <li><NavLink to="/menu">Menu</NavLink></li>
            <li><NavLink to="/contact">Contact</NavLink></li>
            <li><NavLink to="/feedback">Feedback</NavLink></li>
          </>
        )}
        {user && (user.role === 'WAITER' || user.role === 'MANAGER') && (
          <>
            <li><NavLink to="/waiter/record">Record Feedback</NavLink></li>
            <li><NavLink to="/waiter/complaints">Complaints</NavLink></li>
          </>
        )}
        {user && user.role === 'MANAGER' && (
          <>
            <li><NavLink to="/manager/dashboard">Dashboard</NavLink></li>
            <li><NavLink to="/manager/reports">Reports</NavLink></li>
            <li><NavLink to="/manager/users">Users</NavLink></li>
          </>
        )}
      </ul>

      <div className="navbar-actions">
        {user ? (
          <>
            <span style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
              {user.full_name}
            </span>
            <button className="btn btn-secondary btn-sm" onClick={handleLogout}>
              Log out
            </button>
          </>
        ) : (
          <Link to="/login" className="btn btn-primary btn-sm">Log in</Link>
        )}
      </div>

      <button
        className="navbar-toggle"
        onClick={() => setOpen(!open)}
        aria-label="Toggle menu"
      >
        <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          {open
            ? <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            : <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          }
        </svg>
      </button>
    </nav>
  );
}
