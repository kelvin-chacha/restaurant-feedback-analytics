import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Footer from './components/Footer';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar from './components/Sidebar';
import About from './pages/About';
import ChangePassword from './pages/ChangePassword';
import Complaints from './pages/Complaints';
import Contact from './pages/Contact';
import Dashboard from './pages/Dashboard';
import Feedback from './pages/Feedback';
import ForgotPassword from './pages/ForgotPassword';
import Home from './pages/Home';
import Login from './pages/Login';
import Reports from './pages/Reports';
import ResetPassword from './pages/ResetPassword';
import Services from './pages/Services';
import Users from './pages/Users';
import WaiterRecord from './pages/WaiterRecord';

/* ============================================
   PUBLIC LAYOUT (with Navbar + Footer)
   ============================================ */
function PublicPage({ children, centered = false }) {
  return (
    <div className="page">
      <Navbar />
      <main className={`page-content${centered ? ' auth-page-content' : ''}`}>{children}</main>
      <Footer />
    </div>
  );
}

function HomePage() {
  return (
    <div className="page">
      <Navbar />
      <Home />
      <Footer />
    </div>
  );
}

function StaffPage({ children, role }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <ProtectedRoute role={role}>
      <div className="staff-layout">
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        {sidebarOpen && (
          <button
            type="button"
            className="sidebar-backdrop"
            aria-label="Close navigation menu"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <div className="staff-workspace">
          <header className="staff-mobile-header">
            <button
              type="button"
              className="staff-menu-toggle"
              aria-label={sidebarOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={sidebarOpen}
              aria-controls="staff-sidebar"
              onClick={() => setSidebarOpen((open) => !open)}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                {sidebarOpen
                  ? <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  : <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />}
              </svg>
            </button>
            <span>The Restaurant</span>
          </header>
          <main className="staff-main-content">{children}</main>
        </div>
      </div>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<PublicPage><About /></PublicPage>} />
        <Route path="/services" element={<PublicPage><Services /></PublicPage>} />
        <Route path="/contact" element={<PublicPage><Contact /></PublicPage>} />
        <Route path="/feedback" element={<PublicPage><Feedback /></PublicPage>} />

        {/* Auth pages use the public navigation and footer */}
        <Route path="/login" element={<PublicPage centered><Login /></PublicPage>} />
        <Route path="/forgot-password" element={<PublicPage centered><ForgotPassword /></PublicPage>} />
        <Route path="/reset-password" element={<PublicPage centered><ResetPassword /></PublicPage>} />

        {/* Staff — Navbar only, no footer */}
        <Route
          path="/change-password"
          element={<StaffPage><ChangePassword /></StaffPage>}
        />
        <Route
          path="/waiter/record"
          element={<StaffPage role="WAITER"><WaiterRecord /></StaffPage>}
        />
        <Route
          path="/waiter/complaints"
          element={<StaffPage role="WAITER"><Complaints /></StaffPage>}
        />
        <Route
          path="/manager/dashboard"
          element={<StaffPage role="MANAGER"><Dashboard /></StaffPage>}
        />
        <Route
          path="/manager/reports"
          element={<StaffPage role="MANAGER"><Reports /></StaffPage>}
        />
        <Route
          path="/manager/users"
          element={<StaffPage role="MANAGER"><Users /></StaffPage>}
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}