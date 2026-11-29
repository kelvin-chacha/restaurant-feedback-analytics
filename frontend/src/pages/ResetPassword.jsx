import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import client from '../api/client';
import { errorMessage } from '../lib/format';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const uid = params.get('uid') || '';
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const { data } = await client.post('/api/auth/reset-password/', { uid, token, new_password: password });
      setMessage(data.detail);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="auth-container">
      <div className="auth-card">
        <h1 className="auth-title">Choose a new password</h1>
        <p className="auth-subtitle">Use a strong password that you don’t use elsewhere.</p>
        {message ? <div className="alert alert-success" role="status">{message} <Link to="/login">Sign in</Link></div> : (
          <form onSubmit={submit}>
            {error && <div className="alert alert-error" role="alert">{error}</div>}
            {!uid || !token ? <div className="alert alert-error" role="alert">This reset link is incomplete. Request a new one.</div> : (
              <>
                <div className="form-group">
                  <label className="form-label" htmlFor="password">New password</label>
                  <input id="password" className="form-input" type="password" minLength="8" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <button className="btn btn-primary w-full" type="submit" disabled={pending}>{pending ? 'Updating…' : 'Update password'}</button>
              </>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
