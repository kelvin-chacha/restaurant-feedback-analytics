import { useEffect, useState } from 'react';
import Alert from '../components/Alert';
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
    <div className="staff-page-content">
      <header className="page-header">
        <p className="eyebrow">Waiter workspace</p>
        <h1 className="page-title text-center">Record a guest’s feedback</h1>
        <p className="page-subtitle text-center">Capture a note while the details are fresh. Your recent entries are below.</p>
      </header>
      <div className="waiter-record-layout">
        <section className="card">
          <h2 className="section-title text-center">New entry</h2>
          <FeedbackForm endpoint="/api/feedback/" submitLabel="Save feedback" />
          <div className="record-refresh"><button className="text-link-button" type="button" onClick={loadRecords}>Refresh recent entries</button></div>
        </section>
        <section>
          <h2 className="section-title">Recent entries</h2>
          {error && <Alert tone="error">{error}</Alert>}
          {loading ? <div className="loading-state"><span className="spinner" aria-label="Loading records" /></div> : records.length === 0 ? (
            <div className="card"><p>No entries yet. Your recorded feedback will appear here.</p></div>
          ) : (
            <div className="record-list">
              {records.slice(0, 8).map((record) => (
                <article className="card record-card" key={record.id}>
                  <div className="record-card-meta">
                    <StatusBadge status={record.feedback_type} type="feedback_type" />
                    <span className="muted-small">{displayDate(record.created_at)}</span>
                  </div>
                  <h3 className="record-card-title">{labelForCategory(record.category)} · {record.rating}/5</h3>
                  <p className="record-card-description">{record.description}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
