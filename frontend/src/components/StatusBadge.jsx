// Status badge for feedback type and complaint status
export default function StatusBadge({ status, type }) {
  if (type === 'feedback_type') {
    const isComplaint = status === 'COMPLAINT';
    const label = isComplaint ? 'Complaint' : 'Feedback';
    return (
      <span className={`sb ${isComplaint ? 'sb-danger' : 'sb-blue'}`}>
        <style>{STYLES}</style>
        <span className="sb-dot" aria-hidden="true" />
        {label}
      </span>
    );
  }

  const config = {
    OPEN: { cls: 'sb-warning', label: 'Open' },
    IN_PROGRESS: { cls: 'sb-blue', label: 'In Progress' },
    RESOLVED: { cls: 'sb-success', label: 'Resolved' },
  };
  const { cls, label } = config[status] || { cls: 'sb-neutral', label: status };

  return (
    <span className={`sb ${cls}`}>
      <style>{STYLES}</style>
      <span className="sb-dot" aria-hidden="true" />
      {label}
    </span>
  );
}

const STYLES = `
  .sb {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.3rem 0.7rem;
    border-radius: var(--radius-pill, 980px);
    font-size: 0.75rem;
    font-weight: 500;
    letter-spacing: -0.01em;
    line-height: 1.2;
    white-space: nowrap;
    border: 1px solid transparent;
    transition: filter 0.15s ease;
  }
  .sb:hover { filter: brightness(0.97); }
  .sb-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
    flex-shrink: 0;
    opacity: 0.85;
  }
  .sb-blue {
    background: var(--color-accent-tint, #e8f2ff);
    color: var(--color-accent, #0071e3);
    border-color: rgba(0, 113, 227, 0.15);
  }
  .sb-success {
    background: var(--color-accent-tint, #e8f2ff);
    color: var(--color-accent, #0071e3);
    border-color: rgba(0, 113, 227, 0.15);
  }
  .sb-warning {
    background: var(--color-surface, #f5f5f7);
    color: var(--color-text-secondary, #8e8e93);
    border-color: var(--color-border, #e5e5ea);
  }
  .sb-danger {
    background: var(--color-accent-tint, #e8f2ff);
    color: var(--color-accent, #0071e3);
    border-color: rgba(0, 113, 227, 0.15);
  }
  .sb-neutral {
    background: var(--color-surface, #f5f5f7);
    color: var(--color-text-secondary, #8e8e93);
    border-color: var(--color-border, #e5e5ea);
  }
`;