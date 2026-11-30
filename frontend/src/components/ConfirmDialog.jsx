import { useEffect, useRef } from 'react';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmText,
  cancelText,
  tone,
  onConfirm,
  onCancel,
}) {
  const cancelButtonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    cancelButtonRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const confirmColor = tone === 'danger' ? '#B91C1C' : '#0077B6';

  return (
    <div
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      style={{
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        display: 'flex',
        inset: 0,
        justifyContent: 'center',
        overflowY: 'auto',
        padding: '1rem',
        position: 'fixed',
        zIndex: 1000,
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '1rem',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.22)',
          maxWidth: '28rem',
          padding: '1.5rem',
          width: '100%',
        }}
      >
        <h2 id="confirm-dialog-title" style={{ color: '#1D1D1F', margin: '0 0 0.75rem' }}>
          {title}
        </h2>
        <p style={{ color: '#4B5563', margin: '0 0 1.5rem', overflowWrap: 'anywhere' }}>
          {message}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'flex-end' }}>
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #CBD5E1',
              borderRadius: '0.625rem',
              color: '#1D1D1F',
              cursor: 'pointer',
              minHeight: '44px',
              padding: '0.625rem 1rem',
            }}
          >
            {cancelText || 'Cancel'}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={{
              backgroundColor: confirmColor,
              border: '1px solid transparent',
              borderRadius: '0.625rem',
              color: '#FFFFFF',
              cursor: 'pointer',
              minHeight: '44px',
              padding: '0.625rem 1rem',
            }}
          >
            {confirmText || 'Confirm'}
          </button>
        </div>
      </section>
    </div>
  );
}
