import { useEffect, useState } from 'react';
import client from '../api/client';
import { errorMessage, displayDate } from '../lib/format';

export default function Users() {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ full_name: '', email: '' });
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState(null);

  async function loadUsers() {
    setError('');
    try {
      const { data } = await client.get('/api/users/');
      setUsers(Array.isArray(data) ? data : data?.results || []);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadUsers(); }, []);

  async function createWaiter(event) {
    event.preventDefault();
    setError('');
    setCreatedCredentials(null);
    try {
      const { data } = await client.post('/api/users/', form);
      setUsers((current) => [...current, data.user].sort((a, b) => a.full_name.localeCompare(b.full_name)));
      setCreatedCredentials(data);
      setForm({ full_name: '', email: '' });
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  async function toggleActive(user) {
    setPendingId(user.id);
    setError('');
    try {
      const { data } = await client.patch(`/api/users/${user.id}/`, { is_active: !user.is_active });
      setUsers((current) => current.map((item) => item.id === data.id ? data : item));
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPendingId(null);
    }
  }

  async function resetPassword(user) {
    setPendingId(user.id);
    setError('');
    try {
      const { data } = await client.post(`/api/users/${user.id}/reset-password/`);
      setCreatedCredentials({ user, temp_password: data.temp_password });
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div>
      <header className="page-header">
        <p className="mb-1 text-sm font-semibold uppercase tracking-widest text-accent">Team administration</p>
        <h1 className="page-title">Staff accounts</h1>
        <p className="page-subtitle">Create waiter accounts and manage access for your team.</p>
      </header>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {createdCredentials && (
        <div className="alert alert-info" role="status">
          <p className="font-semibold">{createdCredentials.user.full_name}’s temporary password</p>
          <code className="my-1 block select-all font-mono">{createdCredentials.temp_password}</code>
          <p className="text-sm">Share this securely. They’ll be asked to change it when they sign in.</p>
          <button className="mt-2 text-sm font-semibold underline" type="button" onClick={() => setCreatedCredentials(null)}>Dismiss</button>
        </div>
      )}
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(280px,0.75fr)_minmax(0,1.5fr)]">
        <section className="card">
          <h2 className="mb-4 text-lg font-semibold text-text">Add a waiter</h2>
          <p className="mb-5 text-sm">A temporary password will be generated and sent to their email.</p>
          <form onSubmit={createWaiter}>
            <div className="form-group"><label className="form-label" htmlFor="full_name">Full name</label><input id="full_name" className="form-input" required maxLength="255" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
            <div className="form-group"><label className="form-label" htmlFor="staff_email">Email address</label><input id="staff_email" className="form-input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <button className="btn btn-primary w-full" type="submit">Create account</button>
          </form>
        </section>
        <section>
          <h2 className="mb-4 text-lg font-semibold text-text">Current team</h2>
          {loading ? <div className="py-8 text-center"><span className="spinner" aria-label="Loading staff" /></div> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Added</th><th className="no-print">Actions</th></tr></thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td className="font-medium text-text">{user.full_name}<span className="ml-2 text-xs text-muted">{user.role === 'MANAGER' ? 'Manager' : 'Waiter'}</span></td>
                      <td>{user.email}</td>
                      <td><span className={`badge ${user.is_active ? 'badge-resolved' : 'badge-open'}`}>{user.is_active ? 'Active' : 'Inactive'}</span></td>
                      <td>{displayDate(user.created_at)}</td>
                      <td className="no-print">
                        {user.role !== 'MANAGER' && <div className="flex flex-wrap gap-2">
                          <button className="btn btn-secondary btn-sm" type="button" disabled={pendingId === user.id} onClick={() => toggleActive(user)}>{user.is_active ? 'Deactivate' : 'Activate'}</button>
                          <button className="btn btn-secondary btn-sm" type="button" disabled={pendingId === user.id} onClick={() => resetPassword(user)}>Reset password</button>
                        </div>}
                      </td>
                    </tr>
                  ))}
                  {!users.length && <tr><td colSpan="5" className="py-8 text-center text-muted">No staff accounts found.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
