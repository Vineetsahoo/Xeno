import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

export default function NewCampaign() {
  const [segments, setSegments] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [segmentId, setSegmentId] = useState('');
  const [channel, setChannel] = useState('whatsapp');
  const [goal, setGoal] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.getSegments().then(setSegments);
  }, []);

  const generate = async () => {
    if (!goal.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const { message } = await api.generateCopy(goal, channel);
      setMessage(message);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const createAndSend = async () => {
    if (!name || !segmentId || !message) {
      return setError('Fill in a name, segment and message.');
    }
    setBusy(true);
    setError(null);
    try {
      const campaign = await api.createCampaign({ name, segmentId, channel, messageTemplate: message });
      await api.sendCampaign(campaign.id);
      navigate(`/campaigns/${campaign.id}`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <p className="page-header__eyebrow">03 — Outreach</p>
        <h1>New campaign</h1>
        <p>Pick a segment, choose a channel, then draft or write the message that goes out.</p>
      </header>

      <section className="card">
        <p className="section-label">Details</p>
        <div className="row">
          <label>Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Monsoon Sale Blast" />
        </div>
        <div className="row">
          <label>Segment</label>
          <select value={segmentId} onChange={(e) => setSegmentId(e.target.value)}>
            <option value="">Select a segment</option>
            {segments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="row">
          <label>Channel</label>
          <select value={channel} onChange={(e) => setChannel(e.target.value)}>
            <option value="whatsapp">WhatsApp</option>
            <option value="sms">SMS</option>
            <option value="email">Email</option>
            <option value="rcs">RCS</option>
          </select>
        </div>
      </section>

      <section className="card">
        <p className="section-label">Message</p>
        <p className="hint">
          Use <code>{'{{name}}'}</code> for the customer's first name.
        </p>
        <div className="row">
          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="What's this campaign about? e.g. 'monsoon sale, 20% off jackets'"
          />
          <button className="btn-ai" onClick={generate} disabled={busy}>
            Draft with AI
          </button>
        </div>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} placeholder="Message text..." />
      </section>

      {error && <p className="error">{error}</p>}

      <button onClick={createAndSend} disabled={busy}>
        Create &amp; send
      </button>
    </div>
  );
}
