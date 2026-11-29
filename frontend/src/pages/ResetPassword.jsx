import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import client from '../api/client';
import { errorMessage } from '../lib/format';

export default function ResetPassword() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || '';
  const token = location.state?.resetToken || '';
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    setPending(true);
    try {
      await client.post('/api/auth/reset-password/', {
        email,
        token,
        new_password: password,
      });
      navigate('/login', { replace: true, state: { passwordResetSuccess: true } });
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="auth-container">
      <div className="auth-card">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-accent">Password recovery · Step 3 of 3</p>
        <h1 className="auth-title">Choose a new password</h1>
        <p className="auth-subtitle">Create a strong password for {email || 'your account'}.</p>
        {!email || !token ? (
          <>
            <div className="alert alert-error" role="alert">Your verification has expired or is missing. Request a new code to continue.</div>
            <Link className="btn btn-primary w-full" to="/forgot-password">Start again</Link>
          </>
        ) : (
          <form onSubmit={submit}>
            {error && <div className="alert alert-error" role="alert">{error}</div>}
            <div className="form-group">
              <label className="form-label" htmlFor="new-password">New password</label>
              <input
                id="new-password"
                className="form-input"
                type="password"
                minLength="8"
                required
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="confirm-password">Confirm new password</label>
              <input
                id="confirm-password"
                className="form-input"
                type="password"
                minLength="8"
                required
                autoComplete="new-password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </div>
            <button className="btn btn-primary w-full" type="submit" disabled={pending}>
              {pending ? 'Updating…' : 'Reset password'}
            </button>
          </form>
        )}
        <p className="mt-5 text-center text-sm"><Link to="/login">Back to sign in</Link></p>
      </div>
    </section>
  );
}
