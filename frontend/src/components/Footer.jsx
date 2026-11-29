import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-col">
          <h4>The Restaurant</h4>
          <p>Serving excellence since 2010. Your satisfaction is our priority.</p>
        </div>
        <div className="footer-col">
          <h4>Quick Links</h4>
          <Link to="/">Home</Link>
          <Link to="/menu">Menu</Link>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
        </div>
        <div className="footer-col">
          <h4>Feedback</h4>
          <Link to="/feedback">Leave Feedback</Link>
          <Link to="/services">Our Services</Link>
        </div>
        <div className="footer-col">
          <h4>Contact</h4>
          <p>123 Main Street</p>
          <p>City, State 12345</p>
          <p>info@restaurant.com</p>
        </div>
      </div>
      <div className="footer-bottom">
        <p>Restaurant Feedback System</p>
      </div>
    </footer>
  );
}
