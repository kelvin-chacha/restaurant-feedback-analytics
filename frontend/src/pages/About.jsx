import { Link } from 'react-router-dom';

export default function About({ compact = false }) {
  return (
    <section className={`about-page${compact ? ' home-about' : ''}`}>
      <style>{STYLES}</style>

      <div className="about-inner">
        <p className="about-eyebrow">Our story</p>
        {compact
          ? <h2 className="about-title">A place to feel at home.</h2>
          : <h1 className="about-title">A place to feel at home.</h1>}

        <div className="about-grid">
          <div className="about-copy">
            <p className="about-lede">
              Great meals are about more than what’s on the plate. They’re about
              feeling welcome, sharing stories, and making time for one another.
            </p>
            <p>
              We bring seasonal ingredients and thoughtful cooking together in
              dishes made to be enjoyed without a fuss.
            </p>
            <p>
              From a relaxed lunch to a long evening with friends, our team is
              here to make every visit feel personal.
            </p>
            <Link className="about-link" to="/contact">Come visit us <span aria-hidden="true">→</span></Link>
          </div>

          <figure className="about-image">
            <img
              src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&h=900&q=85"
              alt="A warmly lit restaurant dining room ready to welcome guests"
              loading="lazy"
              width="1200"
              height="900"
            />
            <figcaption>Good food, thoughtful service, and a table worth returning to.</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

const STYLES = `
  .about-page {
    padding: 3rem 1rem;
    background: var(--color-surface-2);
  }
  @media (min-width: 768px) {
    .about-page { padding: 4rem 1.5rem; }
  }

  .about-inner {
    width: 100%;
  }

  .about-eyebrow {
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--color-accent);
    margin: 0 0 0.5rem;
  }

  .about-title {
    font-size: clamp(1.75rem, 5vw, 2.75rem);
    font-weight: 700;
    letter-spacing: -0.03em;
    line-height: 1.1;
    color: var(--color-text);
    margin: 0 0 1.75rem;
  }

  .about-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1.5rem;
    align-items: center;
  }
  @media (min-width: 768px) {
    .about-grid {
      grid-template-columns: 1fr 1fr;
      gap: 3rem;
    }
  }

  .about-copy p {
    color: var(--color-text-secondary);
    font-size: 0.98rem;
    line-height: 1.7;
    margin: 0 0 0.9rem;
  }
  .about-copy .about-lede {
    color: var(--color-text);
    font-size: clamp(1.1rem, 2vw, 1.35rem);
    font-weight: 550;
    line-height: 1.5;
  }
  .about-copy p:last-of-type { margin-bottom: 1.1rem; }

  .about-link {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.94rem;
    font-weight: 600;
  }
  .about-link span { transition: transform 0.2s ease; }
  .about-link:hover span { transform: translateX(3px); }

  .about-image {
    margin: 0;
  }
  .about-image img {
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
    border-radius: var(--radius);
    box-shadow: var(--shadow-md);
  }
  .about-image figcaption {
    margin-top: 0.65rem;
    color: var(--color-text-secondary);
    font-size: 0.82rem;
  }
`;