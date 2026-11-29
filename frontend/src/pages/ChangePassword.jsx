import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/format';

export default function ChangePassword() {
  const { user, login, token } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ old_password: '', new_password: '' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const { data } = await client.post('/api/auth/change-password/', values);
      login(data.token || token, { ...user, must_change_password: false });
      navigate(user?.role === 'MANAGER' ? '/manager/dashboard' : '/waiter/record', { replace: true });
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mx-auto max-w-xl">
      <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-accent">Account security</p>
      <h1 className="mb-2 text-3xl font-semibold text-text">Change your password</h1>
      <p className="mb-7">Choose a new password to continue to your account.</p>
      <div className="card">
        <form onSubmit={submit}>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          <div className="form-group">
            <label className="form-label" htmlFor="old_password">Current password</label>
            <input id="old_password" className="form-input" type="password" autoComplete="current-password" required value={values.old_password} onChange={(e) => setValues({ ...values, old_password: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="new_password">New password</label>
            <input id="new_password" className="form-input" type="password" autoComplete="new-password" minLength="8" required value={values.new_password} onChange={(e) => setValues({ ...values, new_password: e.target.value })} />
          </div>
          <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? 'Updating…' : 'Update password'}</button>
        </form>
      </div>
    </section>
  );
}
