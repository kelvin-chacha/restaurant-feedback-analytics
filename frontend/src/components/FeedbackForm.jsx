import { useState } from 'react';
import client from '../api/client';
import { categories, errorMessage } from '../lib/format';

const initialForm = {
  customer_name: '',
  feedback_type: 'FEEDBACK',
  category: 'OTHER',
  rating: 5,
  description: '',
};

export default function FeedbackForm({ endpoint = '/api/public/feedback/', submitLabel = 'Send Feedback' }) {
  const [form, setForm] = useState(initialForm);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const update = (event) =>
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      await client.post(endpoint, { ...form, rating: Number(form.rating) });
      setSent(true);
      setForm(initialForm);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div className="ff-success" role="status">
        <style>{`
          .ff-success {
            background: var(--color-accent-tint);
            border: 1px solid rgba(0, 113, 227, 0.18);
            border-radius: var(--radius);
            padding: 2rem 1.5rem;
            text-align: center;
          }
          .ff-success-icon {
            width: 56px; height: 56px;
            margin: 0 auto 1rem;
            display: flex; align-items: center; justify-content: center;
            background: var(--color-accent);
            color: #fff;
            border-radius: 50%;
          }
          .ff-success-title {
            font-size: 1.15rem;
            font-weight: 600;
            color: var(--color-text);
            margin: 0 0 0.35rem;
            letter-spacing: -0.01em;
          }
          .ff-success-text {
            font-size: 0.92rem;
            color: var(--color-text-secondary);
            margin: 0;
          }
          .ff-success-btn {
            margin-top: 1.25rem;
            background: none;
            border: none;
            color: var(--color-accent);
            font-weight: 500;
            font-size: 0.92rem;
            cursor: pointer;
            padding: 0.5rem 1rem;
            border-radius: var(--radius-pill);
            transition: background 0.15s ease;
          }
          .ff-success-btn:hover { background: rgba(0,113,227,0.08); }
        `}</style>

        <div className="ff-success-icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </div>
        <h3 className="ff-success-title">Thank you for sharing</h3>
        <p className="ff-success-text">Your feedback helps us make every visit better.</p>
        <button className="ff-success-btn" onClick={() => setSent(false)} type="button">
          Send another response
        </button>
      </div>
    );
  }

  return (
    <form className="ff-form" onSubmit={submit}>
      <style>{`
        .ff-form { display: flex; flex-direction: column; gap: 1.25rem; }
        .ff-form .form-input { width: 100%; }
        .ff-row {
          display: grid;
          grid-template-columns: 1fr;
          gap: 1.25rem;
        }
        @media (min-width: 640px) {
          .ff-row { grid-template-columns: 1fr 1fr; }
        }
        .ff-muted { color: var(--color-text-secondary); font-weight: 400; font-size: 0.85em; }
        .ff-hint { font-size: 0.82rem; color: var(--color-text-secondary); margin-top: 0.35rem; }

        .ff-rating {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }
        .ff-rating-label {
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.6rem 1rem;
          border: 1.5px solid var(--color-border);
          border-radius: var(--radius-pill);
          background: var(--color-bg);
          color: var(--color-text-secondary);
          font-size: 0.88rem;
          font-weight: 500;
          transition: all 0.15s ease;
          min-height: 44px;
          -webkit-tap-highlight-color: transparent;
        }
        .ff-rating-label:hover {
          border-color: var(--color-accent);
          color: var(--color-accent);
        }
        .ff-rating-label.is-selected {
          border-color: var(--color-accent);
          background: var(--color-accent);
          color: #fff;
          box-shadow: var(--shadow-sm);
        }
        .ff-rating-label svg { flex-shrink: 0; }
        .ff-rating-label .sr-only {
          position: absolute;
          width: 1px; height: 1px;
          padding: 0; margin: -1px;
          overflow: hidden;
          clip: rect(0,0,0,0);
          white-space: nowrap; border: 0;
        }

        .ff-textarea {
          min-height: 120px;
          resize: vertical;
          font-family: var(--font-family);
        }

        .ff-submit-row { padding-top: 0.25rem; }
        .ff-submit {
          width: 100%;
        }
        @media (min-width: 640px) {
          .ff-submit { width: auto; min-width: 160px; }
        }
      `}</style>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="ff-row">
        <label className="form-group">
          <span className="form-label">
            Your name <span className="ff-muted">(optional)</span>
          </span>
          <input
            className="form-input"
            name="customer_name"
            value={form.customer_name}
            onChange={update}
            maxLength="255"
            autoComplete="name"
            placeholder="your name"
          />
        </label>

        <label className="form-group">
          <span className="form-label">What would you like to share?</span>
          <select
            className="form-input"
            name="feedback_type"
            value={form.feedback_type}
            onChange={update}
          >
            <option value="FEEDBACK">A compliment or suggestion</option>
            <option value="COMPLAINT">A complaint</option>
          </select>
        </label>
      </div>

      <label className="form-group">
        <span className="form-label">Category</span>
        <select
          className="form-input"
          name="category"
          value={form.category}
          onChange={update}
        >
          {categories.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
        <legend className="form-label" style={{ marginBottom: '0.6rem' }}>
          How was your visit?
        </legend>
        <div className="ff-rating" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((rating) => {
            const selected = Number(form.rating) === rating;
            return (
              <label
                key={rating}
                className={`ff-rating-label${selected ? ' is-selected' : ''}`}
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="rating"
                  value={rating}
                  checked={selected}
                  onChange={update}
                />
                <Star filled={selected} />
                <span>{rating}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <label className="form-group">
        <span className="form-label">Tell us more</span>
        <textarea
          className="form-input ff-textarea"
          name="description"
          value={form.description}
          onChange={update}
          required
          minLength="2"
          maxLength="5000"
          placeholder="What stood out during your visit?"
        />
        <div className="ff-hint">
          {form.description.length} / 5000
        </div>
      </label>

      <div className="ff-submit-row">
        <button
          className="btn btn-primary ff-submit"
          disabled={pending}
          type="submit"
        >
          {pending ? 'Sending…' : submitLabel}
        </button>
      </div>
    </form>
  );
}

function Star({ filled }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}