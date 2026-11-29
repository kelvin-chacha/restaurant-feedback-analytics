import { useEffect, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import client from '../api/client';
import { errorMessage, labelForCategory } from '../lib/format';

const chartBlue = '#0077b6';
const chartPalette = ['#0077b6', '#32a6d3', '#69bfdf', '#96d4e9', '#b6e2ef', '#4b8aa9', '#a8cbd7'];

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    client.get('/api/dashboard/')
      .then(({ data }) => setStats(data))
      .catch((requestError) => setError(errorMessage(requestError)));
  }, []);

  return (
    <div>
      <header className="page-header">
        <p className="mb-1 text-sm font-semibold uppercase tracking-widest text-accent">Restaurant overview</p>
        <h1 className="page-title">Feedback dashboard</h1>
        <p className="page-subtitle">A clear view of guest sentiment and the issues that need attention.</p>
      </header>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!stats && !error ? <div className="py-12 text-center"><span className="spinner" aria-label="Loading dashboard" /></div> : null}
      {stats && (
        <>
          <section className="stats-grid" aria-label="Key metrics">
            <Metric label="Total feedback" value={stats.total_feedback} description="Guest compliments and suggestions" />
            <Metric label="Complaints" value={stats.total_complaints} description="All recorded concerns" />
            <Metric label="Open complaints" value={stats.open_complaints} description="Follow-up still needed" accent />
            <Metric label="Average rating" value={`${Number(stats.avg_rating).toFixed(1)} / 5`} description={`${Number(stats.satisfaction_pct).toFixed(0)}% rated 4 or 5`} />
          </section>
          <section className="charts-grid">
            <article className="card min-w-0">
              <h2 className="mb-5 text-lg font-semibold text-text">Guest feedback over time</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.monthly_data || []} margin={{ top: 8, right: 8, left: -20, bottom: 4 }}>
                    <CartesianGrid stroke="#e5e5ea" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#6e6e73' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6e6e73' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Entries" fill={chartBlue} radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
            <article className="card min-w-0">
              <h2 className="mb-5 text-lg font-semibold text-text">Complaints by category</h2>
              {(stats.complaints_by_category || []).length ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={stats.complaints_by_category} dataKey="count" nameKey="category" innerRadius={55} outerRadius={95} paddingAngle={3}>
                        {stats.complaints_by_category.map((entry, index) => <Cell key={entry.category} fill={chartPalette[index % chartPalette.length]} />)}
                      </Pie>
                      <Tooltip formatter={(value, _name, item) => [value, labelForCategory(item.payload.category)]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : <div className="flex h-72 items-center justify-center text-sm text-muted">No complaint data yet.</div>}
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {(stats.complaints_by_category || []).map((item, index) => (
                  <li className="flex items-center gap-2 text-sm text-muted" key={item.category}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: chartPalette[index % chartPalette.length] }} />
                    {labelForCategory(item.category)} <span className="font-medium text-text">{item.count}</span>
                  </li>
                ))}
              </ul>
            </article>
          </section>
          <section className="card">
            <h2 className="mb-4 text-lg font-semibold text-text">Complaint status</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {(stats.complaints_by_status || []).map((item) => (
                <div className="flex items-center justify-between rounded-card bg-surface px-4 py-3" key={item.status || 'none'}>
                  <span className="text-sm font-medium text-muted">{item.status ? item.status.replace('_', ' ') : 'Unassigned'}</span>
                  <span className="text-xl font-semibold text-text">{item.count}</span>
                </div>
              ))}
              <div className="flex items-center justify-between rounded-card bg-surface px-4 py-3">
                <span className="text-sm font-medium text-muted">Avg. resolution time</span>
                <span className="text-xl font-semibold text-text">{Number(stats.avg_resolution_hours || 0).toFixed(1)} hrs</span>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Metric({ label, value, description, accent }) {
  return (
    <article className="stat-card">
      <p className="stat-card-label">{label}</p>
      <p className={`stat-card-value ${accent ? 'text-accent' : ''}`}>{value ?? '—'}</p>
      <p className="stat-card-sub">{description}</p>
    </article>
  );
}
