import { Link } from 'react-router-dom';
import Ticker from '../components/Ticker';

export default function Home() {
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', {
    day: '2-digit', month: 'long', year: 'numeric',
  });

  return (
    <div className="home">

      {/* ── Top bar ── */}
      <div className="home-topbar">
        <span>Wear Theory — Shopper CRM</span>
        <span>{dateStr}</span>
      </div>

      <div className="home-topbar">
        <span>Wear Theory — Shopper CRM</span>
        <span>{dateStr}</span>
      </div>

      <Ticker />   {/* ← add this line */}

      <section className="home-hero swiss-grid"></section>
      {/* ── Hero ── */}
      <section className="home-hero swiss-grid">
        <div className="home-hero__left">
          <p className="page-header__eyebrow" style={{ marginBottom: '20px' }}>
            AI-Native Mini CRM
          </p>
          <h1 className="home-hero__title">
            Reach<br />
            the right<br />
            <span className="home-hero__accent">shoppers.</span>
          </h1>
        </div>

        <div className="home-hero__right">
          <div className="home-status">
            <div className="home-status__bar" />
            <p className="home-status__label">System</p>
            <div className="home-status__row">
              <span>CRM API</span>
              <span className="home-status__live">● Live</span>
            </div>
            <div className="home-status__row">
              <span>Channel Service</span>
              <span className="home-status__live">● Live</span>
            </div>
            <div className="home-status__row">
              <span>Database</span>
              <span className="home-status__live">● Live</span>
            </div>
            <div className="home-status__divider" />
            <p className="home-status__desc">
              Two AI-powered moments — who to reach, and what to say. Everything else is precision CRM.
            </p>
            <Link to="/customers">
              <button className="btn-ai" style={{ width: '100%', marginTop: '20px' }}>
                Enter the CRM →
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Metrics strip ── */}
      <section className="home-metrics">
        <div className="home-metric">
          <strong>60+</strong>
          <span>Shoppers seeded</span>
        </div>
        <div className="home-metric">
          <strong>4</strong>
          <span>Channels supported</span>
        </div>
        <div className="home-metric">
          <strong>2</strong>
          <span>AI-powered actions</span>
        </div>
        <div className="home-metric">
          <strong>∞</strong>
          <span>Segments possible</span>
        </div>
      </section>

      {/* ── Workflow cards ── */}
      <section>
        <p className="section-label">The workflow</p>
        <div className="home-grid">
          <Link to="/customers" className="home-card">
            <div className="home-card__top">
              <span className="home-card__index">01</span>
              <span className="home-card__arrow">↗</span>
            </div>
            <h2>Customers</h2>
            <p>Every shopper in the base. Lifetime spend, order count, and recency computed live from order data.</p>
            <div className="home-card__tag">Data layer</div>
          </Link>
          <Link to="/segments" className="home-card">
            <div className="home-card__top">
              <span className="home-card__index">02</span>
              <span className="home-card__arrow">↗</span>
            </div>
            <h2>Segments</h2>
            <p>Type an audience description in plain English. AI converts it to a structured filter and previews it instantly.</p>
            <div className="home-card__tag">AI-powered</div>
          </Link>
          <Link to="/campaigns" className="home-card">
            <div className="home-card__top">
              <span className="home-card__index">03</span>
              <span className="home-card__arrow">↗</span>
            </div>
            <h2>Campaigns</h2>
            <p>Draft copy with AI, pick a channel, send. Delivery and engagement stats update live as callbacks arrive.</p>
            <div className="home-card__tag">AI-powered</div>
          </Link>
        </div>
      </section>

      {/* ── Bottom masthead strip ── */}
      <footer className="home-footer">
        <span>Wear Theory CRM — Built for Xeno Take-Home</span>
        <span>Stack: React · TypeScript · Node · Supabase · Groq</span>
      </footer>

    </div>
  );
}