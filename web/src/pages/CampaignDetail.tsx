import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api';
import FunnelChart from '../components/FunnelChart';

export default function CampaignDetail() {
  const { id } = useParams<{ id: string }>();
  const [campaign, setCampaign] = useState<any>(null);
  const [stats, setStats]       = useState<any>(null);
  const [comms, setComms]       = useState<any[]>([]);
  const [statsKey, setStatsKey] = useState(0);

  useEffect(() => {
    if (!id) return;
    api.getCampaign(id).then(setCampaign);

    const load = () => {
      api.getCampaignStats(id).then((s) => {
        setStats(s);
        setStatsKey((k) => k + 1);
      });
      api.getCampaignCommunications(id).then(setComms);
    };
    load();
    const interval = setInterval(load, 3000);
    return () => clearInterval(interval);
  }, [id]);

  if (!campaign) return (
    <div className="loading-state anim-fade-in">
      <p>Loading campaign<span className="thinking-dots"><span /><span /><span /></span></p>
    </div>
  );

  return (
    <div>
      <Link to="/campaigns" className="back-link anim-fade-in">← Back to Campaigns</Link>

      <header className="page-header">
        <span className="page-header__bg-num">03</span>
        <p className="page-header__eyebrow">03 — Outreach</p>
        <h1>{campaign.name}</h1>
        <p>
          <span className="tag tag-channel">{campaign.channel}</span>
          {'  '}
          {campaign.status === 'sending' && <span className="live-dot live-dot--amber" />}
          <span style={{ color: 'var(--fg3)', fontSize: '0.82rem' }}>{campaign.status}</span>
        </p>
      </header>

      {/* Funnel chart — re-mounts on each stats update for re-animation */}
      {stats && <FunnelChart key={statsKey} stats={stats} />}

      {/* Quick totals strip */}
      {stats && (
        <div className="stat-grid" style={{ marginTop: '24px' }}>
          <div className="stat"><strong>{stats.total}</strong><span>Total</span></div>
          <div className="stat"><strong>{stats.sent}</strong><span>Sent</span></div>
          <div className="stat"><strong>{stats.delivered}</strong><span>Delivered</span></div>
          <div className="stat"><strong>{stats.opened}</strong><span>Opened</span></div>
          <div className="stat"><strong>{stats.clicked}</strong><span>Clicked</span></div>
          <div className="stat" style={{ color: stats.failed > 0 ? 'var(--red)' : 'inherit' }}>
            <strong>{stats.failed}</strong><span>Failed</span>
          </div>
        </div>
      )}

      <section className="card" style={{ marginTop: '28px' }}>
        <p className="section-label">Recipients</p>
        <table>
          <thead>
            <tr>
              <th>Customer</th>
              <th>Status</th>
              <th>Message</th>
            </tr>
          </thead>
          <tbody>
            {comms.map((c) => (
              <tr key={c.id}>
                <td style={{ fontWeight: 700 }}>{c.customers?.name}</td>
                <td><span className={`tag tag-${c.status}`}>{c.status}</span></td>
                <td style={{ color: 'var(--fg2)', fontSize: '0.82rem' }}>{c.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}