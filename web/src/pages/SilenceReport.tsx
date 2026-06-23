import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

export default function SilenceReport() {
  const [customers, setCustomers]         = useState<any[]>([]);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState<string | null>(null);
  const [insights, setInsights]           = useState<Record<string, any>>({});
  const [loadingInsight, setLoadingInsight] = useState<string | null>(null);
  const [expanded, setExpanded]           = useState<string | null>(null);

  useEffect(() => {
    api.getSilentCustomers()
      .then(setCustomers)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const fetchInsight = async (customerId: string) => {
    if (insights[customerId]) {
      setExpanded((e) => e === customerId ? null : customerId);
      return;
    }
    setLoadingInsight(customerId);
    setExpanded(customerId);
    try {
      const insight = await api.getSilenceInsight(customerId);
      setInsights((prev) => ({ ...prev, [customerId]: insight }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoadingInsight(null);
    }
  };

  return (
    <div>
      <Link to="/" className="back-link anim-fade-in">← Back to Home</Link>

      <header className="page-header">
        <span className="page-header__bg-num">◌</span>
        <p className="page-header__eyebrow">06 — Intelligence</p>
        <h1>The Silence Report</h1>
        <p>
          {loading ? 'Loading...' : `${customers.length} shoppers who have never engaged with any campaign.`}
          {' '}Click any customer to get an AI theory on why they went quiet.
        </p>
      </header>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <div className="loading-state anim-fade-in">
          <p>Finding silent customers<span className="thinking-dots"><span /><span /><span /></span></p>
        </div>
      ) : customers.length === 0 ? (
        <div className="empty-state">All your customers have engaged with at least one campaign.</div>
      ) : (
        <div className="silence-list">
          {customers.map((c) => {
            const isExpanded = expanded === c.customer_id;
            const insight    = insights[c.customer_id];
            const isLoading  = loadingInsight === c.customer_id;

            return (
              <div key={c.customer_id} className={`silence-card${isExpanded ? ' silence-card--open' : ''}`}>
                <div
                  className="silence-card__header"
                  onClick={() => fetchInsight(c.customer_id)}
                >
                  <div className="silence-card__left">
                    <div className="silence-card__dot" />
                    <div>
                      <p className="silence-card__name">{c.name}</p>
                      <p className="silence-card__meta">
                        {c.city} · ₹{Number(c.total_spend).toLocaleString('en-IN')} spent ·{' '}
                        {c.total_orders} order{c.total_orders !== 1 ? 's' : ''}
                        {c.days_since_last_order != null ? ` · ${c.days_since_last_order}d ago` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    className="silence-card__btn btn-ghost"
                    onClick={(e) => { e.stopPropagation(); fetchInsight(c.customer_id); }}
                    disabled={isLoading}
                  >
                    {isLoading
                      ? <span className="thinking-dots"><span /><span /><span /></span>
                      : isExpanded ? 'Close ↑' : 'Analyse ↓'}
                  </button>
                </div>

                {isExpanded && (
                  <div className="silence-card__insight anim-fade-up">
                    {isLoading || !insight ? (
                      <p className="hint">
                        Generating insight
                        <span className="thinking-dots"><span /><span /><span /></span>
                      </p>
                    ) : (
                      <>
                        <div className="silence-insight__row">
                          <span className="silence-insight__label">Why they went quiet</span>
                          <p className="silence-insight__text">{insight.theory}</p>
                        </div>
                        <div className="silence-insight__row">
                          <span className="silence-insight__label">What might break through</span>
                          <p className="silence-insight__text">{insight.break_through}</p>
                        </div>
                        <div className="silence-insight__message">
                          <span className="silence-insight__label">Draft message</span>
                          <p className="silence-insight__draft">{insight.draft_message}</p>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}