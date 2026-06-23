import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

function SignalBars({ daysSince }: { daysSince: number | null }) {
  const strength = daysSince === null ? 0
    : daysSince < 30  ? 4
    : daysSince < 60  ? 3
    : daysSince < 90  ? 2
    : daysSince < 180 ? 1
    : 0;

  return (
    <div className="signal-bars">
      {[1, 2, 3, 4].map((level) => (
        <div
          key={level}
          className="signal-bar"
          style={{
            height: `${level * 5 + 4}px`,
            background: level <= strength ? 'var(--amber)' : 'var(--border-col)',
            opacity: level <= strength ? 1 : 0.35,
          }}
        />
      ))}
    </div>
  );
}

function TypewriterText({ text }: { text: string }) {
  const [displayed, setDisplayed] = useState('');

  useEffect(() => {
    setDisplayed('');
    let i = 0;
    const interval = setInterval(() => {
      setDisplayed(text.slice(0, i + 1));
      i++;
      if (i >= text.length) clearInterval(interval);
    }, 18);
    return () => clearInterval(interval);
  }, [text]);

  return <span>{displayed}<span className="typewriter-cursor">|</span></span>;
}

export default function SilenceReport() {
  const [customers, setCustomers]           = useState<any[]>([]);
  const [loading, setLoading]               = useState(true);
  const [error, setError]                   = useState<string | null>(null);
  const [insights, setInsights]             = useState<Record<string, any>>({});
  const [loadingInsight, setLoadingInsight] = useState<string | null>(null);
  const [expanded, setExpanded]             = useState<string | null>(null);

  useEffect(() => {
    api.getSilentCustomers()
      .then((data) => setCustomers(data.sort((a, b) =>
        (b.days_since_last_order ?? 999) - (a.days_since_last_order ?? 999)
      )))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const fetchInsight = async (customerId: string) => {
    if (expanded === customerId) { setExpanded(null); return; }
    setExpanded(customerId);
    if (insights[customerId]) return;
    setLoadingInsight(customerId);
    try {
      const insight = await api.getSilenceInsight(customerId);
      setInsights((prev) => ({ ...prev, [customerId]: insight }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoadingInsight(null);
    }
  };

  const totalSilent  = customers.length;
  const totalDormant = customers.filter((c) => (c.days_since_last_order ?? 0) > 90).length;
  const avgDays      = customers.length
    ? Math.round(customers.reduce((s, c) => s + (c.days_since_last_order ?? 0), 0) / customers.length)
    : 0;

  return (
    <div>
      <Link to="/" className="back-link anim-fade-in">← Back to Home</Link>

      <header className="page-header">
        <span className="page-header__bg-num">◌</span>
        <p className="page-header__eyebrow">06 — Intelligence</p>
        <h1>The Silence Report</h1>
        <p>Shoppers who have never engaged with any campaign. Sorted by how long they've been quiet.</p>
      </header>

      {loading ? (
        <div className="loading-state anim-fade-in">
          <p>Scanning for lost signals<span className="thinking-dots"><span /><span /><span /></span></p>
        </div>
      ) : error ? (
        <p className="error">{error}</p>
      ) : (
        <>
          {/* Stats */}
          <div className="stat-grid" style={{ marginBottom: '32px' }}>
            <div className="stat">
              <strong>{totalSilent}</strong>
              <span>Silent shoppers</span>
            </div>
            <div className="stat">
              <strong>{totalDormant}</strong>
              <span>Dormant 90+ days</span>
            </div>
            <div className="stat">
              <strong>{avgDays}d</strong>
              <span>Avg silence</span>
            </div>
          </div>

          {/* Signal strength legend */}
          <div className="signal-legend">
            <span className="signal-legend__label">Signal strength</span>
            <div className="signal-legend__items">
              {[
                { bars: 4, label: '< 30 days' },
                { bars: 3, label: '30–60 days' },
                { bars: 2, label: '60–90 days' },
                { bars: 1, label: '90–180 days' },
                { bars: 0, label: '180+ days' },
              ].map((item) => (
                <div key={item.bars} className="signal-legend__item">
                  <div className="signal-bars" style={{ gap: '2px' }}>
                    {[1, 2, 3, 4].map((l) => (
                      <div key={l} className="signal-bar"
                        style={{
                          height: `${l * 4 + 3}px`,
                          width: '4px',
                          background: l <= item.bars ? 'var(--amber)' : 'var(--border-col)',
                          opacity: l <= item.bars ? 1 : 0.3,
                        }}
                      />
                    ))}
                  </div>
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {customers.length === 0 ? (
            <div className="empty-state">All customers have engaged with at least one campaign.</div>
          ) : (
            <div className="silence-list">
              {customers.map((c, idx) => {
                const isOpen    = expanded === c.customer_id;
                const insight   = insights[c.customer_id];
                const isLoading = loadingInsight === c.customer_id;

                return (
                  <div
                    key={c.customer_id}
                    className={`silence-card${isOpen ? ' silence-card--open' : ''}`}
                    style={{ animationDelay: `${idx * 0.04}s` }}
                  >
                    <div
                      className="silence-card__header"
                      onClick={() => fetchInsight(c.customer_id)}
                    >
                      <div className="silence-card__left">
                        <SignalBars daysSince={c.days_since_last_order} />
                        <div>
                          <p className="silence-card__name">{c.name}</p>
                          <p className="silence-card__meta">
                            {c.city}
                            {' · '}₹{Number(c.total_spend).toLocaleString('en-IN')}
                            {' · '}{c.total_orders} order{c.total_orders !== 1 ? 's' : ''}
                            {c.days_since_last_order != null && (
                              <span style={{ color: (c.days_since_last_order > 90) ? 'var(--red)' : 'var(--fg3)' }}>
                                {' · '}{c.days_since_last_order}d silent
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="silence-card__right">
                        {!isOpen && (
                          <span className="silence-card__no-signal">NO SIGNAL</span>
                        )}
                        <button
                          className={isOpen ? 'btn-ghost' : 'btn-ai'}
                          style={{ padding: '6px 14px', fontSize: '0.65rem' }}
                          onClick={(e) => { e.stopPropagation(); fetchInsight(c.customer_id); }}
                          disabled={isLoading}
                        >
                          {isLoading
                            ? <span className="thinking-dots"><span /><span /><span /></span>
                            : isOpen ? 'Close ↑' : 'Analyse →'}
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="silence-card__insight anim-fade-up">
                        {isLoading || !insight ? (
                          <div className="silence-scanning">
                            <span className="silence-scanning__line" />
                            <p className="hint">
                              Analysing signal pattern
                              <span className="thinking-dots"><span /><span /><span /></span>
                            </p>
                          </div>
                        ) : (
                          <div className="silence-insight">
                            <div className="silence-insight__block">
                              <span className="silence-insight__label">Why they went quiet</span>
                              <p className="silence-insight__text">
                                <TypewriterText text={insight.theory} />
                              </p>
                            </div>
                            <div className="silence-insight__block">
                              <span className="silence-insight__label">What might break through</span>
                              <p className="silence-insight__text">
                                <TypewriterText text={insight.break_through} />
                              </p>
                            </div>
                            <div className="silence-insight__draft-wrap">
                              <span className="silence-insight__label">Draft message</span>
                              <p className="silence-insight__draft">
                                <TypewriterText text={insight.draft_message} />
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}