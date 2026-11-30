import { useEffect, useState } from 'react';
import Alert from '../components/Alert';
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
  const [success, setSuccess] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [filter, setFilter] = useState('OPEN');

  async function loadComplaints() {
    setLoading(true);
    setError('');
    try {
      const { data: firstPage } = await client.get('/api/feedback/');
      const allItems = [...getItems(firstPage)];
      let next = firstPage.next;
      while (next) {
        const { data } = await client.get(next);
        allItems.push(...getItems(data));
        next = data.next;
      }
      setComplaints(allItems.filter((item) => item.feedback_type === 'COMPLAINT'));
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
    setSuccess('');
    try {
      const { data } = await client.patch(`/api/feedback/${complaint.id}/`, {
        status,
        action_taken: actionTaken,
        version: complaint.version,
      });
      setComplaints((current) =>
        current.map((item) => (item.id === data.id ? data : item))
      );
      setSuccess('Complaint updated successfully.');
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

  const shown =
    filter === 'ALL' ? complaints : complaints.filter((item) => item.status === filter);

  const counts = {
    OPEN: complaints.filter((c) => c.status === 'OPEN').length,
    IN_PROGRESS: complaints.filter((c) => c.status === 'IN_PROGRESS').length,
    RESOLVED: complaints.filter((c) => c.status === 'RESOLVED').length,
    ALL: complaints.length,
  };

  return (
    <div className="cp-page">
      <style>{STYLES}</style>

      {/* HERO */}
      <header className="cp-hero">
        <div className="cp-hero-glow" aria-hidden="true" />
        <div className="cp-hero-content">
          <p className="cp-eyebrow">
            <span className="cp-eyebrow-dot" />
            Guest care center
          </p>
          <h1 className="cp-title">
            Complaint follow-up<span className="cp-title-gradient">.</span>
          </h1>
          <p className="cp-subtitle">
            Track every concern, respond faster, and close the loop with your guests.
          </p>
        </div>
      </header>

      {error && <Alert tone="error">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      {/* STATS */}
      <div className="cp-stats">
        <StatCard label="Open" value={counts.OPEN} tone="warning" icon="clock" />
        <StatCard label="In progress" value={counts.IN_PROGRESS} tone="blue" icon="spark" />
        <StatCard label="Resolved" value={counts.RESOLVED} tone="success" icon="check" />
        <StatCard label="Total" value={counts.ALL} tone="neutral" icon="list" />
      </div>

      {/* STICKY TOOLBAR */}
      <div className="cp-toolbar-wrap">
        <div className="cp-toolbar">
          <div className="cp-filters" role="tablist" aria-label="Filter complaints">
            {[
              { key: 'OPEN', label: 'Open' },
              { key: 'IN_PROGRESS', label: 'In progress' },
              { key: 'RESOLVED', label: 'Resolved' },
              { key: 'ALL', label: 'All' },
            ].map(({ key, label }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                className={`cp-filter${filter === key ? ' is-active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {label}
                <span className="cp-filter-count">{counts[key]}</span>
              </button>
            ))}
          </div>
          <button className="cp-refresh" type="button" onClick={loadComplaints} aria-label="Refresh">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10" />
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {/* LIST */}
      {loading ? (
        <div className="cp-loading">
          <span className="spinner" aria-label="Loading" />
          <p>Loading complaints…</p>
        </div>
      ) : shown.length === 0 ? (
        <div className="cp-empty">
          <div className="cp-empty-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <h3>All clear</h3>
          <p>No complaints in this view. Great job, team.</p>
        </div>
      ) : (
        <div className="cp-list">
          {shown.map((complaint) => (
            <ComplaintCard
              key={complaint.id}
              complaint={complaint}
              saving={savingId === complaint.id}
              onSave={updateComplaint}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ANIMATED STAT CARD */
function StatCard({ label, value, tone, icon }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let start = 0;
    const step = Math.max(1, Math.ceil(value / 30));
    const interval = setInterval(() => {
      start += step;
      if (start >= value) {
        setDisplay(value);
        clearInterval(interval);
      } else {
        setDisplay(start);
      }
    }, 20);
    return () => clearInterval(interval);
  }, [value]);

  const icons = {
    clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
    spark: <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />,
    check: <><circle cx="12" cy="12" r="10" /><polyline points="16 9 11 14 8 11" /></>,
    list: <><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></>,
  };

  return (
    <div className={`cp-stat cp-stat-${tone}`}>
      <div className="cp-stat-icon">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {icons[icon]}
        </svg>
      </div>
      <div className="cp-stat-body">
        <p className="cp-stat-label">{label}</p>
        <p className="cp-stat-value">{display}</p>
      </div>
    </div>
  );
}

/* COMPLAINT CARD */
function ComplaintCard({ complaint, saving, onSave }) {
  const [actionTaken, setActionTaken] = useState(complaint.action_taken || '');
  const [status, setStatus] = useState(complaint.status || 'OPEN');
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setActionTaken(complaint.action_taken || '');
    setStatus(complaint.status || 'OPEN');
  }, [complaint.action_taken, complaint.status]);

  return (
    <article className="cp-card">
      <div className="cp-card-top">
        <div className="cp-card-meta">
          <StatusBadge status={complaint.status} />
          <span className="cp-card-category">
            {labelForCategory(complaint.category)}
          </span>
          <Stars value={complaint.rating} />
          <span className="cp-card-date">{displayDate(complaint.created_at)}</span>
        </div>

        <p className="cp-card-desc">{complaint.description}</p>

        <p className="cp-card-author">
          <span className="cp-avatar">
            {(complaint.customer_name || 'G')[0].toUpperCase()}
          </span>
          <span>{complaint.customer_name || 'Guest'}</span>
        </p>
        {!complaint.recorded_by && complaint.recorded_by_name && (
          <p>Recorded by {complaint.recorded_by_name}</p>
        )}
      </div>

      <button
        type="button"
        className="cp-card-toggle"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        {expanded ? 'Close' : 'Respond'}
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.25s' }}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {expanded && (
        <div className="cp-card-actions">
          <label className="form-group" style={{ margin: 0 }}>
            <span className="form-label">Status</span>
            <select className="form-input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="RESOLVED">Resolved</option>
            </select>
          </label>
          <label className="form-group" style={{ margin: 0 }}>
            <span className="form-label">Action taken</span>
            <input className="form-input" value={actionTaken} onChange={(e) => setActionTaken(e.target.value)} maxLength="5000" placeholder="Brief follow-up note" />
          </label>
          <button className="btn btn-primary cp-save" type="button" disabled={saving} onClick={() => onSave(complaint, status, actionTaken)}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      )}

      {complaint.action_taken && !expanded && (
        <div className="cp-card-note">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span>{complaint.action_taken}</span>
        </div>
      )}
    </article>
  );
}

function Stars({ value = 0 }) {
  return (
    <span className="cp-stars" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} width="12" height="12" viewBox="0 0 24 24" fill={n <= value ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </span>
  );
}

const STYLES = `
  .cp-page {
    width: 100%;
    background: var(--color-surface);
    padding-bottom: 2rem;
  }

  /* HERO — white card with blue tint */
  .cp-hero {
    position: relative;
    padding: 2rem 1.5rem 1.75rem;
    margin: -1.5rem -1.5rem 1.5rem;
    overflow: hidden;
    background: linear-gradient(180deg, #f5f5f7 0%, #ffffff 100%);
    border-bottom: 1px solid rgba(0,113,227,0.1);
  }
  @media (min-width: 768px) {
    .cp-hero { padding: 2.5rem 1.5rem 2rem; margin: -1.5rem -1.5rem 1.5rem; }
  }
  @media (max-width: 767px) {
    .cp-hero { margin: -1rem -1rem 1rem; padding: 1.5rem 1rem; }
  }
  .cp-hero-glow {
    position: absolute;
    top: -100px; right: -60px;
    width: 240px; height: 240px;
    background: radial-gradient(circle, rgba(0,113,227,0.15) 0%, transparent 70%);
    border-radius: 50%;
    pointer-events: none;
    filter: blur(50px);
  }
  .cp-hero-content { position: relative; }
  .cp-eyebrow {
    display: inline-flex; align-items: center; gap: 0.45rem;
    font-size: 0.72rem; font-weight: 600;
    text-transform: uppercase; letter-spacing: 0.1em;
    color: var(--color-accent);
    margin: 0 0 0.6rem;
    padding: 0.3rem 0.7rem 0.3rem 0.5rem;
    background: #fff;
    border: 1px solid rgba(0,113,227,0.15);
    border-radius: var(--radius-pill);
  }
  .cp-eyebrow-dot {
    width: 6px; height: 6px; border-radius: 50%;
    background: var(--color-accent);
  }
  .cp-title {
    font-size: clamp(1.85rem, 4.5vw, 2.75rem);
    font-weight: 700;
    letter-spacing: -0.035em;
    line-height: 1.05;
    color: var(--color-text);
    margin: 0 0 0.5rem;
  }
  .cp-title-gradient {
    background: linear-gradient(135deg, #0071e3 0%, #4facfe 100%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  .cp-subtitle {
    color: var(--color-text-secondary);
    font-size: 0.92rem;
    line-height: 1.55;
    max-width: 520px;
    margin: 0;
  }

  .cp-alert { margin-bottom: 1rem; }

  /* STATS — white cards, colored icons */
  .cp-stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.65rem;
    margin-bottom: 1rem;
    padding: 0;
  }
  @media (min-width: 768px) {
    .cp-stats { padding: 0; gap: 0.85rem; }
  }
  @media (max-width: 639px) {
    .cp-stats { grid-template-columns: repeat(2, 1fr); gap: 0.5rem; }
  }
  .cp-stat {
    background: #fff;
    border: 1px solid var(--color-border);
    border-radius: 14px;
    padding: 0.85rem;
    display: flex;
    align-items: center;
    gap: 0.65rem;
    transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
  }
  .cp-stat:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(0,0,0,0.06);
    border-color: rgba(0,113,227,0.2);
  }
  .cp-stat-icon {
    width: 36px; height: 36px;
    border-radius: 10px;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
  }
  .cp-stat-warning .cp-stat-icon { background: var(--color-surface); color: var(--color-text-secondary); }
  .cp-stat-blue    .cp-stat-icon { background: var(--color-accent-tint); color: var(--color-accent); }
  .cp-stat-success .cp-stat-icon { background: var(--color-accent-tint); color: var(--color-accent); }
  .cp-stat-neutral .cp-stat-icon { background: var(--color-surface); color: var(--color-text-secondary); }

  .cp-stat-body { min-width: 0; }
  .cp-stat-label {
    font-size: 0.68rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-weight: 600;
    color: var(--color-text-secondary);
    margin: 0 0 0.15rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cp-stat-value {
    font-size: 1.35rem;
    font-weight: 700;
    letter-spacing: -0.025em;
    color: var(--color-text);
    line-height: 1;
    margin: 0;
  }

  /* STICKY TOOLBAR */
  .cp-toolbar-wrap {
    position: sticky;
    top: 0;
    z-index: 10;
    margin: 0 0 1rem;
    padding: 0.6rem 0;
    background: rgba(245,245,247,0.94);
    backdrop-filter: saturate(180%) blur(20px);
    -webkit-backdrop-filter: saturate(180%) blur(20px);
    border-bottom: 1px solid rgba(0,113,227,0.08);
  }
  @media (min-width: 768px) {
    .cp-toolbar-wrap { top: 0; padding: 0.75rem 0; }
  }
  @media (max-width: 767px) {
    .cp-toolbar-wrap { top: 56px; }
  }
  .cp-toolbar {
    display: flex; flex-wrap: wrap;
    align-items: center; justify-content: space-between;
    gap: 0.5rem;
  }
  .cp-filters {
    display: inline-flex; flex-wrap: wrap;
    gap: 0.15rem;
    background: #fff;
    padding: 0.25rem;
    border-radius: var(--radius-pill);
    border: 1px solid var(--color-border);
  }
  .cp-filter {
    display: inline-flex; align-items: center; gap: 0.35rem;
    padding: 0.4rem 0.8rem;
    border: none; background: transparent;
    border-radius: var(--radius-pill);
    font-size: 0.8rem; font-weight: 500;
    color: var(--color-text-secondary);
    cursor: pointer;
    transition: all 0.2s ease;
  }
  .cp-filter:hover { color: var(--color-text); }
  .cp-filter.is-active {
    background: var(--color-accent);
    color: #fff;
  }
  .cp-filter-count {
    font-size: 0.66rem;
    padding: 0.05rem 0.4rem;
    border-radius: var(--radius-pill);
    background: rgba(0,0,0,0.06);
    color: var(--color-text-secondary);
    font-weight: 600;
  }
  .cp-filter.is-active .cp-filter-count {
    background: rgba(255,255,255,0.25);
    color: #fff;
  }
  .cp-refresh {
    display: inline-flex; align-items: center; gap: 0.35rem;
    padding: 0.45rem 0.85rem;
    background: #fff;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-pill);
    font-size: 0.8rem; font-weight: 500;
    color: var(--color-text);
    cursor: pointer;
    transition: all 0.2s ease;
  }
  .cp-refresh:hover {
    border-color: var(--color-accent);
    color: var(--color-accent);
    background: #f8fbff;
  }

  /* LOADING / EMPTY */
  .cp-loading {
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    padding: 3rem 1rem;
    gap: 0.75rem;
    color: var(--color-text-secondary);
    font-size: 0.88rem;
    padding: 2rem 0;
  }
  .cp-empty {
    text-align: center;
    padding: 3rem 1.5rem;
    background: #fff;
    border-radius: 18px;
    border: 1px solid var(--color-border);
    margin: 0;
  }
  @media (min-width: 768px) {
    .cp-empty { margin: 0; }
  }
  .cp-empty-icon {
    width: 60px; height: 60px;
    margin: 0 auto 1rem;
    display: flex; align-items: center; justify-content: center;
    background: linear-gradient(135deg, rgba(0,113,227,0.12) 0%, rgba(79,172,254,0.08) 100%);
    color: var(--color-accent);
    border-radius: 50%;
  }
  .cp-empty h3 {
    font-size: 1.05rem;
    font-weight: 600;
    margin: 0 0 0.3rem;
  }
  .cp-empty p {
    font-size: 0.88rem;
    color: var(--color-text-secondary);
    margin: 0;
  }

  /* LIST */
  .cp-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 0;
  }
  @media (min-width: 768px) {
    .cp-list { padding: 0; }
  }

  /* CARD — white, clean, blue accent underline */
  .cp-card {
    background: #fff;
    border: 1px solid var(--color-border);
    border-radius: 14px;
    padding: 1rem 1.15rem;
    transition: box-shadow 0.25s ease, border-color 0.25s ease, transform 0.25s ease;
    animation: cardReveal 0.35s cubic-bezier(0.16, 1, 0.3, 1) backwards;
  }
  @keyframes cardReveal {
    from { opacity: 0; transform: translateY(6px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .cp-card:hover {
    box-shadow: 0 10px 28px rgba(0,0,0,0.06);
    border-color: rgba(0,113,227,0.2);
    transform: translateY(-1px);
  }
  .cp-card-meta {
    display: flex; flex-wrap: wrap;
    align-items: center; gap: 0.5rem;
    margin-bottom: 0.5rem;
  }
  .cp-card-category {
    font-size: 0.78rem;
    color: var(--color-accent);
    font-weight: 600;
    position: relative;
    padding-bottom: 2px;
  }
  .cp-card-category::after {
    content: '';
    position: absolute;
    left: 0; right: 0; bottom: 0;
    height: 2px;
    background: linear-gradient(90deg, #0071e3, transparent);
    border-radius: 2px;
    opacity: 0.4;
  }
  .cp-card-date {
    font-size: 0.72rem;
    color: var(--color-text-secondary);
    margin-left: auto;
    white-space: nowrap;
  }
  .cp-stars {
    display: inline-flex; gap: 1px;
    color: var(--color-accent);
  }
  .cp-card-desc {
    color: var(--color-text);
    font-size: 0.92rem;
    line-height: 1.55;
    margin: 0 0 0.6rem;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .cp-card-author {
    display: flex; align-items: center; gap: 0.4rem;
    font-size: 0.78rem;
    color: var(--color-text-secondary);
    margin: 0;
  }
  .cp-avatar {
    width: 22px; height: 22px;
    border-radius: 50%;
    background: linear-gradient(135deg, #0071e3 0%, #4facfe 100%);
    color: #fff;
    display: inline-flex; align-items: center; justify-content: center;
    font-size: 0.65rem;
    font-weight: 600;
  }

  /* TOGGLE */
  .cp-card-toggle {
    display: inline-flex; align-items: center; gap: 0.3rem;
    margin-top: 0.65rem;
    padding: 0.35rem 0.75rem;
    background: var(--color-accent-tint);
    color: var(--color-accent);
    border: none;
    border-radius: var(--radius-pill);
    font-size: 0.76rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
  }
  .cp-card-toggle:hover {
    background: rgba(0,113,227,0.15);
  }

  /* ACTIONS */
  .cp-card-actions {
    display: grid;
    grid-template-columns: 1fr;
    gap: 0.6rem;
    align-items: end;
    padding-top: 0.75rem;
    margin-top: 0.75rem;
    border-top: 1px solid var(--color-border);
    animation: cardReveal 0.3s ease;
  }
  @media (min-width: 640px) {
    .cp-card-actions { grid-template-columns: 160px 1fr auto; }
  }
  .cp-save { width: 100%; justify-content: center; }
  @media (min-width: 640px) {
    .cp-save { width: auto; }
  }

  /* NOTE */
  .cp-card-note {
    display: flex; align-items: flex-start; gap: 0.4rem;
    margin-top: 0.6rem;
    padding: 0.55rem 0.75rem;
    background: linear-gradient(180deg, #f8fbff 0%, #eef4ff 100%);
    border: 1px solid rgba(0,113,227,0.12);
    border-radius: 10px;
    font-size: 0.8rem;
    color: var(--color-text-secondary);
    line-height: 1.45;
  }
  .cp-card-note svg { color: var(--color-accent); flex-shrink: 0; margin-top: 2px; }
  .cp-card-note span { color: var(--color-text); }

  @media (prefers-reduced-motion: reduce) {
    .cp-card, .cp-card-actions { animation: none; }
  }
`;