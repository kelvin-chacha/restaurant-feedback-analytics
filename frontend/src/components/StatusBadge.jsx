// Status badge for feedback type and complaint status
export default function StatusBadge({ status, type }) {
  if (type === 'feedback_type') {
    const cls = status === 'COMPLAINT' ? 'badge-complaint' : 'badge-feedback';
    return <span className={`badge ${cls}`}>{status}</span>;
  }
  const classMap = {
    OPEN: 'badge-open',
    IN_PROGRESS: 'badge-in-progress',
    RESOLVED: 'badge-resolved',
  };
  const labelMap = { OPEN: 'Open', IN_PROGRESS: 'In Progress', RESOLVED: 'Resolved' };
  return (
    <span className={`badge ${classMap[status] || ''}`}>
      {labelMap[status] || status}
    </span>
  );
}
