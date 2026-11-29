import { useEffect, useState } from 'react';
import StatusBadge from '../components/StatusBadge';
import client from '../api/client';
import { displayDate, errorMessage, labelForCategory } from '../lib/format';

function getItems(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

export default function Complaints() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [filter, setFilter] = useState('OPEN');

  async function loadComplaints() {
    setLoading(true);
    setError('');
    try {
      const { data } = await client.get('/api/feedback/');
      setComplaints(getItems(data).filter((item) => item.feedback_type === 'COMPLAINT'));
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadComplaints(); }, []);

  async function updateComplaint(complaint, status, actionTaken) {
    setSavingId(complaint.id);
    setError('');
    try {
      const { data } = await client.patch(`/api/feedback/${complaint.id}/`, {
        status,
        action_taken: actionTaken,
        version: complaint.version,
      });
      setComplaints((current) => current.map((item) => item.id === data.id ? data : item));
    } catch (requestError) {
      const message = errorMessage(requestError);
      setError(message);
      if (requestError?.response?.status === 409) {
        await loadComplaints();
        setError(message);
      }
    } finally {
      setSavingId(null);
    }
  }

  const shown = filter === 'ALL' ? complaints : complaints.filter((item) => item.status === filter);
  return (
    <div>
      <header className="page-header">
        <p className="mb-1 text-sm font-semibold uppercase tracking-widest text-accent">Guest care</p>
        <h1 className="page-title">Complaint follow-up</h1>
        <p className="page-subtitle">Keep track of concerns and record what your team has done.</p>
      </header>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" aria-label="Filter complaints">
          {['OPEN', 'IN_PROGRESS', 'RESOLVED', 'ALL'].map((value) => (
            <button key={value} type="button" className={`rounded-card border px-3 py-2 text-sm font-medium transition ${filter === value ? 'border-accent bg-accent text-white' : 'border-border bg-white text-muted hover:border-accent hover:text-accent'}`} onClick={() => setFilter(value)}>
              {value === 'ALL' ? 'All' : value.replace('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}
            </button>
          ))}
        </div>
        <button className="btn btn-secondary btn-sm" type="button" onClick={loadComplaints}>Refresh</button>
      </div>
      {loading ? <div className="py-12 text-center"><span className="spinner" aria-label="Loading complaints" /></div> : shown.length === 0 ? (
        <div className="card"><p>No complaints in this view.</p></div>
      ) : (
        <div className="space-y-4">
          {shown.map((complaint) => (
            <ComplaintCard key={complaint.id} complaint={complaint} saving={savingId === complaint.id} onSave={updateComplaint} />
          ))}
        </div>
      )}
    </div>
  );
}

function ComplaintCard({ complaint, saving, onSave }) {
  const [actionTaken, setActionTaken] = useState(complaint.action_taken || '');
  const [status, setStatus] = useState(complaint.status || 'OPEN');

  useEffect(() => {
    setActionTaken(complaint.action_taken || '');
    setStatus(complaint.status || 'OPEN');
  }, [complaint.action_taken, complaint.status]);

  return (
    <article className="card">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={complaint.status} />
            <span className="text-sm text-muted">{labelForCategory(complaint.category)} · {complaint.rating}/5</span>
          </div>
          <p className="whitespace-pre-wrap text-text">{complaint.description}</p>
          <p className="mt-2 text-xs text-muted">{complaint.customer_name || 'Guest'} · {displayDate(complaint.created_at)}</p>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
        <label>
          <span className="form-label">Status</span>
          <select className="form-input" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="RESOLVED">Resolved</option>
          </select>
        </label>
        <label>
          <span className="form-label">Action taken</span>
          <input className="form-input" value={actionTaken} onChange={(event) => setActionTaken(event.target.value)} maxLength="5000" placeholder="Add a brief follow-up note" />
        </label>
        <button className="btn btn-primary" type="button" disabled={saving} onClick={() => onSave(complaint, status, actionTaken)}>
          {saving ? 'Saving…' : 'Save update'}
        </button>
      </div>
      {complaint.action_taken && <p className="mt-3 text-sm text-muted"><span className="font-medium text-text">Previous note:</span> {complaint.action_taken}</p>}
    </article>
  );
}
