import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api';

export default function CampaignDetail() {
  const { id } = useParams<{ id: string }>();
  const [campaign, setCampaign] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [comms, setComms] = useState<any[]>([]);

  useEffect(() => {
    if (!id) return;

    api.getCampaign(id).then(setCampaign);

    const load = () => {
      api.getCampaignStats(id).then(setStats);
      api.getCampaignCommunications(id).then(setComms);
    };
    load();

    // Poll for updates as the channel service's async callbacks come in.
    const interval = setInterval(load, 3000);
    return () => clearInterval(interval);
  }, [id]);

  if (!campaign) return <p>Loading...</p>;

  return (
    <div>
      <header className="page-header">
        <p className="page-header__eyebrow">03 — Outreach</p>
        <h1>{campaign.name}</h1>
        <p>
          <span className="tag tag-channel">{campaign.channel}</span>
          {'  '}· Status: {campaign.status}
        </p>
      </header>

      {stats && (
        <div className="stat-grid">
          <div className="stat">
            <strong>{stats.total}</strong>
            <span>Total</span>
          </div>
          <div className="stat">
            <strong>{stats.sent}</strong>
            <span>Sent</span>
          </div>
          <div className="stat">
            <strong>{stats.delivered}</strong>
            <span>Delivered</span>
          </div>
          <div className="stat">
            <strong>{stats.opened}</strong>
            <span>Opened</span>
          </div>
          <div className="stat">
            <strong>{stats.clicked}</strong>
            <span>Clicked</span>
          </div>
          <div className="stat">
            <strong>{stats.failed}</strong>
            <span>Failed</span>
          </div>
        </div>
      )}

      <section className="card">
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
                <td>{c.customers?.name}</td>
                <td>
                  <span className={`tag tag-${c.status}`}>{c.status}</span>
                </td>
                <td>{c.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
