import { useEffect, useState } from 'react';
import FeedbackForm from '../components/FeedbackForm';
import StatusBadge from '../components/StatusBadge';
import client from '../api/client';
import { displayDate, errorMessage, labelForCategory } from '../lib/format';

function getItems(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

export default function WaiterRecord() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadRecords() {
    setError('');
    try {
      const { data } = await client.get('/api/feedback/');
      setRecords(getItems(data));
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadRecords(); }, []);

  return (
    <div>
      <header className="page-header">
        <p className="mb-1 text-sm font-semibold uppercase tracking-widest text-accent">Waiter workspace</p>
        <h1 className="page-title">Record a guest’s feedback</h1>
        <p className="page-subtitle">Capture a note while the details are fresh. Your recent entries are below.</p>
      </header>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className="card">
          <h2 className="mb-5 text-xl font-semibold text-text">New entry</h2>
          <FeedbackForm endpoint="/api/feedback/" submitLabel="Save feedback" />
          <div className="mt-4"><button className="text-sm font-medium text-accent hover:underline" type="button" onClick={loadRecords}>Refresh recent entries</button></div>
        </section>
        <section>
          <h2 className="mb-4 text-xl font-semibold text-text">Recent entries</h2>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {loading ? <div className="py-8 text-center"><span className="spinner" aria-label="Loading records" /></div> : records.length === 0 ? (
            <div className="card"><p>No entries yet. Your recorded feedback will appear here.</p></div>
          ) : (
            <div className="space-y-3">
              {records.slice(0, 8).map((record) => (
                <article className="card !p-4" key={record.id}>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge status={record.feedback_type} type="feedback_type" />
                    <span className="text-xs text-muted">{displayDate(record.created_at)}</span>
                  </div>
                  <h3 className="mb-1 font-semibold text-text">{labelForCategory(record.category)} · {record.rating}/5</h3>
                  <p className="line-clamp-2 text-sm">{record.description}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
