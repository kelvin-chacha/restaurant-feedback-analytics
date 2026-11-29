import { useState } from 'react';
import { Link } from 'react-router-dom';
import client from '../api/client';
import { errorMessage } from '../lib/format';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const { data } = await client.post('/api/auth/forgot-password/', { email });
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
        <h1 className="auth-title">Reset your password</h1>
        <p className="auth-subtitle">Enter your account email and we’ll send a reset link if it’s registered.</p>
        {message ? <div className="alert alert-info" role="status">{message}</div> : (
          <form onSubmit={submit}>
            {error && <div className="alert alert-error" role="alert">{error}</div>}
            <div className="form-group">
              <label className="form-label" htmlFor="email">Email address</label>
              <input id="email" className="form-input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button className="btn btn-primary w-full" type="submit" disabled={pending}>{pending ? 'Sending…' : 'Send reset link'}</button>
          </form>
        )}
        <p className="mt-5 text-center text-sm"><Link to="/login">Back to sign in</Link></p>
      </div>
    </section>
  );
}
