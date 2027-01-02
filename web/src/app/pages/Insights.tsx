import type { Channel, Shopper, SilenceInsight } from '#shared';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { AsciiType } from '../../gl/AsciiType.tsx';
import { useApi, type Signed } from '../../lib/api.ts';
import { inr, inrShort, pct, plural } from '../../lib/format.ts';
import { Constellation } from '../../ui/Constellation.tsx';
import { Empty, Loading, Problem } from '../../ui/index.tsx';
import { fade, Look, productName } from '../../ui/Look.tsx';
import { CHANNEL_LABEL, Page } from '../parts.tsx';

interface Data {
  people: Signed[];
  quiet: (Shopper & SilenceInsight & { messages_sent: number })[];
  channels: { channel: Channel; delivered: number; opened: number; clicked: number }[];
}

export default function Insights() {
  const { data, error, reload } = useApi<Data>('/overview/insights');
  const [who, setWho] = useState<string | null>(null);
  const [sign, setSign] = useState<string | null>(null);
  const stars = useMemo(() => data?.people.map((p) => ({ id: p.customer_id, name: p.name, sign: p.archetype_name })) ?? [], [data]);
  const signs = useMemo(() => [...new Map((data?.people ?? []).map((p) => [p.archetype_name, p])).values()].sort((a, b) => stars.filter((s) => s.sign === b.archetype_name).length - stars.filter((s) => s.sign === a.archetype_name).length), [data, stars]);
  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data) return <Loading />;
  if (!data.people.length) return <Page title="Insights"><Empty title="Nothing to read yet"><p>Add clients and orders, and patterns show up here.</p></Empty></Page>;
  const q = data.quiet.find((x) => x.customer_id === who) ?? data.quiet[0];
  const on = signs.find((s) => s.archetype_name === sign) ?? signs[0]!;
  const worth = data.quiet.reduce((n, x) => n + x.total_spend, 0);

  return (
    <Page title="Insights" heading={<AsciiType text={data.quiet.length ? `${data.quiet.length} silent` : 'All here'} size={10} className="today__day" />}
      text={data.quiet.length ? `People who haven't bought in two months or opened a message. They have spent ${inrShort(worth)} with you so far.` : 'Everyone has bought something or opened a message lately.'}>
      {q && (
        <section className="quiet" aria-label="People who have gone quiet">
          <ul className="wall wall--small">{data.quiet.slice(0, 18).map((x) => (
            <li key={x.customer_id}><button className="card" aria-pressed={x === q} onClick={() => setWho(x.customer_id)}><Look sku={x.last_sku} quiet={fade(x.days_since_last_order)} /><b>{x.name}</b><small className="num">{x.days_since_last_order === null ? 'Never bought' : plural(x.days_since_last_order, 'day')}</small></button></li>
          ))}</ul>
          <article className="quiet__read marks" key={q.customer_id}>
            <h2>{q.name}</h2>
            <p className="hint">{inr(q.total_spend)} over {plural(q.total_orders, 'order')}{q.last_sku && `, last a ${productName(q.last_sku)?.toLowerCase()}`}. {q.messages_sent ? `${plural(q.messages_sent, 'message')} unopened.` : 'Never been written to.'}</p>
            <h3>Likely reason</h3><p>{q.theory}</p>
            <h3>What might work</h3><p>{q.break_through}</p>
            <blockquote>{q.draft_message.replace(/{{\s*name\s*}}/gi, q.name.split(' ')[0]!)}</blockquote>
            <div className="row row--wrap"><Link className="btn btn--lime" to={`/app/inbox/${q.customer_id}`}>Write to {q.name.split(' ')[0]}</Link><Link className="btn btn--bare" to={`/app/clients/${q.customer_id}`}>Open their page</Link></div>
          </article>
        </section>
      )}

      <section>
        <h2>How they buy</h2>
        <p className="hint">Each client is sorted by how often, how much and how recently they buy. Plain arithmetic, dressed up as star signs.</p>
        <div className="sky"><Constellation stars={stars} selected={on.archetype_name} onSelect={setSign} /></div>
        <div className="astro">
          <div className="astro__signs" role="group" aria-label="Signs">{signs.map((s) => <button key={s.archetype_name} aria-pressed={s === on} onClick={() => setSign(s.archetype_name)}>{s.archetype_name}<span className="num">{stars.filter((x) => x.sign === s.archetype_name).length}</span></button>)}</div>
          <div><h3>{on.archetype_name}</h3><p>{on.description}</p><p className="hint">{on.messaging_tip}</p>
            <ul className="faces">{data.people.filter((p) => p.archetype_name === on.archetype_name).slice(0, 14).map((p) => <li key={p.customer_id}><Link to={`/app/clients/${p.customer_id}`}><Look sku={p.last_sku} face /><span>{p.name}</span></Link></li>)}</ul></div>
        </div>
      </section>

      {data.channels.length > 0 && (
        <section>
          <h2>Where they answer</h2>
          <ul className="channels">{data.channels.map((c) => (
            <li key={c.channel}><h3>{CHANNEL_LABEL[c.channel]}</h3><div className="channels__bar" aria-hidden="true"><i style={{ width: pct(c.opened, c.delivered) }} /><i style={{ width: pct(c.clicked, c.delivered) }} /></div><p className="num"><b>{pct(c.opened, c.delivered)}</b> opened, <b>{pct(c.clicked, c.delivered)}</b> clicked, of {c.delivered} delivered</p></li>
          ))}</ul>
        </section>
      )}
    </Page>
  );
}
