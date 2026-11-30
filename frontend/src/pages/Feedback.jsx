import FeedbackForm from '../components/FeedbackForm';

export default function Feedback() {
  return (
    <section className="public-section feedback-page">
      <header className="page-header">
        <p className="eyebrow">Your experience matters</p>
        <h1 className="page-title text-center">Tell us about your visit.</h1>
        <p className="page-subtitle text-center">We read every response. Share a compliment, suggestion, or concern with our team.</p>
      </header>
      <div className="card feedback-card"><FeedbackForm /></div>
    </section>
  );
}
