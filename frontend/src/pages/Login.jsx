import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import client from '../api/client';
import Alert from '../components/Alert';
import PasswordInput from '../components/PasswordInput';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/format';

export default function Login() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [values, setValues] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  function dismissSessionExpired() {
    if (!location.state?.sessionExpired) return;
    const remainingState = { ...location.state };
    delete remainingState.sessionExpired;
    navigate(location.pathname, {
      replace: true,
      state: Object.keys(remainingState).length ? remainingState : null,
    });
  }

  async function submit(event) {
    event.preventDefault();
    dismissSessionExpired();
    setPending(true);
    setError('');
    try {
      const { data } = await client.post('/api/auth/login/', values);
      login(data.token, data.user);
      if (data.user.must_change_password) navigate('/change-password', { replace: true });
      else navigate(data.user.role === 'MANAGER' ? '/manager/dashboard' : '/waiter/record', { replace: true });
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="auth-container">
      <div className="auth-card">
        <h1 className="auth-title text-center">Login</h1>
        {location.state?.passwordResetSuccess && (
          <Alert tone="success">Your password has been reset. You can now sign in.</Alert>
        )}
        {location.state?.sessionExpired && (
          <Alert tone="info">Your session has expired.</Alert>
        )}
        <form onSubmit={submit}>
          {error && <Alert tone="error">{error}</Alert>}
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email</label>
            <div className="input-with-icon">
              <InputIcon name="mail" />
              <input id="email" className="form-input" type="email" autoComplete="username" required value={values.email} onChange={(e) => { dismissSessionExpired(); setValues({ ...values, email: e.target.value }); }} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <PasswordInput id="password" autoComplete="current-password" required leadingIcon value={values.password} onChange={(e) => { dismissSessionExpired(); setValues({ ...values, password: e.target.value }); }} />
          </div>
          <div className="login-forgot-link"><Link to="/forgot-password">Forgot password?</Link></div>
          <button className="btn btn-primary full-width" type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Login'}</button>
        </form>
      </div>
    </section>
  );
}

function InputIcon() {
  return (
    <svg className="input-icon" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}
