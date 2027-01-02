import { LIFECYCLES, LIFECYCLE_LABEL, OPS_FOR, SEGMENT_FIELDS, SEGMENT_OPS, segmentSchema, type SegmentCondition, type SegmentField, type SegmentRules, type Source } from '#shared';
import { Plus, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api, useApi, type Preview, type Segment } from '../../lib/api.ts';
import { inrShort, plural } from '../../lib/format.ts';
import { Dialog, Empty, Field, Loading, Problem, useAction, useToast } from '../../ui/index.tsx';
import { fade, Look } from '../../ui/Look.tsx';
import CountUp from '../../ui/react-bits/CountUp/CountUp.tsx';
import LatticeLoader from '../../ui/react-bits/LatticeLoader/LatticeLoader.tsx';
import { did } from '../guide.tsx';
import { OutreachTabs, Page, rulesText } from '../parts.tsx';

const START: SegmentRules = { match: 'all', conditions: [{ field: 'total_spend', op: 'gt', value: 5000 }] };
const ASKS = ['High spenders inactive 30+ days', 'Delhi clients, 3+ orders', 'Spent over ₹40,000 in Mumbai', 'Loyalists inactive 45 days'];
const FIELDS = Object.entries(SEGMENT_FIELDS) as [SegmentField, (typeof SEGMENT_FIELDS)[SegmentField]][];
const blank = (field: SegmentField): SegmentCondition =>
  SEGMENT_FIELDS[field].kind === 'number' ? { field, op: 'gt', value: 0 } : { field, op: 'eq', value: field === 'lifecycle' ? 'active' : '' };
const ready = (r: SegmentRules) => r.conditions.every((c) => c.value !== '' && !Number.isNaN(c.value));

function Rule({ c, onChange, onRemove, n }: { c: SegmentCondition; onChange: (c: SegmentCondition) => void; onRemove: () => void; n: number }) {
  const f = SEGMENT_FIELDS[c.field];
  return (
    <div className="rule" role="group" aria-label={`Condition ${n}`}>
      <select className="input" aria-label="Field" value={c.field} onChange={(e) => onChange(blank(e.target.value as SegmentField))}>{FIELDS.map(([k, v]) => <option key={k} value={k}>{v.label}{v.unit && ` (${v.unit})`}</option>)}</select>
      <select className="input" aria-label="Comparison" value={c.op} onChange={(e) => onChange({ ...c, op: e.target.value as SegmentCondition['op'] })}>{OPS_FOR[f.kind].map((o) => <option key={o} value={o}>{SEGMENT_OPS[o]}</option>)}</select>
      {f.kind === 'choice' ? (
        <select className="input" aria-label="Value" value={c.value} onChange={(e) => onChange({ ...c, value: e.target.value })}>{LIFECYCLES.map((l) => <option key={l} value={l}>{LIFECYCLE_LABEL[l]}</option>)}</select>
      ) : (
        <input className="input num" aria-label="Value" type={f.kind === 'number' ? 'number' : 'text'} inputMode={f.kind === 'number' ? 'decimal' : undefined} value={Number.isNaN(c.value) ? '' : c.value} placeholder={f.kind === 'text' ? 'Mumbai' : '0'}
          onChange={(e) => onChange({ ...c, value: f.kind === 'number' ? (e.target.value === '' ? NaN : Number(e.target.value)) : e.target.value })} />
      )}
      <button type="button" className="icon-btn" aria-label={`Remove condition ${n}`} onClick={onRemove}><X size={17} /></button>
    </div>
  );
}

export default function Audiences() {
  const say = useToast();
  const { busy, run } = useAction();
  const { data: saved, error, reload } = useApi<Segment[]>('/segments');
  const [ask, setAsk] = useState('');
  const [source, setSource] = useState<Source | null>(null);
  const [rules, setRules] = useState<SegmentRules>(START);
  const [editing, setEditing] = useState<Segment | null>(null);
  const [name, setName] = useState('');
  const [found, setFound] = useState<Preview | null>(null);
  const [problem, setProblem] = useState('');
  const [removing, setRemoving] = useState<Segment | null>(null);
  const builder = useRef<HTMLElement>(null);

  // The audience follows the rules as they change. A newer edit cancels an older request.
  useEffect(() => {
    if (!ready(rules)) return;
    const control = new AbortController();
    const t = setTimeout(() => {
      api<Preview>('/segments/preview', 'POST', { rules }, control.signal).then((p) => { setFound(p); setProblem(''); }, (e: Error) => { if (e.name !== 'AbortError') setProblem(e.message); });
    }, 250);
    return () => { clearTimeout(t); control.abort(); };
  }, [rules]);

  const read = (text: string) => {
    const prompt = text.trim();
    if (!prompt) return;
    setAsk(prompt);
    void run('read', async () => {
      const r = await api<Preview & { rules: SegmentRules; source: Source }>('/segments/read', 'POST', { prompt });
      if (!r.rules.conditions.length) return say("That didn't match any spend, order, date or city. Try rephrasing it.", 'bad');
      setRules(r.rules); setSource(r.source); setFound(r);
      if (!editing && !name) setName(prompt.slice(0, 80));
      did('audience');
    });
  };
  const change = (next: SegmentRules) => { setRules(next); setSource(null); };
  const reset = () => { setEditing(null); setName(''); setAsk(''); setSource(null); setRules(START); };
  const save = (e: FormEvent) => {
    e.preventDefault();
    const r = segmentSchema.safeParse({ name, description: rulesText(rules).slice(0, 300), rules });
    if (!r.success) return say(r.error.issues[0]!.message, 'bad');
    void run('save', async () => { await api(editing ? `/segments/${editing.id}` : '/segments', editing ? 'PUT' : 'POST', r.data); reset(); await reload(); }, editing ? 'Audience updated' : 'Audience saved');
  };
  const edit = (s: Segment) => { setEditing(s); setName(s.name); setRules(s.rules); setAsk(''); setSource(null); builder.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  return (
    <Page title="Audiences" tabs={<OutreachTabs />} text="Say who you want in a sentence, or set the conditions yourself.">
      <section className="finder" ref={builder}>
        <form className="finder__ask" onSubmit={(e) => { e.preventDefault(); read(ask); }}>
          <label htmlFor="ask" className="sr">Describe an audience</label>
          <input id="ask" value={ask} maxLength={400} onChange={(e) => setAsk(e.target.value)} placeholder="Regulars in Pune who went quiet last month" autoComplete="off" />
          <button className="btn btn--lime" disabled={busy === 'read' || !ask.trim()}>Find them</button>
        </form>
        <div className="finder__try">{busy === 'read' ? <LatticeLoader label="Reading that" pattern="sweep" color="var(--accent)" /> : source ? <p className="hint">{source === 'ai' ? 'Read by the language model.' : 'Read by the built-in rules.'} Check the conditions below before you save.</p> : ASKS.map((a) => <button key={a} className="link" onClick={() => read(a)}>{a}</button>)}</div>

        <div className="finder__grid">
          <form onSubmit={save} className="stack">
            <fieldset className="stack stack--tight">
              <legend className="finder__match">Match <select className="input" value={rules.match} aria-label="Match all or any" onChange={(e) => change({ ...rules, match: e.target.value as 'all' | 'any' })}><option value="all">every</option><option value="any">any</option></select> condition</legend>
              {rules.conditions.map((c, i) => <Rule key={i} n={i + 1} c={c} onChange={(n) => change({ ...rules, conditions: rules.conditions.map((x, j) => (j === i ? n : x)) })} onRemove={() => change({ ...rules, conditions: rules.conditions.filter((_, j) => j !== i) })} />)}
              {!rules.conditions.length && <p className="hint">No conditions, so this is everyone.</p>}
              {rules.conditions.length < 12 && <button type="button" className="btn btn--sm btn--bare finder__add" onClick={() => change({ ...rules, conditions: [...rules.conditions, blank('total_orders')] })}><Plus size={16} />Add a condition</button>}
            </fieldset>
            <div className="finder__save"><Field label="Audience name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Pune regulars" /><button className="btn btn--lime" disabled={busy === 'save' || !ready(rules)}>{editing ? 'Update audience' : 'Save audience'}</button>{editing && <button type="button" className="btn btn--bare" onClick={reset}>Cancel</button>}</div>
          </form>
          <div className="found" aria-live="polite">
            {problem ? <p className="error">{problem}</p> : found && <>
              <p className="found__n"><strong><CountUp to={found.n} duration={0.5} /></strong> {found.n === 1 ? 'client' : 'clients'}</p>
              <p className="hint">{inrShort(found.spend)} lifetime spend{found.n > found.reachable && `. ${plural(found.n - found.reachable, 'has', 'have')} opted out`}</p>
              <ul className="crowd">{found.shoppers.slice(0, 9).map((s) => <li key={s.customer_id}><Link to={`/app/clients/${s.customer_id}`} title={`${s.name}, ${inrShort(s.total_spend)}`}><Look sku={s.last_sku} quiet={fade(s.days_since_last_order)} /><span>{s.name}</span></Link></li>)}</ul>
              {found.n > 9 && <p className="hint">and {found.n - 9} more</p>}
            </>}
          </div>
        </div>
      </section>

      <section>
        <h2>Saved</h2>
        {error && !saved ? <Problem text={error} retry={reload} /> : !saved ? <Loading /> : saved.length ? (
          <ul className="saved">{saved.map((s) => (
            <li key={s.id}><p className="saved__n num">{s.size ?? '?'}</p><div><h3>{s.name}</h3><p className="hint">{rulesText(s.rules)}</p></div>
              <div className="row"><Link className="btn btn--sm" to={`/app/campaigns/new?segment=${s.id}`}>Write to them</Link><button className="btn btn--sm btn--bare" onClick={() => edit(s)}>Edit</button><button className="btn btn--sm btn--bare" onClick={() => setRemoving(s)}>Delete</button></div></li>
          ))}</ul>
        ) : <Empty title="No audiences saved"><p>Find an audience above, give it a name, and it will be here when you write a campaign.</p></Empty>}
      </section>
      <Dialog open={!!removing} onClose={() => setRemoving(null)} title={`Delete "${removing?.name}"?`}>
        <div className="stack"><p>Clients stay as they are, and past campaigns keep their results. Drafts that use it will need a new audience.</p>
          <div className="dialog__foot"><button className="btn btn--bare" onClick={() => setRemoving(null)}>Keep it</button><button className="btn btn--bad" onClick={() => void run('delete', async () => { await api(`/segments/${removing!.id}`, 'DELETE'); setRemoving(null); await reload(); }, 'Audience deleted')}>Delete audience</button></div></div>
      </Dialog>
    </Page>
  );
}
