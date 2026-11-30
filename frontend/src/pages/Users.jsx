import { useEffect, useState } from 'react';
import client from '../api/client';
import Alert from '../components/Alert';
import ConfirmDialog from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { errorMessage, displayDate } from '../lib/format';

export default function Users() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ full_name: '', email: '', role: 'WAITER' });
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState(null);

  async function loadUsers() {
    setError('');
    try {
      const { data: firstPage } = await client.get('/api/users/');
      const allUsers = Array.isArray(firstPage) ? firstPage : [...(firstPage.results || [])];
      let next = firstPage.next;
      while (next) {
        const { data } = await client.get(next);
        allUsers.push(...(data.results || []));
        next = data.next;
      }
      setUsers(allUsers);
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
    setSuccess('');
    setCreatedCredentials(null);
    try {
      const { data } = await client.post('/api/users/', form);
      setUsers((current) => [...current, data.user].sort((a, b) => a.full_name.localeCompare(b.full_name)));
      setCreatedCredentials(data);
      setSuccess('Team member created successfully.');
      setForm({ full_name: '', email: '', role: 'WAITER' });
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  async function toggleActive(user) {
    setPendingId(user.id);
    setError('');
    setSuccess('');
    try {
      const { data } = await client.patch(`/api/users/${user.id}/`, { is_active: !user.is_active });
      setUsers((current) => current.map((item) => item.id === data.id ? data : item));
      setSuccess(user.is_active ? 'User deactivated successfully.' : 'User reactivated successfully.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPendingId(null);
    }
  }

  async function changeRole(user) {
    const role = user.role === 'MANAGER' ? 'WAITER' : 'MANAGER';
    setPendingId(user.id);
    setError('');
    setSuccess('');
    try {
      const { data } = await client.patch(`/api/users/${user.id}/`, { role });
      setUsers((current) => current.map((item) => item.id === data.id ? data : item));
      setSuccess('Role updated successfully.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPendingId(null);
    }
  }

  async function deleteUser(user) {
    setPendingId(user.id);
    setError('');
    setSuccess('');
    try {
      await client.delete(`/api/users/${user.id}/`);
      setUsers((current) => current.filter((item) => item.id !== user.id));
      setSuccess('User deleted successfully.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPendingId(null);
    }
  }

  async function resetPassword(user) {
    setPendingId(user.id);
    setError('');
    setSuccess('');
    try {
      const { data } = await client.post(`/api/users/${user.id}/reset-password/`);
      setCreatedCredentials({ user, temp_password: data.temp_password });
      setSuccess('Waiter password reset successfully.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPendingId(null);
    }
  }

  function requestConfirmation(config) {
    setConfirmation(config);
  }

  function confirmAction() {
    const action = confirmation?.action;
    setConfirmation(null);
    action?.();
  }

  const staff = users.filter((user) => user.role !== 'MANAGER');
  const active = staff.filter((user) => user.is_active).length;
  const inactive = staff.length - active;

  return (
    <div className="staff-page-content">
      <header className="page-header">
        <p className="eyebrow">Team administration</p>
        <h1 className="page-title">Staff accounts</h1>
        <p className="page-subtitle">Create waiter accounts and manage access for your team.</p>
      </header>
      {error && <Alert tone="error">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}
      {createdCredentials && (
        <div className="credential-alert">
          <Alert tone="info">
            <div>
              <p className="credential-title">{createdCredentials.user.full_name}’s temporary password</p>
              <code>{createdCredentials.temp_password}</code>
              <p>Share this securely. They’ll be asked to change it when they sign in.</p>
            </div>
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => setCreatedCredentials(null)}>Dismiss</button>
          </Alert>
        </div>
      )}

      <section className="stats-grid user-stats" aria-label="Staff summary">
        <Metric label="Total staff" value={staff.length} />
        <Metric label="Active" value={active} />
        <Metric label="Inactive" value={inactive} />
      </section>

      <div className="users-layout">
        <section className="card user-create-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Team access</p>
              <h2 className="section-title text-center">Add a team member</h2>
            </div>
          </div>
          <p className="panel-description text-center">A temporary password will be generated and sent to their email.</p>
          <form onSubmit={createWaiter}>
            <div className="form-group">
              <label className="form-label" htmlFor="full_name">Full name</label>
              <input id="full_name" className="form-input" required maxLength="100" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="staff_email">Email address</label>
              <input id="staff_email" className="form-input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="staff_role">Role</label>
              <select id="staff_role" className="form-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="WAITER">Waiter</option>
                <option value="MANAGER">Manager</option>
              </select>
            </div>
            <button className="btn btn-primary full-width" type="submit">Create account</button>
          </form>
        </section>

        <section className="team-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">People</p>
              <h2 className="section-title">Current team</h2>
            </div>
            <button className="btn btn-secondary btn-sm" type="button" onClick={loadUsers} disabled={loading}>Refresh</button>
          </div>
          {loading ? <div className="loading-state"><span className="spinner" aria-label="Loading staff" /></div> : (
            <>
              <div className="table-wrap staff-table">
                <table>
                  <thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Added</th><th className="no-print">Actions</th></tr></thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id}>
                        <td className="table-primary-cell">{user.full_name}<span className="table-secondary-label">{user.role === 'MANAGER' ? 'Manager' : 'Waiter'}</span></td>
                        <td>{user.email}</td>
                        <td><span className={`badge ${user.is_active ? 'badge-resolved' : 'badge-open'}`}>{user.is_active ? 'Active' : 'Inactive'}</span></td>
                        <td>{displayDate(user.created_at)}</td>
                        <td className="no-print">
                          {user.id !== currentUser?.id && <div className="table-actions">
                            <button className="btn btn-secondary btn-sm" type="button" disabled={pendingId === user.id} onClick={() => requestConfirmation({ title: 'Change staff role', message: `Change ${user.full_name} (${user.email}) to ${user.role === 'MANAGER' ? 'Waiter' : 'Manager'}?`, confirmText: 'Change role', tone: 'info', action: () => changeRole(user) })}>{user.role === 'MANAGER' ? 'Make waiter' : 'Make manager'}</button>
                            <button className="btn btn-secondary btn-sm" type="button" disabled={pendingId === user.id} onClick={() => requestConfirmation({ title: user.is_active ? 'Deactivate user' : 'Reactivate user', message: `${user.is_active ? 'Deactivate' : 'Reactivate'} ${user.full_name} (${user.email})?`, confirmText: user.is_active ? 'Deactivate' : 'Reactivate', tone: user.is_active ? 'danger' : 'info', action: () => toggleActive(user) })}>{user.is_active ? 'Deactivate' : 'Activate'}</button>
                            <button className="btn btn-secondary btn-sm" type="button" disabled={pendingId === user.id} onClick={() => requestConfirmation({ title: 'Delete user', message: `Delete ${user.full_name} (${user.email})? Their feedback records will be retained.`, confirmText: 'Delete', tone: 'danger', action: () => deleteUser(user) })}>Delete</button>
                            {user.role !== 'MANAGER' && <button className="btn btn-secondary btn-sm" type="button" disabled={pendingId === user.id} onClick={() => requestConfirmation({ title: 'Reset waiter password', message: `Reset the password for ${user.full_name} (${user.email})?`, confirmText: 'Reset password', tone: 'danger', action: () => resetPassword(user) })}>Reset password</button>}
                          </div>}
                        </td>
                      </tr>
                    ))}
                    {!users.length && <tr><td colSpan="5" className="empty-table">No staff accounts found.</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="staff-user-cards">
                {users.map((user) => (
                  <article className="card staff-user-card" key={user.id}>
                    <div className="section-heading">
                      <div><h3 className="user-card-name">{user.full_name}</h3><p className="user-card-email">{user.email}</p></div>
                      <span className={`badge ${user.is_active ? 'badge-resolved' : 'badge-open'}`}>{user.is_active ? 'Active' : 'Inactive'}</span>
                    </div>
                    <p className="user-card-meta">{user.role === 'MANAGER' ? 'Manager' : 'Waiter'} · Added {displayDate(user.created_at)}</p>
                    {user.id !== currentUser?.id && <div className="table-actions">
                      <button className="btn btn-secondary btn-sm" type="button" disabled={pendingId === user.id} onClick={() => requestConfirmation({ title: 'Change staff role', message: `Change ${user.full_name} (${user.email}) to ${user.role === 'MANAGER' ? 'Waiter' : 'Manager'}?`, confirmText: 'Change role', tone: 'info', action: () => changeRole(user) })}>{user.role === 'MANAGER' ? 'Make waiter' : 'Make manager'}</button>
                      <button className="btn btn-secondary btn-sm" type="button" disabled={pendingId === user.id} onClick={() => requestConfirmation({ title: user.is_active ? 'Deactivate user' : 'Reactivate user', message: `${user.is_active ? 'Deactivate' : 'Reactivate'} ${user.full_name} (${user.email})?`, confirmText: user.is_active ? 'Deactivate' : 'Reactivate', tone: user.is_active ? 'danger' : 'info', action: () => toggleActive(user) })}>{user.is_active ? 'Deactivate' : 'Activate'}</button>
                      <button className="btn btn-secondary btn-sm" type="button" disabled={pendingId === user.id} onClick={() => requestConfirmation({ title: 'Delete user', message: `Delete ${user.full_name} (${user.email})? Their feedback records will be retained.`, confirmText: 'Delete', tone: 'danger', action: () => deleteUser(user) })}>Delete</button>
                      {user.role !== 'MANAGER' && <button className="btn btn-secondary btn-sm" type="button" disabled={pendingId === user.id} onClick={() => requestConfirmation({ title: 'Reset waiter password', message: `Reset the password for ${user.full_name} (${user.email})?`, confirmText: 'Reset password', tone: 'danger', action: () => resetPassword(user) })}>Reset password</button>}
                    </div>}
                  </article>
                ))}
                {!users.length && <p className="empty-table">No staff accounts found.</p>}
              </div>
            </>
          )}
        </section>
      </div>
      <ConfirmDialog
        open={Boolean(confirmation)}
        title={confirmation?.title}
        message={confirmation?.message}
        confirmText={confirmation?.confirmText}
        cancelText="Cancel"
        tone={confirmation?.tone}
        onConfirm={confirmAction}
        onCancel={() => setConfirmation(null)}
      />
    </div>
  );
}

function Metric({ label, value }) {
  return <article className="stat-card"><p className="stat-card-label">{label}</p><p className="stat-card-value">{value}</p></article>;
}
