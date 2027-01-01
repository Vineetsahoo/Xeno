import { RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, useApi, type Signed } from '../../lib/api.ts';
import { inrShort, plural } from '../../lib/format.ts';
import { Constellation } from '../../ui/Constellation.tsx';
import { Empty, Loading, Problem, useAction } from '../../ui/index.tsx';
import { Page } from '../parts.tsx';

export default function Astrology() {
  const { data, error, reload, set } = useApi<Signed[]>('/signs');
  const { busy, run } = useAction();
  const [picked, setPicked] = useState<string | null>(null);
  const started = useRef(false);

  // Anyone without a sign gets one on arrival.
  useEffect(() => {
    if (!data || started.current) return;
    started.current = true;
    void run('all', async () => { const r = await api<{ read: number }>('/signs', 'POST'); if (r.read) await reload(); });
  }, [data, run, reload]);

  const stars = useMemo(() => (data ?? []).map((s) => ({ id: s.customer_id, name: s.name, sign: s.archetype_name })), [data]);
  const signs = useMemo(() => {
    const groups = new Map<string, Signed[]>();
    for (const s of data ?? []) groups.set(s.archetype_name, [...(groups.get(s.archetype_name) ?? []), s]);
    return [...groups].sort((a, b) => b[1].length - a[1].length);
  }, [data]);
  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data || (!data.length && busy === 'all')) return <Loading label="Reading the charts" />;
  if (!data.length) return <Page title="Shopper astrology"><Empty title="No stars out yet"><p>Add some shoppers and they'll each get a sign from how they buy.</p><Link className="btn btn--lime" to="/app/shoppers">Go to shoppers</Link></Empty></Page>;
  const current = signs.find(([n]) => n === picked) ?? signs[0]!;
  const [name, people] = current;

  return (
    <Page title="Shopper astrology" text={`${plural(data.length, 'shopper')} under ${plural(signs.length, 'sign')}, read from spend, frequency and silence rather than birthdays.`}>
      <div className="sky"><Constellation stars={stars} selected={name} onSelect={setPicked} height={480} /></div>
      <div className="astro">
        <ul className="astro__signs" role="tablist" aria-label="Signs" aria-orientation="vertical">{signs.map(([n, l]) => (
          <li key={n} role="presentation"><button role="tab" aria-selected={n === name} onClick={() => setPicked(n)}><i aria-hidden="true">{l[0]!.symbol}</i>{n}<span className="num">{l.length}</span></button></li>
        ))}</ul>
        <section role="tabpanel" aria-label={name}>
          <h2>{name}</h2><p>{people[0]!.description}</p><p className="hint">{people[0]!.messaging_tip}</p>
          <ul className="astro__people">{people.map((p) => (
            <li key={p.customer_id}><Link to={`/app/shoppers/${p.customer_id}`}>{p.name}</Link><span className="num">{inrShort(p.total_spend)}</span>
              <button className="icon-btn" disabled={busy === p.customer_id} aria-label={`Read ${p.name} again`} onClick={() => void run(p.customer_id, async () => { const r = await api<Partial<Signed>>(`/signs/${p.customer_id}`, 'POST'); set((d) => d.map((x) => (x.customer_id === p.customer_id ? { ...x, ...r } : x))); }, `${p.name} has been read again`)}><RefreshCw size={15} /></button></li>
          ))}</ul>
        </section>
      </div>
    </Page>
  );
}
