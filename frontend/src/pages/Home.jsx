import { Link } from 'react-router-dom';

const highlights = [
  ['01', 'Thoughtful cooking', 'Seasonal ingredients, prepared with care and served at their best.'],
  ['02', 'Warm hospitality', 'A welcoming table and attentive service, from the first hello to the last bite.'],
  ['03', 'Your voice matters', 'We listen closely and use every note to make the next visit even better.'],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-white/80">A neighborhood table</p>
        <h1>Good food. A better<br className="hidden sm:block" /> kind of gathering.</h1>
        <p>Freshly prepared favorites, an easygoing atmosphere, and hospitality that feels like coming home.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link className="btn rounded-card bg-white text-accent hover:bg-accent-tint" to="/menu">Explore our menu</Link>
          <Link className="btn border border-white/60 bg-transparent text-white hover:bg-white/10" to="/feedback">Share your experience</Link>
        </div>
      </section>
      <section className="container py-16 sm:py-20">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-accent">Made for sharing</p>
          <h2 className="mb-4 text-3xl font-semibold tracking-tight text-text">A little more than a meal</h2>
          <p>Whether it’s a quick lunch or a long evening with friends, we’re glad you’re here.</p>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {highlights.map(([number, title, copy]) => (
            <article key={number} className="card">
              <span className="mb-5 inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent-tint text-sm font-semibold text-accent">{number}</span>
              <h3 className="mb-2 text-lg font-semibold text-text">{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="bg-surface py-14">
        <div className="container flex flex-col items-center justify-between gap-6 text-center sm:flex-row sm:text-left">
          <div>
            <p className="mb-1 text-sm font-semibold uppercase tracking-widest text-accent">We’re listening</p>
            <h2 className="text-2xl font-semibold text-text">Help us make your next visit even better.</h2>
          </div>
          <Link className="btn btn-primary" to="/feedback">Leave feedback</Link>
        </div>
      </section>
    </>
  );
}
