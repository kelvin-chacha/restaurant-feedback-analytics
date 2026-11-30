const services = [
  { title: 'Everyday dining', description: 'Comforting favorites and seasonal plates for lunch or dinner.', icon: 'dining' },
  { title: 'Celebrations', description: 'A relaxed, welcoming setting for the moments worth gathering around.', icon: 'celebration' },
  { title: 'Takeaway', description: 'Bring a few of your favorites home and enjoy them wherever you are.', icon: 'takeaway' },
];

export default function Services({ compact = false }) {
  return (
    <section className={`public-section services-page${compact ? ' services-home' : ' interior-page'}`}>
      <p className="eyebrow">What we offer</p>
      {compact
        ? <h2 className="page-title">Here for every occasion.</h2>
        : <h1 className="page-title">Here for every occasion.</h1>}
      <p className="page-subtitle">Good food and warm service, whether you’re stopping by or making an evening of it.</p>
      <div className="service-grid">
        {services.map((service) => (
          <article className="card service-card" key={service.title}>
            <span className="service-icon"><ServiceIcon type={service.icon} /></span>
            <h3>{service.title}</h3>
            <p>{service.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function ServiceIcon({ type }) {
  if (type === 'celebration') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
      </svg>
    );
  }

  if (type === 'takeaway') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 8h16l-1 13H5L4 8Z" />
        <path d="M9 8V5a3 3 0 0 1 6 0v3M9 12v1m6-1v1" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18m9-18v18m0-18c2 2 3 5 3 8h-3" />
    </svg>
  );
}
