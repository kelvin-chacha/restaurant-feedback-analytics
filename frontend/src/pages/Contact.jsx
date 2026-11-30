import { useState } from 'react';
import client from '../api/client';
import { errorMessage } from '../lib/format';

const initialValues = { full_name: '', email: '', subject: '', message: '' };

export default function Contact() {
  const [values, setValues] = useState(initialValues);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    setSent(false);
    try {
      await client.post('/api/contact/', values);
      setValues(initialValues);
      setSent(true);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPending(false);
    }
  }

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  return (
    <section className="public-section contact-page">
      <header className="contact-intro">
        <p className="eyebrow">Say hello</p>
        <h1 className="page-title">Contact us</h1>
        <p className="page-subtitle">Send our team a message.</p>
      </header>

      <form className="card contact-form" onSubmit={submit}>
        <h2 className="section-title">Send a message</h2>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {sent && <div className="alert alert-success" role="status">Thank you. Your message has been sent.</div>}
        <div className="contact-form-grid">
          <label className="form-group">
            <span className="form-label">Full Name</span>
            <input className="form-input" name="full_name" value={values.full_name} onChange={update} autoComplete="name" maxLength="255" required />
          </label>
          <label className="form-group">
            <span className="form-label">Email Address</span>
            <input className="form-input" type="email" name="email" value={values.email} onChange={update} autoComplete="email" required />
          </label>
        </div>
        <label className="form-group">
          <span className="form-label">Subject <span className="contact-optional">(optional)</span></span>
          <input className="form-input" name="subject" value={values.subject} onChange={update} maxLength="255" />
        </label>
        <label className="form-group">
          <span className="form-label">Message</span>
          <textarea className="form-input contact-message" name="message" value={values.message} onChange={update} maxLength="5000" minLength="2" required />
        </label>
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? 'Sending…' : 'Send Message'}
        </button>
      </form>

      <aside className="card contact-card">
        <h2 className="section-title">Visit or get in touch</h2>
        <dl className="contact-details">
          <div><dt>Address</dt><dd>123 Main Street<br />City, State 12345</dd></div>
          <div><dt>Email</dt><dd><a href="mailto:info@restaurant.com">info@restaurant.com</a></dd></div>
          <div><dt>Hours</dt><dd>Monday – Sunday · 11:00 am – 10:00 pm</dd></div>
        </dl>
      </aside>
    </section>
  );
}
