export default function Contact() {
  return (
    <section className="container mx-auto grid max-w-5xl gap-10 py-10 sm:grid-cols-2 sm:py-16">
      <div>
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-accent">Say hello</p>
        <h1 className="mb-4 text-4xl font-semibold tracking-tight text-text">We’d love to hear from you.</h1>
        <p>Questions, a special request, or just want to say hello? Our team is happy to help.</p>
      </div>
      <div className="card">
        <h2 className="mb-5 text-xl font-semibold text-text">Visit or get in touch</h2>
        <dl className="space-y-5">
          <div><dt className="text-sm font-semibold text-text">Address</dt><dd className="text-muted">123 Main Street<br />City, State 12345</dd></div>
          <div><dt className="text-sm font-semibold text-text">Email</dt><dd><a href="mailto:info@restaurant.com">info@restaurant.com</a></dd></div>
          <div><dt className="text-sm font-semibold text-text">Hours</dt><dd className="text-muted">Monday – Sunday · 11:00 am – 10:00 pm</dd></div>
        </dl>
      </div>
    </section>
  );
}
