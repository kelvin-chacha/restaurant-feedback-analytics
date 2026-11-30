import { Link } from 'react-router-dom';
import { menuItems } from '../data/menu';
import About from './About';
import Services from './Services';

export default function Home() {
  return (
    <div className="home-page">
      <section className="hero">
        <div className="hero-copy">
          <p className="hero-eyebrow">A neighborhood table</p>
          <h1>Good food.<br />A better kind of gathering.</h1>
          <p>Freshly prepared favorites, an easygoing atmosphere, and hospitality that feels like coming home.</p>
          <div className="hero-actions">
            <a className="btn btn-primary" href="#dishes">Explore our dishes</a>
            <Link className="btn btn-outline" to="/feedback">Share your experience</Link>
          </div>
        </div>
      </section>

      <section id="dishes" className="public-section menu-preview">
        <div className="section-heading public-section-heading">
          <div>
            <p className="eyebrow">Made for sharing</p>
            <h2 className="section-title">Our kitchen favorites</h2>
            <p>Fresh ingredients, familiar comforts, and something delicious for every appetite.</p>
          </div>
        </div>
        <div className="menu-preview-grid" aria-label="Featured dishes">
          {menuItems.map((item) => (
            <article className="menu-preview-card" key={item.id}>
              <img src={item.image} alt={item.name} loading="lazy" width="700" height="900" />
              <div className="menu-preview-copy">
                <div className="menu-preview-heading"><h3>{item.name}</h3><span>${item.price.toFixed(2)}</span></div>
                <p>{item.description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <About compact />
      <Services compact />
    </div>
  );
}
