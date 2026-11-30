import { Link } from 'react-router-dom';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <style>{`
        .footer {
          background: var(--color-surface);
          border-top: 1px solid var(--color-border);
          padding: 2rem 1rem 1rem;
          margin-top: auto;
        }
        @media (min-width: 768px) {
          .footer { padding: 3rem 1.5rem 1.25rem; }
        }
        .footer-inner {
          width: 100%;
          margin: 0;
        }
        .footer-content {
          display: grid;
          grid-template-columns: 1fr;
          gap: 1.5rem;
          margin-bottom: 1.5rem;
        }
        @media (min-width: 640px) {
          .footer-content { grid-template-columns: repeat(2, 1fr); }
        }
        @media (min-width: 1024px) {
          .footer-content { grid-template-columns: 1.4fr 1fr 1fr; gap: 2.5rem; }
        }
        .footer-brand-title {
          font-size: 1.1rem;
          font-weight: 700;
          letter-spacing: -0.02em;
          margin-bottom: 0.5rem;
          color: var(--color-text);
        }
        .footer-brand-tagline {
          font-size: 0.88rem;
          color: var(--color-text-secondary);
          line-height: 1.5;
          margin: 0;
        }
        .footer-col h4 {
          font-size: 0.8rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          margin-bottom: 0.75rem;
          color: var(--color-text);
        }
        .footer-brand-col h4 {
          text-transform: none;
          letter-spacing: -0.02em;
          font-size: 1.1rem;
        }
        .footer-col a,
        .footer-col p {
          display: block;
          font-size: 0.88rem;
          color: var(--color-text-secondary);
          margin-bottom: 0.6rem;
          transition: color 0.15s ease;
          text-decoration: none;
          line-height: 1.4;
        }
        .footer-col a:hover { color: var(--color-accent); }
        .footer-col p:last-child,
        .footer-col a:last-child { margin-bottom: 0; }
        .footer-bottom {
          border-top: 1px solid var(--color-border);
          padding-top: 1.25rem;
          text-align: center;
        }
        .footer-bottom p {
          font-size: 0.82rem;
          color: var(--color-text-secondary);
          margin: 0;
        }
        .footer-socials {
          display: flex;
          gap: 0.6rem;
          margin-top: 0.9rem;
        }
        .footer-socials a {
          width: 36px;
          height: 36px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 1px solid var(--color-border);
          border-radius: 50%;
          color: var(--color-text-secondary);
          background: #fff;
          transition: color 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
        }
        .footer-socials a:hover { color: var(--color-accent); border-color: var(--color-accent); transform: translateY(-2px); }
        .footer-socials a:focus-visible { outline: 3px solid rgba(0, 113, 227, 0.28); outline-offset: 3px; }
        .footer-socials svg { width: 17px; height: 17px; }
      `}</style>

      <div className="footer-inner">
        <div className="footer-content">
          <div className="footer-col footer-brand-col">
            <h4 className="footer-brand-title">The Restaurant</h4>
            <p className="footer-brand-tagline">
              Serving excellence since 2010. Your satisfaction is our priority.
            </p>
            <div className="footer-socials" aria-label="Social media">
              <a href="https://instagram.com" aria-label="Instagram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></svg></a>
              <a href="https://facebook.com" aria-label="Facebook"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.3v3h2.8v8z" /></svg></a>
            </div>
          </div>

          <div className="footer-col">
            <h4>Quick links</h4>
            <Link to="/">Home</Link>
            <Link to="/about">About</Link>
            <Link to="/feedback">Feedback</Link>
            <Link to="/contact">Contact</Link>
          </div>

          <div className="footer-col">
            <h4>Contact</h4>
            <p>123 Main Street, City</p>
            <a href="tel:+255700000000">+255 700 000 000</a>
            <a href="mailto:info@restaurant.com">info@restaurant.com</a>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© {year} The Restaurant. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}