import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, DropPlan, DropWave } from '../api';

const VIBES = ['Minimal', 'Bold', 'Seasonal', 'Luxe', 'Street', 'Resort'];
const CHANNEL_LABEL: Record<string, string> = {
  whatsapp: 'WhatsApp', sms: 'SMS', email: 'Email', rcs: 'RCS',
};

export default function CollectionDrop() {
  const [collectionName, setCollectionName] = useState('');
  const [vibe, setVibe] = useState('Minimal');
  const [plan, setPlan] = useState<DropPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [launched, setLaunched] = useState(false);
  const [planKey, setPlanKey] = useState(0);

  const generate = async () => {
    if (!collectionName.trim()) return setError('Give the collection a name first.');
    setError(null); setBusy(true); setPlan(null); setLaunched(false);
    try {
      setPlan(await api.planDrop(collectionName, vibe));
      setPlanKey((k) => k + 1);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  };

  const launch = async () => {
    if (!plan) return;
    setLaunching(true); setError(null);
    try { await api.launchDrop(collectionName, plan.waves); setLaunched(true); }
    catch (e: any) { setError(e.message); }
    finally { setLaunching(false); }
  };

  return (
    <div>
      <Link to="/" className="back-link anim-fade-in">← Back to Home</Link>

      <header className="page-header">
        <span className="page-header__bg-num">04</span>
        <p className="page-header__eyebrow">04 — Collection Drop</p>
        <h1>Drop Planner</h1>
        <p>Name your collection, pick a vibe — AI plans a 3-wave outreach sequence with copy for each wave.</p>
      </header>

      <section className="card">
        <p className="section-label">Collection details</p>
        <div className="row">
          <label>Name</label>
          <input
            value={collectionName}
            onChange={(e) => setCollectionName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && generate()}
            placeholder="e.g. Winter Noir, Monsoon Edit, Summer Luxe..."
          />
        </div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <label style={{ paddingTop: '10px' }}>Vibe</label>
          <div className="vibe-grid">
            {VIBES.map((v) => (
              <button key={v} className={vibe === v ? '' : 'btn-ghost'} onClick={() => setVibe(v)} type="button">{v}</button>
            ))}
          </div>
        </div>
        <div style={{ marginTop: '24px', borderTop: 'var(--border)', paddingTop: '24px' }}>
          <button className="btn-ai" onClick={generate} disabled={busy}>
            {busy
              ? <>AI is planning<span className="thinking-dots"><span /><span /><span /></span></>
              : 'Plan this drop with AI →'}
          </button>
        </div>
      </section>

      {error && <p className="error anim-fade-in">{error}</p>}

      {plan && (
        <div key={planKey}>
          <section className="card drop-summary">
            <p className="section-label">Collection brief</p>
            <p className="drop-summary__text">"{plan.collectionSummary}"</p>
          </section>

          <div className="wave-timeline">
            {plan.waves.map((wave: DropWave, i: number) => (
              <div key={wave.wave} className="wave-timeline__step">
                <div className="wave-timeline__dot" />
                {i < plan.waves.length - 1 && <div className="wave-timeline__line" />}
                <span className="wave-timeline__label">Wave {wave.wave}: {wave.label}</span>
              </div>
            ))}
          </div>

          <section>
            <p className="section-label">3-wave outreach plan</p>
            <div className="drop-waves">
              {plan.waves.map((wave: DropWave) => (
                <div key={wave.wave} className="drop-wave">
                  <div className="drop-wave__header">
                    <div className="drop-wave__meta">
                      <span className="drop-wave__number">Wave {wave.wave}</span>
                      <span className="drop-wave__label">{wave.label}</span>
                    </div>
                    <div className="drop-wave__stats">
                      <span className="tag tag-channel">{CHANNEL_LABEL[wave.channel] ?? wave.channel}</span>
                      <span className="drop-wave__count">
                        <span className="live-dot live-dot--amber" />
                        {wave.audienceCount} shoppers
                      </span>
                    </div>
                  </div>
                  <div className="drop-wave__body">
                    <div className="drop-wave__col">
                      <p className="drop-wave__field-label">Audience</p>
                      <p className="drop-wave__field-value">{wave.segment}</p>
                    </div>
                    <div className="drop-wave__col">
                      <p className="drop-wave__field-label">Rationale</p>
                      <p className="drop-wave__field-value">{wave.rationale}</p>
                    </div>
                  </div>
                  <div className="drop-wave__message">
                    <p className="drop-wave__field-label">Draft message</p>
                    <p className="drop-wave__message-text">{wave.message}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {!launched ? (
            <div className="drop-launch">
              <p className="hint" style={{ flex: 1 }}>Launching creates 3 segments and 3 campaigns. Review each from the Campaigns page before sending.</p>
              <button className="btn-ai" onClick={launch} disabled={launching}>
                {launching
                  ? <>Creating<span className="thinking-dots"><span /><span /><span /></span></>
                  : 'Launch all 3 waves →'}
              </button>
            </div>
          ) : (
            <div className="drop-launched anim-fade-up">
              <p className="drop-launched__text">
                <span className="live-dot" />
                All 3 campaigns created for <strong>{collectionName}</strong>
              </p>
              <Link to="/campaigns"><button>View campaigns →</button></Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}