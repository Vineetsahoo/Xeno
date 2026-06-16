import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState<any[]>([]);

  useEffect(() => {
    api.getCampaigns().then(setCampaigns);
  }, []);

  return (
    <div>
      <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 900, fontSize: '0.75rem', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: '32px', borderBottom: '2px solid var(--fg)', paddingBottom: '4px' }}>
        ← Back to Home
      </Link>
      <header className="page-header">
        <p className="page-header__eyebrow">03 — Outreach</p>
        <div className="row" style={{ justifyContent: 'space-between', margin: 0 }}>
          <h1>Campaigns</h1>
          <Link to="/campaigns/new">
            <button className="btn-ai">+ New campaign</button>
          </Link>
        </div>
        <p>Send a segment a message, then watch delivery and engagement roll in live.</p>
      </header>

      {campaigns.length === 0 ? (
        <div className="empty-state">No campaigns yet — create one to get started.</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Segment</th>
              <th>Channel</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link to={`/campaigns/${c.id}`}>{c.name}</Link>
                </td>
                <td>{c.segments?.name}</td>
                <td>
                  <span className="tag tag-channel">{c.channel}</span>
                </td>
                <td>{c.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}