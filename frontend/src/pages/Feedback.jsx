import FeedbackForm from '../components/FeedbackForm';

export default function Feedback() {
  return (
    <section className="container mx-auto max-w-3xl py-8 sm:py-12">
      <header className="mb-7">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-accent">Your experience matters</p>
        <h1 className="mb-3 text-3xl font-semibold tracking-tight text-text">Tell us about your visit.</h1>
        <p>We read every response. Share a compliment, suggestion, or concern with our team.</p>
      </header>
      <div className="card"><FeedbackForm /></div>
    </section>
  );
}
