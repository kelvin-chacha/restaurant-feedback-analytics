import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/format';

export default function Login() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [values, setValues] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event) {
    event.preventDefault();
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
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-accent">Staff portal</p>
        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-subtitle">Sign in to continue to your restaurant workspace.</p>
        {location.state?.passwordResetSuccess && (
          <div className="alert alert-success" role="status">Your password has been reset. You can now sign in.</div>
        )}
        <form onSubmit={submit}>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email address</label>
            <input id="email" className="form-input" type="email" autoComplete="username" required value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <input id="password" className="form-input" type="password" autoComplete="current-password" required value={values.password} onChange={(e) => setValues({ ...values, password: e.target.value })} />
          </div>
          <div className="mb-5 text-right"><Link to="/forgot-password" className="text-sm">Forgot password?</Link></div>
          <button className="btn btn-primary w-full" type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </div>
    </section>
  );
}
