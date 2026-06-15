import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <div>
      <header className="hero">
        <p className="page-header__eyebrow">Wear Theory — Shopper CRM</p>
        <h1 className="hero__title">
          Reach the right
          <br />
          shoppers,
          <br />
          intelligently.
        </h1>
        <p className="hero__lead">
          A focused CRM for a fashion D2C brand — built around two moments where AI actually helps a
          marketer: deciding who to talk to, and deciding what to say.
        </p>
        <Link to="/">
          <button className="btn-ai">Open customers</button>
        </Link>
      </header>

      <section className="composition swiss-grid">
        <div className="composition__shape composition__shape--square" />
        <div className="composition__shape composition__shape--circle" />
        <div className="composition__shape composition__shape--line" />
      </section>

      <section>
        <p className="section-label">The workflow</p>
        <div className="home-grid">
          <Link to="/" className="home-card">
            <span className="home-card__index">01</span>
            <h2>Customers</h2>
            <p>Every shopper, with lifetime spend and order activity computed live from order data.</p>
          </Link>
          <Link to="/segments" className="home-card">
            <span className="home-card__index">02</span>
            <h2>Segments</h2>
            <p>Describe an audience in plain English, or build a filter by hand — AI translates intent into a query.</p>
          </Link>
          <Link to="/campaigns" className="home-card">
            <span className="home-card__index">03</span>
            <h2>Campaigns</h2>
            <p>Draft a message with AI, send to a segment, and watch delivery and engagement update live.</p>
          </Link>
        </div>
      </section>
    </div>
  );
}