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

export default function FeedbackForm({ endpoint = '/api/public/feedback/', submitLabel = 'Send feedback' }) {
  const [form, setForm] = useState(initialForm);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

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
      <div className="rounded-card border border-emerald-200 bg-emerald-50 p-6 text-center" role="status">
        <p className="mb-1 text-lg font-semibold text-emerald-800">Thank you for sharing.</p>
        <p className="text-sm text-emerald-700">Your feedback helps us make every visit better.</p>
        <button className="mt-4 font-medium text-accent hover:underline" onClick={() => setSent(false)} type="button">
          Send another response
        </button>
      </div>
    );
  }

  return (
    <form className="space-y-5" onSubmit={submit}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="form-group">
          <span className="form-label">Your name <span className="text-muted">(optional)</span></span>
          <input className="form-input" name="customer_name" value={form.customer_name} onChange={update} maxLength="255" autoComplete="name" />
        </label>
        <label className="form-group">
          <span className="form-label">What would you like to share?</span>
          <select className="form-input" name="feedback_type" value={form.feedback_type} onChange={update}>
            <option value="FEEDBACK">A compliment or suggestion</option>
            <option value="COMPLAINT">A complaint</option>
          </select>
        </label>
      </div>
      <label className="form-group">
        <span className="form-label">Category</span>
        <select className="form-input" name="category" value={form.category} onChange={update}>
          {categories.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <fieldset>
        <legend className="form-label">How was your visit?</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((rating) => (
            <label key={rating} className={`cursor-pointer rounded-card border px-4 py-2 text-sm transition ${Number(form.rating) === rating ? 'border-accent bg-accent-tint font-semibold text-accent' : 'border-border bg-white text-muted hover:border-accent'}`}>
              <input className="sr-only" type="radio" name="rating" value={rating} checked={Number(form.rating) === rating} onChange={update} />
              {rating} {rating === 1 ? 'star' : 'stars'}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="form-group">
        <span className="form-label">Tell us more</span>
        <textarea className="form-input min-h-32 resize-y" name="description" value={form.description} onChange={update} required minLength="2" maxLength="5000" placeholder="What stood out during your visit?" />
      </label>
      <button className="btn btn-primary w-full sm:w-auto" disabled={pending} type="submit">
        {pending ? 'Sending…' : submitLabel}
      </button>
    </form>
  );
}
