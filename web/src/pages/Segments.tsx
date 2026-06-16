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

export default function Segments() {
  const [segments, setSegments] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [match, setMatch] = useState<'all' | 'any'>('all');
  const [conditions, setConditions] = useState<SegmentCondition[]>([{ field: 'total_spend', op: 'gt', value: 5000 }]);
  const [preview, setPreview] = useState<{ count: number; customers: any[] } | null>(null);
  const [nlPrompt, setNlPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getSegments().then(setSegments);
  }, []);

  const updateCondition = (i: number, patch: Partial<SegmentCondition>) => {
    setConditions((cs) => cs.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));
  };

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
    setError(null);
    setBusy(true);
    try {
      setPreview(await api.previewSegment(builtRules()));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const runNlPreview = async () => {
    if (!nlPrompt.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const result = await api.nlToSegment(nlPrompt);
      setMatch(result.rules.match);
      setConditions(result.rules.conditions);
      setPreview({ count: result.count, customers: result.customers });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const saveSegment = async () => {
    if (!name.trim()) return setError('Give the segment a name first.');
    setBusy(true);
    setError(null);
    try {
      const saved = await api.createSegment({ name, rules: builtRules() });
      setSegments((s) => [saved, ...s]);
      setName('');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 900, fontSize: '0.75rem', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: '32px', borderBottom: '2px solid var(--fg)', paddingBottom: '4px' }}>
        ← Back to Home
      </Link>
      <header className="page-header">
        <p className="page-header__eyebrow">02 — Audience</p>
        <h1>Segments</h1>
        <p>Describe the shoppers you want to reach in plain English, or build a filter by hand.</p>
      </header>

      <section className="card">
        <p className="section-label">Ask the assistant</p>
        <p className="hint">e.g. "customers in Mumbai who spent over 5000 but haven't ordered in 30 days"</p>
        <div className="row">
          <input
            value={nlPrompt}
            onChange={(e) => setNlPrompt(e.target.value)}
            placeholder="Describe your audience..."
          />
          <button className="btn-ai" onClick={runNlPreview} disabled={busy}>
            Ask AI
          </button>
        </div>
      </section>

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
              {FIELDS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
            <select value={c.op} onChange={(e) => updateCondition(i, { op: e.target.value })}>
              {OPS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <input value={c.value} onChange={(e) => updateCondition(i, { value: e.target.value })} />
            <button className="btn-ghost" onClick={() => removeCondition(i)}>
              Remove
            </button>
          </div>
        ))}

        <div className="row">
          <button className="btn-ghost" onClick={addCondition}>
            + Add condition
          </button>
          <button onClick={runPreview} disabled={busy}>
            Preview
          </button>
        </div>
      </section>

      {error && <p className="error">{error}</p>}

      {preview && (
        <section className="card">
          <p className="section-label">{preview.count} matching customers</p>
          {preview.customers.length === 0 ? (
            <div className="empty-state">No customers match these conditions yet.</div>
          ) : (
            <table>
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

      <section className="card">
        <p className="section-label">Save this segment</p>
        <div className="row">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Segment name" />
          <button onClick={saveSegment} disabled={busy}>
            Save segment
          </button>
        </div>
      </section>

      <section className="card">
        <p className="section-label">Saved segments</p>
        {segments.length === 0 ? (
          <div className="empty-state">No segments saved yet.</div>
        ) : (
          <table>
            <tbody>
              {segments.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}