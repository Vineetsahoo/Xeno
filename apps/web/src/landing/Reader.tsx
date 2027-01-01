import { readAudience, SEGMENT_FIELDS, SEGMENT_OPS, type SegmentCondition } from '@wear-theory/shared';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { initials } from '../lib/format.ts';
import rows from './sample-shoppers.json';

gsap.registerPlugin(Flip);

const people = (rows as [string, string, number, number, number | null][]).map(([name, city, spend, orders, days], id) => ({
  id, name,
  facts: {
    city, total_spend: spend, total_orders: orders, avg_order_value: orders ? spend / orders : 0, days_since_last_order: days,
    lifecycle: days === null ? 'prospect' : days <= 45 ? 'active' : days <= 90 ? 'cooling' : 'dormant',
  },
}));
const test = (p: (typeof people)[number], { field, op, value }: SegmentCondition) => {
  const v = p.facts[field];
  if (v === null) return op === 'neq';
  const a = typeof v === 'string' ? v.toLowerCase() : v, b = typeof value === 'string' ? value.toLowerCase() : value;
  switch (op) {
    case 'gt': return a > b; case 'gte': return a >= b; case 'lt': return a < b; case 'lte': return a <= b;
    case 'eq': return a === b; case 'neq': return a !== b; case 'contains': return String(a).includes(String(b));
  }
};
const ASKS = ['Loyalists inactive 45 days', 'Spent over 15k', 'Mumbai or Pune', 'First-time buyers gone quiet'];

/** The real audience reader, running on the real sample brand, in the browser. */
export function Reader() {
  const [text, setText] = useState(ASKS[0]!);
  const grid = useRef<HTMLUListElement>(null);
  const before = useRef<Flip.FlipState>(null);
  const rules = useMemo(() => readAudience(text), [text]);
  const inside = useMemo(() => {
    const ok = rules.conditions.length ? people.filter((p) => rules.conditions[rules.match === 'all' ? 'every' : 'some']((c) => test(p, c))) : [];
    return new Set(ok.map((p) => p.id));
  }, [rules]);
  const order = useMemo(() => [...people].sort((a, b) => Number(inside.has(b.id)) - Number(inside.has(a.id)) || a.id - b.id), [inside]);

  const ask = (next: string) => {
    if (grid.current) before.current = Flip.getState(grid.current.children);
    setText(next);
  };
  useLayoutEffect(() => {
    if (!before.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const flip = Flip.from(before.current, { duration: 0.6, ease: 'power3.inOut', stagger: { amount: 0.15 } });
    before.current = null;
    return () => void flip.progress(1);
  }, [order]);

  return (
    <div className="reader">
      <div className="reader__ask">
        <label htmlFor="ask" className="sr">Describe an audience</label>
        <input id="ask" value={text} maxLength={120} onChange={(e) => ask(e.target.value)} autoComplete="off" spellCheck={false} placeholder="Describe your shoppers" />
        <ul className="reader__try" aria-label="Examples">
          {ASKS.map((a) => <li key={a}><button type="button" aria-pressed={a === text} onClick={() => ask(a)}>{a}</button></li>)}
        </ul>
        <div className="reader__rules" aria-live="polite">
          {rules.conditions.length ? (
            <ul>{rules.conditions.map((c, i) => (
              <li key={i}>{i > 0 && <i>{rules.match === 'all' ? 'and' : 'or'}</i>}{SEGMENT_FIELDS[c.field].label} {SEGMENT_OPS[c.op]} <b>{SEGMENT_FIELDS[c.field].unit}{typeof c.value === 'number' ? c.value.toLocaleString('en-IN') : c.value}</b></li>
            ))}</ul>
          ) : <p>Try a city, an amount, a number of orders or a stretch of time.</p>}
        </div>
      </div>
      <div className="reader__answer">
        <p className="reader__count num"><strong>{inside.size}</strong> of 60 shoppers in the sample brand</p>
        <ul ref={grid} className="reader__people">
          {order.map((p) => <li key={p.id} data-in={inside.has(p.id) || undefined} title={`${p.name}, ${p.facts.city}`}><span aria-hidden="true">{initials(p.name)}</span><span className="sr">{inside.has(p.id) ? p.name : ''}</span></li>)}
        </ul>
      </div>
    </div>
  );
}
