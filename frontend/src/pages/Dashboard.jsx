import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import StatusBadge from '../components/StatusBadge';
import client from '../api/client';
import { displayDate, errorMessage, labelForCategory } from '../lib/format';

const chartBlue = '#0071e3';
const chartPalette = ['#0071e3', '#5a9ff0', '#8e8e93', '#b6b6bd', '#d2d2d7', '#4b78ad'];

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [error, setError] = useState('');
  const [recentError, setRecentError] = useState('');

  useEffect(() => {
    client.get('/api/dashboard/')
      .then(({ data }) => setStats(data))
      .catch((requestError) => setError(errorMessage(requestError)));
    client.get('/api/reports/', { params: { feedback_type: 'COMPLAINT', page: 1 } })
      .then(({ data }) => setRecent(data.results || []))
      .catch((requestError) => setRecentError(errorMessage(requestError)));
  }, []);

  const statusCounts = Object.fromEntries((stats?.complaints_by_status || []).map(({ status, count }) => [status, count]));
  const resolvedCount = statusCounts.RESOLVED || 0;
  const resolutionRate = stats?.total_complaints
    ? (resolvedCount / stats.total_complaints) * 100
    : 0;
  const monthlyData = (stats?.monthly_data || []).map((item) => ({
    ...item,
    month: item.month ? new Date(`${item.month}-01T00:00:00`).toLocaleDateString(undefined, { month: 'short' }) : '',
  }));

  return (
    <div className="staff-page-content dashboard-page">
      <header className="page-header">
        <p className="eyebrow">Restaurant overview</p>
        <h1 className="page-title">Feedback dashboard</h1>
        <p className="page-subtitle">A clear view of guest sentiment and the issues that need attention.</p>
      </header>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!stats && !error && <div className="loading-state"><span className="spinner" aria-label="Loading dashboard" /></div>}
      {stats && (
        <>
          <section className="stats-grid dashboard-stats" aria-label="Key metrics">
            <Metric label="Total feedback" value={stats.total_feedback} description="Guest compliments and suggestions" />
            <Metric label="Total complaints" value={stats.total_complaints} description="All recorded concerns" />
            <Metric label="Open complaints" value={stats.open_complaints} description="Follow-up still needed" />
            <Metric label="Average rating" value={`${Number(stats.avg_rating).toFixed(1)} / 5`} description={`${Number(stats.satisfaction_pct).toFixed(0)}% rated 4 or 5`} />
            <Metric label="Resolution rate" value={`${resolutionRate.toFixed(0)}%`} description={`${resolvedCount} complaints resolved`} />
            <Metric label="Avg. resolution time" value={`${Number(stats.avg_resolution_hours || 0).toFixed(1)} hrs`} description="For resolved complaints" />
          </section>

          <section className="charts-grid dashboard-charts" aria-label="Feedback analytics">
            <article className="card chart-card">
              <h2 className="section-title">Feedback over time</h2>
              <div className="chart-area">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: -20, bottom: 4 }}>
                    <CartesianGrid stroke="#e5e5ea" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#8e8e93' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#8e8e93' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Entries" fill={chartBlue} radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>

            <article className="card chart-card">
              <h2 className="section-title">Complaints by category</h2>
              {(stats.complaints_by_category || []).length ? (
                <>
                  <div className="chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={stats.complaints_by_category} dataKey="count" nameKey="category" innerRadius={55} outerRadius={95} paddingAngle={3}>
                          {stats.complaints_by_category.map((entry, index) => <Cell key={entry.category} fill={chartPalette[index % chartPalette.length]} />)}
                        </Pie>
                        <Tooltip formatter={(value, _name, item) => [value, labelForCategory(item.payload.category)]} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="chart-legend">
                    {stats.complaints_by_category.map((item, index) => (
                      <li key={item.category}>
                        <span className="legend-dot" style={{ backgroundColor: chartPalette[index % chartPalette.length] }} />
                        {labelForCategory(item.category)} <strong>{item.count}</strong>
                      </li>
                    ))}
                  </ul>
                </>
              ) : <div className="chart-empty">No complaint data yet.</div>}
            </article>

            <article className="card chart-card chart-card-wide">
              <h2 className="section-title">Average rating trend</h2>
              <div className="chart-area chart-area-short">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyData} margin={{ top: 8, right: 12, left: -18, bottom: 4 }}>
                    <CartesianGrid stroke="#e5e5ea" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#8e8e93' }} />
                    <YAxis domain={[0, 5]} tick={{ fontSize: 12, fill: '#8e8e93' }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="avg_rating" name="Average rating" stroke={chartBlue} strokeWidth={3} dot={{ r: 4, fill: chartBlue }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </article>
          </section>

          <section className="card recent-complaints">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Guest care</p>
                <h2 className="section-title">Recent complaints</h2>
              </div>
              <Link className="text-link" to="/waiter/complaints">View complaints</Link>
            </div>
            {recentError && <div className="alert alert-error" role="alert">{recentError}</div>}
            <div className="table-wrap">
              <table>
                <thead><tr><th>Date</th><th>Guest</th><th>Category</th><th>Rating</th><th>Details</th><th>Status</th></tr></thead>
                <tbody>
                  {recent.map((item) => (
                    <tr key={item.id}>
                      <td>{displayDate(item.created_at)}</td>
                      <td>{item.customer_name || 'Guest'}</td>
                      <td>{labelForCategory(item.category)}</td>
                      <td>{item.rating}/5</td>
                      <td className="table-description">{item.description}</td>
                      <td><StatusBadge status={item.status} /></td>
                    </tr>
                  ))}
                  {!recent.length && !recentError && <tr><td colSpan="6" className="empty-table">No complaints recorded yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Metric({ label, value, description }) {
  return (
    <article className="stat-card">
      <p className="stat-card-label">{label}</p>
      <p className="stat-card-value">{value ?? '—'}</p>
      <p className="stat-card-sub">{description}</p>
    </article>
  );
}
