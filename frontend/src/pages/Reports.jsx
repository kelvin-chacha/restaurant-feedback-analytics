import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import client from '../api/client';
import Alert from '../components/Alert';
import { categories, displayDate, errorMessage, labelForCategory } from '../lib/format';

const emptyFilters = { date_from: '', date_to: '', category: '', status: '', feedback_type: '', source: '' };
const chartPalette = ['#0071e3', '#5a9ff0', '#75b9ad', '#9c88c7', '#e3a65c', '#8e8e93', '#c4c4ca'];
const categoryRecommendations = {
  DELAYED_FOOD: 'Review ticket flow and prep-time handoffs during peak service.',
  COLD_FOOD: 'Audit pass temperatures and delivery timing before dishes leave the kitchen.',
  TASTE: 'Run recipe and plating checks with the kitchen leads.',
  WAITER_SERVICE: 'Coach front-of-house staff on table check-ins and response times.',
  CLEANLINESS: 'Increase cleaning checks and use a shift-by-shift signoff.',
  PRICE: 'Review menu-value feedback and make portions and pricing clear.',
  OTHER: 'Review recent comments at the next team huddle to identify repeat themes.',
};
const generalRecommendations = [
  'Review open complaints during shift handovers until each guest concern is resolved.',
  'Discuss recurring feedback in the weekly team meeting and assign a clear owner.',
  'Track ratings and resolution progress each month to measure whether changes help.',
];

export default function Reports() {
  const [filters, setFilters] = useState(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState(emptyFilters);
  const [records, setRecords] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [generatedAt, setGeneratedAt] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const reportPanelRef = useRef(null);
  const requestControllerRef = useRef(null);
  const filterDebounceRef = useRef(null);

  const loadReport = useCallback(async (activeFilters = emptyFilters) => {
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    setLoading(true);
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(activeFilters).filter(([, value]) => value));
      const allRecords = [];
      let nextUrl = '/api/reports/';
      let firstPage = true;

      while (nextUrl) {
        const { data } = await client.get(nextUrl, {
          ...(firstPage ? { params } : {}),
          signal: controller.signal,
        });
        allRecords.push(...(data.results || []));
        nextUrl = data.next;
        firstPage = false;
      }

      setRecords(allRecords);
      setAppliedFilters(activeFilters);
      setGeneratedAt(new Date());
      setLoaded(true);
    } catch (requestError) {
      if (!controller.signal.aborted) setError(errorMessage(requestError));
    } finally {
      if (requestControllerRef.current === controller) setLoading(false);
    }
  }, []);

  useEffect(() => { loadReport(); }, [loadReport]);
  useEffect(() => () => {
    window.clearTimeout(filterDebounceRef.current);
    requestControllerRef.current?.abort();
  }, []);

  const summary = useMemo(() => summarize(records), [records]);
  const monthlyData = useMemo(() => buildMonthlyData(records), [records]);
  const complaintCategories = useMemo(() => buildCategoryData(records), [records]);
  const insights = complaintCategories.slice(0, 3);
  const recommendations = buildRecommendations(insights);
  const performance = getPerformance(summary, records.length);
  const trend = getTrend(monthlyData);
  const periodLabel = getPeriodLabel(records, appliedFilters);

  function applyFilters(event) {
    event.preventDefault();
    window.clearTimeout(filterDebounceRef.current);
    filterDebounceRef.current = window.setTimeout(() => loadReport(filters), 400);
  }

  function clearFilters() {
    setFilters(emptyFilters);
    window.clearTimeout(filterDebounceRef.current);
    filterDebounceRef.current = window.setTimeout(() => loadReport(emptyFilters), 400);
  }

  async function exportCsv() {
    setExportingCsv(true);
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(appliedFilters).filter(([, value]) => value));
      const { data } = await client.get('/api/reports/export/', { params, responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'guest_feedback_report.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setExportingCsv(false);
    }
  }

  async function downloadPdf() {
    const panel = reportPanelRef.current;
    if (!panel) {
      setError('The report is not ready to export. Please try again.');
      return;
    }

    setExportingPdf(true);
    setError('');
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);
      if (document.fonts?.ready) await document.fonts.ready;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

      const canvas = await html2canvas(panel, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: panel.scrollWidth,
        height: panel.scrollHeight,
        windowWidth: document.documentElement.clientWidth,
        windowHeight: Math.max(document.documentElement.clientHeight, panel.scrollHeight),
        scrollX: 0,
        scrollY: 0,
        ignoreElements: (element) => element.classList?.contains('no-pdf'),
      });

      if (!canvas.width || !canvas.height) {
        throw new Error('The report panel rendered as an empty image.');
      }

      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
      addCanvasPages(pdf, canvas, panel);
      pdf.save(`guest-feedback-analysis-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (exportError) {
      console.error('Unable to generate the report PDF.', exportError);
      setError('Unable to generate the PDF report. Please try again.');
    } finally {
      setExportingPdf(false);
    }
  }

  return (
    <div className="staff-page-content reports-page">
      <header className="page-header">
        <p className="eyebrow">Insights &amp; exports</p>
        <h1 className="page-title">Feedback reports</h1>
        <p className="page-subtitle">Review the complete guest feedback analysis and export a matching PDF.</p>
      </header>

      {error && <Alert tone="error">{error}</Alert>}

      <form className="card report-filters no-print" onSubmit={applyFilters}>
        <div className="report-filter-grid">
          <FilterField label="From" type="date" value={filters.date_from} onChange={(value) => setFilters({ ...filters, date_from: value })} />
          <FilterField label="To" type="date" value={filters.date_to} onChange={(value) => setFilters({ ...filters, date_to: value })} />
          <label><span className="form-label">Category</span><select className="form-input" value={filters.category} onChange={(event) => setFilters({ ...filters, category: event.target.value })}><option value="">All categories</option>{categories.map(([key, title]) => <option value={key} key={key}>{title}</option>)}</select></label>
          <label><span className="form-label">Type</span><select className="form-input" value={filters.feedback_type} onChange={(event) => setFilters({ ...filters, feedback_type: event.target.value })}><option value="">All types</option><option value="FEEDBACK">Feedback</option><option value="COMPLAINT">Complaint</option></select></label>
          <label><span className="form-label">Status</span><select className="form-input" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All statuses</option><option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="RESOLVED">Resolved</option></select></label>
          <label><span className="form-label">Source</span><select className="form-input" value={filters.source} onChange={(event) => setFilters({ ...filters, source: event.target.value })}><option value="">All sources</option><option value="WEBSITE">Website</option><option value="WAITER">Waiter</option></select></label>
        </div>
        <div className="report-actions">
          <button className="btn btn-primary" type="submit">{loading ? 'Applying…' : 'Apply filters'}</button>
          <button className="btn btn-secondary" type="button" onClick={clearFilters}>Clear</button>
          <button className="btn btn-secondary" type="button" onClick={exportCsv} disabled={exportingCsv}>{exportingCsv ? 'Preparing CSV…' : 'Export CSV'}</button>
          <button className="btn btn-secondary" type="button" onClick={() => window.print()}>Print</button>
        </div>
      </form>

      {!loaded && loading && <div className="loading-state"><span className="spinner" aria-label="Loading report" /></div>}

      {loaded && (
        <>
          <div className="report-panel-actions no-print">
            <p>{records.length.toLocaleString()} {records.length === 1 ? 'record' : 'records'} in this report{loading ? ' · Updating…' : ''}</p>
            <button className="btn btn-primary" type="button" onClick={downloadPdf} disabled={loading || exportingPdf}>
              {exportingPdf ? 'Preparing PDF…' : 'Download PDF Report'}
            </button>
          </div>

          <div className="report-panel" id="report-panel" ref={reportPanelRef}>
            <header className="report-branding" data-pdf-break>
              <div className="report-brand">
                <span className="report-logo" aria-hidden="true">R</span>
                <div>
                  <p className="report-brand-name">The Restaurant</p>
                  <p className="report-brand-caption">Guest experience analytics</p>
                </div>
              </div>
              <div className="report-title-block">
                <h2>Guest Feedback &amp; Complaint Analysis</h2>
                <p>Report period: <strong>{periodLabel}</strong></p>
                <p>Date generated: <strong>{generatedAt ? generatedAt.toLocaleString() : '—'}</strong></p>
              </div>
            </header>

            <section className="report-section report-executive" data-pdf-break>
              <SectionHeading eyebrow="At a glance" title="Executive summary" />
              <p>
                {summary.totalRecords
                  ? `This period includes ${summary.totalFeedback.toLocaleString()} ${summary.totalFeedback === 1 ? 'feedback record' : 'feedback records'} and ${summary.totalComplaints.toLocaleString()} ${summary.totalComplaints === 1 ? 'complaint' : 'complaints'}. The average guest rating is ${summary.averageRating.toFixed(1)} out of 5, with a ${summary.resolutionRate.toFixed(0)}% complaint resolution rate.`
                  : 'There are no feedback or complaint records for this report period yet.'}
              </p>
            </section>

            <section className="report-section" data-pdf-break>
              <SectionHeading eyebrow="Key measures" title="Performance at a glance" />
              <div className="report-kpi-grid">
                <Metric label="Total feedback" value={summary.totalFeedback} />
                <Metric label="Total complaints" value={summary.totalComplaints} />
                <Metric label="Open complaints" value={summary.openComplaints} />
                <Metric label="Average rating" value={`${summary.averageRating.toFixed(1)} / 5`} />
                <Metric label="Resolution rate" value={`${summary.resolutionRate.toFixed(0)}%`} />
              </div>
            </section>

            <section className="report-section" data-pdf-break>
              <SectionHeading eyebrow="Visual analysis" title="Feedback patterns" />
              <div className="report-chart-grid">
                <article className="report-chart-card">
                  <h3>Feedback volume by month</h3>
                  <div className="report-chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyData} margin={{ top: 8, right: 12, left: -18, bottom: 4 }}>
                        <CartesianGrid stroke="#e5e5ea" vertical={false} />
                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#8e8e93' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#8e8e93' }} />
                        <Tooltip />
                        <Bar dataKey="total" name="Records" fill="#0071e3" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </article>

                <article className="report-chart-card">
                  <h3>Complaints by category</h3>
                  {complaintCategories.length ? (
                    <>
                      <div className="report-chart-area">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={complaintCategories} dataKey="count" nameKey="label" innerRadius={48} outerRadius={82} paddingAngle={2} isAnimationActive={false}>
                              {complaintCategories.map((entry, index) => <Cell key={entry.category} fill={chartPalette[index % chartPalette.length]} />)}
                            </Pie>
                            <Tooltip formatter={(value, _name, item) => [value, item.payload.label]} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <ul className="report-chart-legend">
                        {complaintCategories.map((item, index) => (
                          <li key={item.category}>
                            <span className="legend-dot" style={{ backgroundColor: chartPalette[index % chartPalette.length] }} />
                            <span>{item.label}</span><strong>{item.count}</strong>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : <p className="report-chart-empty">No complaints in this report period.</p>}
                </article>

                <article className="report-chart-card report-chart-wide">
                  <h3>Average rating trend</h3>
                  <div className="report-chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={monthlyData} margin={{ top: 8, right: 12, left: -18, bottom: 4 }}>
                        <CartesianGrid stroke="#e5e5ea" vertical={false} />
                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#8e8e93' }} />
                        <YAxis domain={[0, 5]} tick={{ fontSize: 11, fill: '#8e8e93' }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="averageRating" name="Average rating" stroke="#0071e3" strokeWidth={2.5} dot={{ r: 3, fill: '#0071e3' }} connectNulls={false} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </article>
              </div>
            </section>

            <section className="report-section report-performance" data-pdf-break>
              <SectionHeading eyebrow="Service health" title="Performance status" />
              <div className={`report-performance-card report-performance-${performance.key}`}>
                <span className="report-performance-dot" aria-hidden="true" />
                <div>
                  <strong>{performance.label}</strong>
                  <p>{performance.description}</p>
                </div>
              </div>
            </section>

            <section className="report-section" data-pdf-break>
              <SectionHeading eyebrow="Month over month" title="Trend analysis" />
              <div className="report-trend-grid">
                <article className="report-trend-card">
                  <span>Complaint volume</span>
                  <p>{trend.complaints}</p>
                </article>
                <article className="report-trend-card">
                  <span>Average rating</span>
                  <p>{trend.rating}</p>
                </article>
              </div>
            </section>

            <section className="report-section" data-pdf-break>
              <SectionHeading eyebrow="What guests mention" title="Top 3 complaint categories" />
              {insights.length ? (
                <ol className="report-insight-list">
                  {insights.map((item) => (
                    <li key={item.category}>
                      <span className="report-insight-rank">{item.rank}</span>
                      <p><strong>{item.label}</strong><span>{item.count} {item.count === 1 ? 'complaint' : 'complaints'}</span></p>
                    </li>
                  ))}
                </ol>
              ) : <p className="report-muted">No complaint categories were recorded for this period.</p>}
            </section>

            <section className="report-section" data-pdf-break>
              <SectionHeading eyebrow="Next steps" title="Recommendations" />
              <ol className="report-recommendations">
                {recommendations.map((recommendation, index) => (
                  <li key={`${index}-${recommendation}`}>
                    <span>Recommendation {index + 1}</span>
                    <p>{recommendation}</p>
                  </li>
                ))}
              </ol>
            </section>

            <section className="report-section report-detailed-data" data-pdf-break>
              <SectionHeading eyebrow="Record-level detail" title="Detailed feedback data" />
              <div className="report-table-wrap">
                <table className="report-data-table">
                  <thead>
                    <tr data-pdf-break><th>Date</th><th>Type</th><th>Category</th><th>Rating</th><th>Description</th><th>Recorded by</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {records.map((item) => (
                      <tr key={item.id} data-pdf-break>
                        <td>{displayDate(item.created_at)}</td>
                        <td>{item.feedback_type === 'COMPLAINT' ? 'Complaint' : 'Feedback'}</td>
                        <td>{labelForCategory(item.category)}</td>
                        <td>{item.rating}/5</td>
                        <td className="report-data-description">
                          {item.description}
                          {item.customer_name && <span className="report-data-customer">{item.customer_name}</span>}
                        </td>
                        <td>{item.recorded_by_name || '—'}</td>
                        <td><ReportStatus status={item.status} /></td>
                      </tr>
                    ))}
                    {!records.length && <tr><td colSpan="7" className="empty-table">No records match these filters.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function summarize(records) {
  const complaints = records.filter((item) => item.feedback_type === 'COMPLAINT');
  const feedback = records.filter((item) => item.feedback_type === 'FEEDBACK');
  const rated = records.filter((item) => Number.isFinite(Number(item.rating)));
  const resolved = complaints.filter((item) => item.status === 'RESOLVED').length;
  return {
    totalRecords: records.length,
    totalFeedback: feedback.length,
    totalComplaints: complaints.length,
    openComplaints: complaints.filter((item) => item.status === 'OPEN').length,
    averageRating: rated.length
      ? rated.reduce((sum, item) => sum + Number(item.rating), 0) / rated.length
      : 0,
    resolutionRate: complaints.length ? (resolved / complaints.length) * 100 : 0,
  };
}

function buildMonthlyData(records) {
  const byMonth = new Map();
  records.forEach((item) => {
    const date = new Date(item.created_at);
    if (Number.isNaN(date.getTime())) return;
    const key = monthKey(date);
    const month = byMonth.get(key) || { total: 0, complaints: 0, ratingTotal: 0, ratingCount: 0 };
    month.total += 1;
    if (item.feedback_type === 'COMPLAINT') month.complaints += 1;
    if (Number.isFinite(Number(item.rating))) {
      month.ratingTotal += Number(item.rating);
      month.ratingCount += 1;
    }
    byMonth.set(key, month);
  });

  const latestKey = [...byMonth.keys()].sort().at(-1) || monthKey(new Date());
  const [latestYear, latestMonth] = latestKey.split('-').map(Number);
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(latestYear, latestMonth - 1 - (11 - index), 1);
    const key = monthKey(date);
    const values = byMonth.get(key) || { total: 0, complaints: 0, ratingTotal: 0, ratingCount: 0 };
    return {
      key,
      month: date.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
      total: values.total,
      complaints: values.complaints,
      averageRating: values.ratingCount ? values.ratingTotal / values.ratingCount : null,
    };
  });
}

function buildCategoryData(records) {
  const counts = new Map();
  records.filter((item) => item.feedback_type === 'COMPLAINT').forEach((item) => {
    counts.set(item.category, (counts.get(item.category) || 0) + 1);
  });
  return [...counts.entries()]
    .map(([category, count]) => ({ category, label: labelForCategory(category), count }))
    .sort((first, second) => second.count - first.count || first.label.localeCompare(second.label))
    .map((item, index) => ({ ...item, rank: index + 1 }));
}

function getPerformance(summary, recordCount) {
  if (!recordCount) {
    return { key: 'stable', label: 'Stable', description: 'Not enough data is available yet for a reliable assessment.' };
  }
  if (summary.averageRating >= 4 && (!summary.totalComplaints || summary.resolutionRate >= 80)) {
    return { key: 'excellent', label: 'Excellent', description: 'Guest ratings and complaint follow-up are performing well.' };
  }
  if (summary.averageRating < 3 || (summary.totalComplaints > 0 && summary.resolutionRate < 50)) {
    return { key: 'at-risk', label: 'At Risk', description: 'Guest ratings or complaint follow-up need prompt attention.' };
  }
  return { key: 'stable', label: 'Stable', description: 'Performance is steady, with opportunities to improve consistency.' };
}

function getTrend(monthlyData) {
  const current = monthlyData.at(-1);
  const previous = monthlyData.at(-2);
  const complaintChange = current.complaints - previous.complaints;
  let complaints;
  if (!previous.complaints && !current.complaints) {
    complaints = `No complaints were recorded in ${current.month} or ${previous.month}.`;
  } else if (!previous.complaints) {
    complaints = `${current.complaints} ${current.complaints === 1 ? 'complaint was' : 'complaints were'} recorded in ${current.month}; ${previous.month} had none.`;
  } else if (!complaintChange) {
    complaints = `Complaint volume was unchanged at ${current.complaints} in ${current.month} compared with ${previous.month}.`;
  } else {
    const percentage = Math.round(Math.abs(complaintChange / previous.complaints) * 100);
    const direction = complaintChange > 0 ? 'increased' : 'decreased';
    complaints = `Complaints ${direction} by ${percentage}% compared with ${previous.month} (${current.complaints} vs ${previous.complaints}).`;
  }

  if (current.averageRating === null && previous.averageRating === null) {
    return { complaints, rating: 'No ratings are available for this month-to-month comparison.' };
  }
  if (previous.averageRating === null) {
    return { complaints, rating: `Average rating in ${current.month}: ${current.averageRating.toFixed(1)} / 5; no earlier rating baseline is available.` };
  }
  if (current.averageRating === null) {
    return { complaints, rating: `No ratings were recorded in ${current.month}; ${previous.month} averaged ${previous.averageRating.toFixed(1)} / 5.` };
  }
  const ratingChange = current.averageRating - previous.averageRating;
  const direction = ratingChange > 0 ? 'up' : ratingChange < 0 ? 'down' : 'unchanged';
  return {
    complaints,
    rating: `Average rating is ${direction} ${Math.abs(ratingChange).toFixed(1)} points (${current.averageRating.toFixed(1)} vs ${previous.averageRating.toFixed(1)} / 5).`,
  };
}

function buildRecommendations(insights) {
  const specific = insights.map((item) =>
    `${item.label} (${item.count} ${item.count === 1 ? 'complaint' : 'complaints'}): ${categoryRecommendations[item.category] || categoryRecommendations.OTHER}`
  );
  return [...specific, ...generalRecommendations].slice(0, 3);
}

function getPeriodLabel(records, filters) {
  const recordDates = records
    .map((item) => new Date(item.created_at))
    .filter((date) => !Number.isNaN(date.getTime()))
    .sort((first, second) => first - second);
  const start = filters.date_from || recordDates[0];
  const end = filters.date_to || recordDates.at(-1);
  if (!start && !end) return 'All available dates';
  if (start && !end) return `${formatPeriodDate(start)} – Present`;
  if (!start && end) return `Through ${formatPeriodDate(end)}`;
  if (start && end && dateKey(start) === dateKey(end)) return formatPeriodDate(start);
  return `${formatPeriodDate(start)} – ${formatPeriodDate(end)}`;
}

function formatPeriodDate(value) {
  const date = value instanceof Date ? value : new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function dateKey(value) {
  const date = value instanceof Date ? value : new Date(`${value}T12:00:00`);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function addCanvasPages(pdf, canvas, panel) {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const pageSliceHeight = Math.floor((canvas.width * pageHeight) / pageWidth);
  const scale = canvas.width / panel.clientWidth;
  const panelTop = panel.getBoundingClientRect().top;
  const safeBreaks = [...panel.querySelectorAll('[data-pdf-break]')]
    .map((element) => Math.round((element.getBoundingClientRect().top - panelTop) * scale))
    .filter((offset) => offset > 0 && offset < canvas.height)
    .sort((first, second) => first - second);

  let start = 0;
  let pageNumber = 0;
  while (start < canvas.height) {
    const limit = Math.min(start + pageSliceHeight, canvas.height);
    const preferredBreaks = safeBreaks.filter((offset) =>
      offset > start + pageSliceHeight * 0.55 && offset <= limit
    );
    const end = limit < canvas.height && preferredBreaks.length
      ? preferredBreaks[preferredBreaks.length - 1]
      : limit;
    const sliceHeight = end - start;
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = canvas.width;
    pageCanvas.height = sliceHeight;
    const context = pageCanvas.getContext('2d');
    if (!context) throw new Error('Could not prepare a PDF page image.');
    context.drawImage(canvas, 0, start, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);

    if (pageNumber > 0) pdf.addPage();
    const imageHeight = (sliceHeight * pageWidth) / canvas.width;
    pdf.addImage(pageCanvas.toDataURL('image/png'), 'PNG', 0, 0, pageWidth, imageHeight, `report-page-${pageNumber}`, 'FAST');
    start = end;
    pageNumber += 1;
  }
}

function SectionHeading({ eyebrow, title }) {
  return (
    <div className="report-section-heading">
      <p>{eyebrow}</p>
      <h2>{title}</h2>
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <article className="report-kpi">
      <p>{label}</p>
      <strong>{typeof value === 'number' ? value.toLocaleString() : value}</strong>
    </article>
  );
}

function ReportStatus({ status }) {
  if (!status) return <span className="report-status report-status-none">—</span>;
  const label = status === 'IN_PROGRESS' ? 'In progress' : status.charAt(0) + status.slice(1).toLowerCase();
  return <span className={`report-status report-status-${status.toLowerCase().replace('_', '-')}`}>{label}</span>;
}

function FilterField({ label, type, value, onChange }) {
  return <label><span className="form-label">{label}</span><input className="form-input" type={type} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}
