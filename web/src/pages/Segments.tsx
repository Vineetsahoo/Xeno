import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, SegmentCondition } from '../api';

const FIELDS = [
  { value: 'total_spend', label: 'Total spend (₹)' },
  { value: 'total_orders', label: 'Total orders' },
  { value: 'days_since_last_order', label: 'Days since last order' },
  { value: 'city', label: 'City' },
];

const OPS = [
  { value: 'gt', label: '>' },
  { value: 'gte', label: '>=' },
  { value: 'lt', label: '<' },
  { value: 'lte', label: '<=' },
  { value: 'eq', label: '=' },
  { value: 'neq', label: '!=' },
  { value: 'contains', label: 'contains' },
];

const PROMPT_SUGGESTIONS = [
  'High spenders who haven\'t ordered in 30 days',
  'Customers in Mumbai with 3+ orders',
  'Shoppers who spent under 2000 ever',
  'Lapsed loyalists — 5+ orders, inactive 45 days',
];

export default function Segments() {
  const [segments, setSegments] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [match, setMatch] = useState<'all' | 'any'>('all');
  const [conditions, setConditions] = useState<SegmentCondition[]>([{ field: 'total_spend', op: 'gt', value: 5000 }]);
  const [preview, setPreview] = useState<{ count: number; customers: any[] } | null>(null);
  const [nlPrompt, setNlPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { api.getSegments().then(setSegments); }, []);

  const updateCondition = (i: number, patch: Partial<SegmentCondition>) =>
    setConditions((cs) => cs.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));

  const addCondition = () => setConditions((cs) => [...cs, { field: 'total_spend', op: 'gt', value: 0 }]);
  const removeCondition = (i: number) => setConditions((cs) => cs.filter((_, idx) => idx !== i));

  const builtRules = () => ({
    match,
    conditions: conditions.map((c) => ({
      ...c,
      value: c.field === 'city' ? c.value : Number(c.value),
    })),
  });

  const runPreview = async () => {
    setError(null); setBusy(true);
    try { setPreview(await api.previewSegment(builtRules())); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  };

  const runNlPreview = async () => {
    if (!nlPrompt.trim()) return;
    setError(null); setBusy(true);
    try {
      const result = await api.nlToSegment(nlPrompt);
      setMatch(result.rules.match);
      setConditions(result.rules.conditions);
      setPreview({ count: result.count, customers: result.customers });
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  };

  const saveSegment = async () => {
    if (!name.trim()) return setError('Give the segment a name first.');
    setBusy(true); setError(null);
    try {
      const saved = await api.createSegment({ name, rules: builtRules() });
      setSegments((s) => [saved, ...s]);
      setName('');
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <Link to="/" className="back-link">← Back to Home</Link>

      <header className="page-header">
        <span className="page-header__bg-num">02</span>
        <p className="page-header__eyebrow">02 — Audience</p>
        <h1>Segments</h1>
        <p>Describe the shoppers you want to reach in plain English, or build a filter by hand.</p>
      </header>

      {/* AI input */}
      <section className="card">
        <p className="section-label">Ask the assistant</p>
        <div className="row">
          <input
            value={nlPrompt}
            onChange={(e) => setNlPrompt(e.target.value)}
            placeholder="Describe your audience in plain English..."
          />
          <button className="btn-ai" onClick={runNlPreview} disabled={busy}>
            {busy ? 'Thinking...' : 'Ask AI'}
          </button>
        </div>
        <div className="prompt-suggestions">
          {PROMPT_SUGGESTIONS.map((s) => (
            <button
              key={s}
              className="prompt-chip"
              onClick={() => setNlPrompt(s)}
              type="button"
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      {/* Manual filter */}
      <section className="card">
        <p className="section-label">Filter manually</p>
        <div className="row">
          <label>Match</label>
          <select value={match} onChange={(e) => setMatch(e.target.value as 'all' | 'any')}>
            <option value="all">ALL of these (AND)</option>
            <option value="any">ANY of these (OR)</option>
          </select>
        </div>

        {conditions.map((c, i) => (
          <div className="row" key={i}>
            <select value={c.field} onChange={(e) => updateCondition(i, { field: e.target.value })}>
              {FIELDS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
            <select value={c.op} onChange={(e) => updateCondition(i, { op: e.target.value })}>
              {OPS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <input value={c.value} onChange={(e) => updateCondition(i, { value: e.target.value })} />
            <button className="btn-ghost" onClick={() => removeCondition(i)}>✕</button>
          </div>
        ))}

        <div className="row" style={{ marginTop: '8px' }}>
          <button className="btn-ghost" onClick={addCondition}>+ Add condition</button>
          <button onClick={runPreview} disabled={busy}>Preview audience</button>
        </div>
      </section>

      {error && <p className="error">{error}</p>}

      {/* Preview result */}
      {preview && (
        <section className="card">
          <div className="preview-header">
            <p className="section-label" style={{ marginBottom: 0 }}>
              {preview.count} matching customers
            </p>
            {preview.count > 0 && (
              <span className="preview-reach">
                Reach: {preview.count} shopper{preview.count !== 1 ? 's' : ''}
              </span>
            )}
          </div>
          {preview.customers.length === 0 ? (
            <div className="empty-state" style={{ marginTop: '16px' }}>No customers match these conditions yet.</div>
          ) : (
            <table style={{ marginTop: '16px' }}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Spend</th>
                  <th>Orders</th>
                </tr>
              </thead>
              <tbody>
                {preview.customers.slice(0, 10).map((c) => (
                  <tr key={c.customer_id}>
                    <td>{c.name}</td>
                    <td>₹{Number(c.total_spend).toLocaleString('en-IN')}</td>
                    <td>{c.total_orders}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* Save */}
      <section className="card">
        <p className="section-label">Save this segment</p>
        <div className="row">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Segment name e.g. High Spenders Mumbai" />
          <button onClick={saveSegment} disabled={busy}>Save segment</button>
        </div>
      </section>

      {/* Saved segments as cards */}
      <section>
        <p className="section-label">Saved segments</p>
        {segments.length === 0 ? (
          <div className="empty-state">No segments saved yet.</div>
        ) : (
          <div className="segment-cards">
            {segments.map((s) => (
              <div key={s.id} className="segment-card">
                <div className="segment-card__left">
                  <p className="segment-card__name">{s.name}</p>
                  <p className="segment-card__meta">
                    {s.rules?.conditions?.length ?? 0} condition{s.rules?.conditions?.length !== 1 ? 's' : ''}
                    {' · '}
                    {s.rules?.match === 'all' ? 'Match ALL' : 'Match ANY'}
                  </p>
                </div>
                <Link to={`/campaigns/new`} className="segment-card__action">
                  Use in campaign ↗
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}