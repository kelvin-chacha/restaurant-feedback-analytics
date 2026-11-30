import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import client from '../api/client';
import Alert from '../components/Alert';
import PasswordInput from '../components/PasswordInput';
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
        <h1 className="auth-title text-center">Reset Password</h1>
        {!email || !token ? (
          <>
            <Alert tone="error">Verification expired. Request a new code.</Alert>
            <Link className="btn btn-primary full-width" to="/forgot-password">Start again</Link>
          </>
        ) : (
          <form onSubmit={submit}>
            {error && <Alert tone="error">{error}</Alert>}
            <div className="form-group">
              <label className="form-label" htmlFor="new-password">New password</label>
              <PasswordInput id="new-password" minLength={8} required autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="confirm-password">Confirm password</label>
              <PasswordInput id="confirm-password" minLength={8} required autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
            </div>
            <button className="btn btn-primary full-width" type="submit" disabled={pending}>
              {pending ? 'Updating…' : 'Reset Password'}
            </button>
          </form>
        )}
        <p className="auth-back-link"><Link to="/login">Back to sign in</Link></p>
      </div>
    </section>
  );
}
