import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Footer from './components/Footer';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import About from './pages/About';
import ChangePassword from './pages/ChangePassword';
import Complaints from './pages/Complaints';
import Contact from './pages/Contact';
import Dashboard from './pages/Dashboard';
import Feedback from './pages/Feedback';
import ForgotPassword from './pages/ForgotPassword';
import Home from './pages/Home';
import Login from './pages/Login';
import Menu from './pages/Menu';
import Reports from './pages/Reports';
import ResetPassword from './pages/ResetPassword';
import Services from './pages/Services';
import Users from './pages/Users';
import WaiterRecord from './pages/WaiterRecord';

function SiteLayout({ children }) {
  return (
    <div className="page">
      <Navbar />
      {children}
      <Footer />
    </div>
  );
}

function PublicPage({ children }) {
  return <SiteLayout><main className="page-content">{children}</main></SiteLayout>;
}

function StaffPage({ children, role }) {
  return (
    <ProtectedRoute role={role}>
      <SiteLayout><main className="page-content"><div className="main-content">{children}</div></main></SiteLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<SiteLayout><Home /></SiteLayout>} />
        <Route path="/about" element={<PublicPage><About /></PublicPage>} />
        <Route path="/services" element={<PublicPage><Services /></PublicPage>} />
        <Route path="/menu" element={<PublicPage><Menu /></PublicPage>} />
        <Route path="/contact" element={<PublicPage><Contact /></PublicPage>} />
        <Route path="/feedback" element={<PublicPage><Feedback /></PublicPage>} />
        <Route path="/login" element={<PublicPage><Login /></PublicPage>} />
        <Route path="/forgot-password" element={<PublicPage><ForgotPassword /></PublicPage>} />
        <Route path="/reset-password" element={<PublicPage><ResetPassword /></PublicPage>} />
        <Route path="/change-password" element={<StaffPage><ChangePassword /></StaffPage>} />
        <Route path="/waiter/record" element={<StaffPage role="WAITER"><WaiterRecord /></StaffPage>} />
        <Route path="/waiter/complaints" element={<StaffPage role="WAITER"><Complaints /></StaffPage>} />
        <Route path="/manager/dashboard" element={<StaffPage role="MANAGER"><Dashboard /></StaffPage>} />
        <Route path="/manager/reports" element={<StaffPage role="MANAGER"><Reports /></StaffPage>} />
        <Route path="/manager/users" element={<StaffPage role="MANAGER"><Users /></StaffPage>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
