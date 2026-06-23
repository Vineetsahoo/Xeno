import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

const ARCHETYPE_COLORS: Record<string, string> = {
  'The Considered Buyer':  '#4a9eff',
  'The Occasion Dresser':  '#bf5fff',
  'The Loyalist':          '#2ecc71',
  'The Impulse Romantic':  '#ff6b9d',
  'The Minimalist':        '#a09a90',
  'The Gift Giver':        '#f5a623',
  'The Trend Chaser':      '#ff3000',
  'The Quiet Regular':     '#5a9e8f',
  'The Big Spender':       '#ffd700',
  'The Dormant Dreamer':   '#8888aa',
};

export default function ShopperAstrology() {
  const [archetypes, setArchetypes]     = useState<any[]>([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState<string | null>(null);
  const [filter, setFilter]             = useState<string>('All');

  useEffect(() => {
    api.getArchetypes()
      .then(setArchetypes)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const regenerate = async (customerId: string) => {
    setRegenerating(customerId);
    try {
      const updated = await api.regenerateArchetype(customerId);
      setArchetypes((prev) =>
        prev.map((a) => (a.customer_id === customerId ? { ...a, ...updated } : a))
      );
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRegenerating(null);
    }
  };

  const uniqueArchetypes = ['All', ...Array.from(new Set(archetypes.map((a) => a.archetype_name)))];
  const filtered = filter === 'All' ? archetypes : archetypes.filter((a) => a.archetype_name === filter);

  return (
    <div>
      <Link to="/" className="back-link anim-fade-in">← Back to Home</Link>

      <header className="page-header">
        <span className="page-header__bg-num">✦</span>
        <p className="page-header__eyebrow">05 — Intelligence</p>
        <h1>Shopper Astrology</h1>
        <p>Every customer assigned a fashion archetype based on their real purchase behaviour.</p>
      </header>

      {loading ? (
        <div className="loading-state anim-fade-in">
          <p>
            Reading your shoppers
            <span className="thinking-dots"><span /><span /><span /></span>
          </p>
          <p className="hint" style={{ marginTop: '8px' }}>
            Generating archetypes for new customers — this may take a moment on first load.
          </p>
        </div>
      ) : error ? (
        <p className="error">{error}</p>
      ) : (
        <>
          {/* Archetype filter strip */}
          <div className="astro-filter">
            {uniqueArchetypes.map((name) => (
              <button
                key={name}
                className={filter === name ? '' : 'btn-ghost'}
                onClick={() => setFilter(name)}
                style={
                  filter === name && name !== 'All'
                    ? { background: ARCHETYPE_COLORS[name] ?? 'var(--amber)', borderColor: ARCHETYPE_COLORS[name] ?? 'var(--amber)', color: '#000' }
                    : {}
                }
              >
                {name === 'All' ? `All (${archetypes.length})` : name}
              </button>
            ))}
          </div>

          {/* Customer grid */}
          <div className="astro-grid">
            {filtered.map((a) => {
              const color = ARCHETYPE_COLORS[a.archetype_name] ?? 'var(--amber)';
              return (
                <div key={a.customer_id} className="astro-card">
                  <div className="astro-card__symbol" style={{ color }}>
                    {a.symbol}
                  </div>
                  <div className="astro-card__body">
                    <p className="astro-card__archetype" style={{ color }}>{a.archetype_name}</p>
                    <p className="astro-card__name">{a.customers?.name ?? '—'}</p>
                    <p className="astro-card__desc">{a.description}</p>
                    <div className="astro-card__tip">
                      <span className="astro-card__tip-label">Messaging</span>
                      <span>{a.messaging_tip}</span>
                    </div>
                  </div>
                  <button
                    className="astro-card__regen btn-ghost"
                    onClick={() => regenerate(a.customer_id)}
                    disabled={regenerating === a.customer_id}
                    title="Regenerate archetype"
                  >
                    {regenerating === a.customer_id ? '...' : '↻'}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}