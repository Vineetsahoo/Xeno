import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

const STATUS_COLOR: Record<string, string> = {
  draft: '#ccc',
  sending: 'var(--accent)',
  completed: 'var(--fg)',
};

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [stats, setStats] = useState<Record<string, any>>({});

  useEffect(() => {
    api.getCampaigns().then(async (list) => {
      setCampaigns(list);
      const entries = await Promise.all(
        list.map(async (c: any) => {
          try {
            const s = await api.getCampaignStats(c.id);
            return [c.id, s];
          } catch {
            return [c.id, null];
          }
        })
      );
      setStats(Object.fromEntries(entries));
    });
  }, []);

  return (
    <div>
      <Link to="/" className="back-link">← Back to Home</Link>

      <header className="page-header">
        <span className="page-header__bg-num">03</span>
        <div className="row" style={{ justifyContent: 'space-between', margin: 0, position: 'relative', zIndex: 1 }}>
          <h1>Campaigns</h1>
          <Link to="/campaigns/new">
            <button className="btn-ai">+ New campaign</button>
          </Link>
        </div>
        <p className="page-header__eyebrow" style={{ marginBottom: 0, marginTop: '10px' }}>03 — Outreach</p>
        <p>Send a segment a message, then watch delivery and engagement roll in live.</p>
      </header>

      {campaigns.length === 0 ? (
        <div className="empty-state">No campaigns yet — create one to get started.</div>
      ) : (
        <div className="campaign-cards">
          {campaigns.map((c) => {
            const s = stats[c.id];
            const accentColor = STATUS_COLOR[c.status] ?? '#ccc';
            return (
              <Link to={`/campaigns/${c.id}`} key={c.id} className="campaign-card">
                <div className="campaign-card__accent" style={{ background: accentColor }} />
                <div className="campaign-card__body">
                  <div className="campaign-card__top">
                    <p className="campaign-card__name">{c.name}</p>
                    <span className="tag tag-channel">{c.channel}</span>
                  </div>
                  <p className="campaign-card__segment">{c.segments?.name ?? '—'}</p>

                  {s ? (
                    <div className="campaign-card__stats">
                      <div className="campaign-mini-stat">
                        <strong>{s.total ?? 0}</strong>
                        <span>Sent</span>
                      </div>
                      <div className="campaign-mini-stat">
                        <strong>{s.delivered ?? 0}</strong>
                        <span>Delivered</span>
                      </div>
                      <div className="campaign-mini-stat">
                        <strong>{s.opened ?? 0}</strong>
                        <span>Opened</span>
                      </div>
                      <div className="campaign-mini-stat">
                        <strong>{s.clicked ?? 0}</strong>
                        <span>Clicked</span>
                      </div>
                    </div>
                  ) : (
                    <div className="campaign-card__stats">
                      <p style={{ fontSize: '0.8rem', color: '#999', margin: 0 }}>Loading stats...</p>
                    </div>
                  )}

                  <div className="campaign-card__footer">
                    <span className="campaign-card__status" style={{ color: accentColor }}>
                      ● {c.status}
                    </span>
                    <span className="campaign-card__cta">View details ↗</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}