import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

const STATUS_ACCENT: Record<string, string> = {
  draft: 'var(--fg3)',
  sending: 'var(--amber)',
  completed: 'var(--green)',
};

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [stats, setStats] = useState<Record<string, any>>({});

  useEffect(() => {
    api.getCampaigns().then(async (list) => {
      setCampaigns(list);
      const entries = await Promise.all(
        list.map(async (c: any) => {
          try { return [c.id, await api.getCampaignStats(c.id)]; }
          catch { return [c.id, null]; }
        })
      );
      setStats(Object.fromEntries(entries));
    });
  }, []);

  return (
    <div>
      <Link to="/" className="back-link anim-fade-in">← Back to Home</Link>

      <header className="page-header">
        <span className="page-header__bg-num">03</span>
        <div className="row" style={{ justifyContent: 'space-between', margin: 0, position: 'relative', zIndex: 1 }}>
          <h1>Campaigns</h1>
          <Link to="/campaigns/new"><button className="btn-ai">+ New campaign</button></Link>
        </div>
        <p className="page-header__eyebrow" style={{ marginTop: '10px', marginBottom: 0 }}>03 — Outreach</p>
        <p>Send a segment a message, then watch delivery and engagement roll in live.</p>
      </header>

      {campaigns.length === 0 ? (
        <div className="empty-state anim-fade-in">No campaigns yet — create one to get started.</div>
      ) : (
        <div className="campaign-cards">
          {campaigns.map((c) => {
            const s = stats[c.id];
            const accent = STATUS_ACCENT[c.status] ?? 'var(--fg3)';
            const isLive = c.status === 'sending';
            return (
              <Link to={`/campaigns/${c.id}`} key={c.id} className="campaign-card">
                <div className="campaign-card__accent" style={{ background: accent }} />
                <div className="campaign-card__body">
                  <div className="campaign-card__top">
                    <p className="campaign-card__name">{c.name}</p>
                    <span className="tag tag-channel">{c.channel}</span>
                  </div>
                  <p className="campaign-card__segment">{c.segments?.name ?? '—'}</p>

                  <div className="campaign-card__stats">
                    {s ? (
                      <>
                        <div className="campaign-mini-stat"><strong>{s.total ?? 0}</strong><span>Sent</span></div>
                        <div className="campaign-mini-stat"><strong>{s.delivered ?? 0}</strong><span>Delivered</span></div>
                        <div className="campaign-mini-stat"><strong>{s.opened ?? 0}</strong><span>Opened</span></div>
                        <div className="campaign-mini-stat"><strong>{s.clicked ?? 0}</strong><span>Clicked</span></div>
                      </>
                    ) : (
                      <div style={{ display: 'flex', gap: '12px' }}>
                        {[80, 60, 100, 48].map((w, i) => (
                          <div key={i} className="shimmer" style={{ width: w, height: 32 }} />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="campaign-card__footer">
                    <span className="campaign-card__status" style={{ color: accent }}>
                      {isLive && <span className="live-dot live-dot--amber" />}
                      {c.status}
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