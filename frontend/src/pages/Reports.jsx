import { useCallback, useEffect, useState } from 'react';
import StatusBadge from '../components/StatusBadge';
import client from '../api/client';
import { categories, displayDate, errorMessage, labelForCategory } from '../lib/format';

const emptyFilters = { date_from: '', date_to: '', category: '', status: '', feedback_type: '', source: '' };

export default function Reports() {
  const [filters, setFilters] = useState(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState(emptyFilters);
  const [report, setReport] = useState({ results: [], count: 0, next: null, previous: null });
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadReport = useCallback(async (nextPage = 1, activeFilters = emptyFilters) => {
    setLoading(true);
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(activeFilters).filter(([, value]) => value));
      params.page = nextPage;
      const { data } = await client.get('/api/reports/', { params });
      setReport(data);
      setPage(nextPage);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadReport(); }, [loadReport]);

  function applyFilters(event) {
    event.preventDefault();
    setAppliedFilters(filters);
    loadReport(1, filters);
  }

  async function exportCsv() {
    setExporting(true);
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(appliedFilters).filter(([, value]) => value));
      const { data } = await client.get('/api/reports/export/', { params, responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'feedback_report.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="reports-page">
      <header className="page-header">
        <p className="mb-1 text-sm font-semibold uppercase tracking-widest text-accent">Insights & exports</p>
        <h1 className="page-title">Feedback reports</h1>
        <p className="page-subtitle">Filter guest feedback and complaints, then export a CSV for your records.</p>
      </header>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <form className="no-print mb-6 rounded-card border border-border bg-white p-5 shadow-sm" onSubmit={applyFilters}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FilterField label="From" type="date" value={filters.date_from} onChange={(value) => setFilters({ ...filters, date_from: value })} />
          <FilterField label="To" type="date" value={filters.date_to} onChange={(value) => setFilters({ ...filters, date_to: value })} />
          <label><span className="form-label">Category</span><select className="form-input" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}><option value="">All categories</option>{categories.map(([key, title]) => <option value={key} key={key}>{title}</option>)}</select></label>
          <label><span className="form-label">Type</span><select className="form-input" value={filters.feedback_type} onChange={(e) => setFilters({ ...filters, feedback_type: e.target.value })}><option value="">All types</option><option value="FEEDBACK">Feedback</option><option value="COMPLAINT">Complaint</option></select></label>
          <label><span className="form-label">Status</span><select className="form-input" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="">All statuses</option><option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="RESOLVED">Resolved</option></select></label>
          <label><span className="form-label">Source</span><select className="form-input" value={filters.source} onChange={(e) => setFilters({ ...filters, source: e.target.value })}><option value="">All sources</option><option value="WEBSITE">Website</option><option value="WAITER">Waiter</option></select></label>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Applying…' : 'Apply filters'}</button>
          <button className="btn btn-secondary" type="button" onClick={() => { setFilters(emptyFilters); setAppliedFilters(emptyFilters); loadReport(1, emptyFilters); }}>Clear filters</button>
          <button className="btn btn-secondary" type="button" onClick={exportCsv} disabled={exporting}>{exporting ? 'Preparing…' : 'Export CSV'}</button>
          <button className="btn btn-secondary" type="button" onClick={() => window.print()}>Print</button>
        </div>
      </form>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{report.count} {report.count === 1 ? 'record' : 'records'}</p>
        <div className="no-print flex gap-2">
          <button className="btn btn-secondary btn-sm" type="button" disabled={!report.previous || loading} onClick={() => loadReport(page - 1, appliedFilters)}>Previous</button>
          <button className="btn btn-secondary btn-sm" type="button" disabled={!report.next || loading} onClick={() => loadReport(page + 1, appliedFilters)}>Next</button>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Rating</th><th>Details</th><th>Source</th><th>Status</th></tr></thead>
          <tbody>
            {report.results.map((item) => (
              <tr key={item.id}>
                <td>{displayDate(item.created_at)}</td>
                <td><StatusBadge status={item.feedback_type} type="feedback_type" /></td>
                <td>{labelForCategory(item.category)}</td>
                <td>{item.rating}/5</td>
                <td className="max-w-sm"><p className="line-clamp-2 text-sm text-text">{item.description}</p>{item.customer_name && <span className="text-xs text-muted">{item.customer_name}</span>}</td>
                <td>{item.source === 'WEBSITE' ? 'Website' : 'Waiter'}</td>
                <td>{item.status ? <StatusBadge status={item.status} /> : '—'}</td>
              </tr>
            ))}
            {!loading && report.results.length === 0 && <tr><td colSpan="7" className="py-10 text-center text-muted">No records match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FilterField({ label, type, value, onChange }) {
  return <label><span className="form-label">{label}</span><input className="form-input" type={type} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}
