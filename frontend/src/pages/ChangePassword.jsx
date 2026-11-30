import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';
import Alert from '../components/Alert';
import PasswordInput from '../components/PasswordInput';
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
      navigate(user?.role === 'MANAGER' ? '/manager/dashboard' : '/waiter/record', {
        replace: true,
        state: { passwordChangeSuccess: true },
      });
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="staff-page-content password-change-page">
      <p className="eyebrow">Account security</p>
      <h1 className="page-title text-center">Change your password</h1>
      <p className="page-subtitle text-center">Choose a new password to continue to your account.</p>
      <div className="card">
        <form onSubmit={submit}>
          {error && <Alert tone="error">{error}</Alert>}
          <div className="form-group">
            <label className="form-label" htmlFor="old_password">Current password</label>
            <PasswordInput id="old_password" autoComplete="current-password" required leadingIcon value={values.old_password} onChange={(e) => setValues({ ...values, old_password: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="new_password">New password</label>
            <PasswordInput id="new_password" autoComplete="new-password" minLength={8} required leadingIcon value={values.new_password} onChange={(e) => setValues({ ...values, new_password: e.target.value })} />
          </div>
          <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? 'Updating…' : 'Update password'}</button>
        </form>
      </div>
    </section>
  );
}
