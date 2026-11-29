export default function About() {
  return (
    <section className="container mx-auto max-w-4xl py-10 sm:py-16">
      <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-accent">Our story</p>
      <h1 className="mb-6 text-4xl font-semibold tracking-tight text-text">A place to feel at home.</h1>
      <div className="grid gap-8 sm:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <p>We believe the best restaurant experiences are built from simple things: good ingredients, thoughtful cooking, and a table where everyone feels welcome.</p>
          <p>Since opening our doors, we’ve been proud to serve our neighborhood and bring people together over food made with care.</p>
          <p>Every visit is an opportunity to do a little better. We’re grateful when guests share what they loved and where we can improve.</p>
        </div>
        <aside className="rounded-card bg-accent p-7 text-white">
          <h2 className="mb-3 text-2xl font-semibold text-white">Come as you are.</h2>
          <p className="text-white/85">For weeknight dinners, celebrations, and all the moments in between.</p>
        </aside>
      </div>
    </section>
  );
}
