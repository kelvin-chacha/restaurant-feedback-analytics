import { menuItems } from '../data/menu';

export default function Menu() {
  return (
    <section className="container mx-auto max-w-5xl py-10 sm:py-16">
      <header className="mb-9 text-center">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-accent">Made with care</p>
        <h1 className="mb-3 text-4xl font-semibold tracking-tight text-text">A taste of the menu</h1>
        <p>Seasonal favorites and familiar comforts, made for the table.</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        {menuItems.map((item) => (
          <article className="flex items-start justify-between gap-4 rounded-card border border-border bg-white p-5 shadow-sm" key={item.id}>
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-accent">{item.category}</p>
              <h2 className="mb-1 text-lg font-semibold text-text">{item.name}</h2>
              <p className="text-sm">{item.description}</p>
            </div>
            <span className="shrink-0 font-semibold text-text">${item.price.toFixed(2)}</span>
          </article>
        ))}
      </div>
      <p className="mt-6 text-center text-sm text-muted">Please let our team know about any dietary requirements or allergies.</p>
    </section>
  );
}
