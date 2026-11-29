const services = [
  ['Everyday dining', 'Comforting favorites and seasonal plates for lunch or dinner.'],
  ['Celebrations', 'A relaxed, welcoming setting for the moments worth gathering around.'],
  ['Takeaway', 'Bring a few of your favorites home and enjoy them wherever you are.'],
];

export default function Services() {
  return (
    <section className="container mx-auto max-w-5xl py-10 sm:py-16">
      <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-accent">What we offer</p>
      <h1 className="mb-3 text-4xl font-semibold tracking-tight text-text">Here for every occasion.</h1>
      <p className="mb-9 max-w-2xl">Good food and warm service, whether you’re stopping by or making an evening of it.</p>
      <div className="grid gap-5 md:grid-cols-3">
        {services.map(([title, copy], index) => (
          <article className="card" key={title}>
            <span className="mb-5 block text-sm font-semibold text-accent">0{index + 1}</span>
            <h2 className="mb-2 text-xl font-semibold text-text">{title}</h2>
            <p>{copy}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
