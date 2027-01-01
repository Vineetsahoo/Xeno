import { LIFECYCLES, LIFECYCLE_LABEL, type Channel, type CommStatus, type Lifecycle, type Shopper } from '@wear-theory/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { api, useApi, type Task } from '../../lib/api.ts';
import { ago, due, inr, inrShort, pct, plural } from '../../lib/format.ts';
import { Empty, Loading, Problem, useAction } from '../../ui/index.tsx';
import CountUp from '../../ui/react-bits/CountUp/CountUp.tsx';
import { useLive } from '../live.tsx';
import { CHANNEL_LABEL, CommState, Page } from '../parts.tsx';

interface Data {
  totals: { shoppers: number; revenue_30: number; revenue_prev: number; orders_30: number };
  months: { month: string; revenue: number; orders: number }[];
  stages: { lifecycle: Lifecycle; n: number }[];
  slipping: Shopper[];
  channels: { channel: Channel; total: number; delivered: number; opened: number; clicked: number }[];
  activity: { id: string; status: CommStatus; channel: Channel; campaign_id: string; shopper: string; at: string }[];
  tasks: Task[];
}
const monthName = (m: string, style: 'short' | 'long') => new Date(`${m}-01T00:00`).toLocaleDateString('en-IN', { month: style, ...(style === 'long' && { year: 'numeric' }) });

/** Monthly revenue as the brand's rising columns. Hover, focus or tap for a month. */
function Revenue({ months }: { months: Data['months'] }) {
  // Early in a month there is nothing to show yet, so start on the last one with orders.
  const rest = Math.max(0, months.findLastIndex((x) => x.orders > 0));
  const [at, setAt] = useState(rest);
  const max = Math.max(1, ...months.map((m) => m.revenue));
  const m = months[at]!;
  return (
    <figure className="revenue">
      <figcaption><p>{monthName(m.month, 'long')}{at === months.length - 1 ? ' so far' : ''}</p><strong className="num">{inr(m.revenue)}</strong><p>{plural(m.orders, 'order')}</p></figcaption>
      <ol onMouseLeave={() => setAt(rest)}>
        {months.map((x, i) => (
          <li key={x.month}>
            <button onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => setAt(i)} data-on={i === at || undefined} aria-label={`${monthName(x.month, 'long')}: ${inr(x.revenue)}, ${plural(x.orders, 'order')}`}>
              <i style={{ height: `${Math.max(1, (x.revenue / max) * 100)}%`, '--i': i } as React.CSSProperties} />
            </button>
            <span aria-hidden="true">{monthName(x.month, 'short')}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

export default function Overview() {
  const { data, error, reload, set } = useApi<Data>('/overview');
  const { run } = useAction();
  useLive((e) => {
    if (e.type === 'message') set((d) => ({ ...d, activity: [{ id: e.commId, status: e.status, channel: e.channel, campaign_id: e.campaignId, shopper: e.shopper, at: e.at }, ...d.activity.filter((a) => a.id !== e.commId)].slice(0, 14) }));
  });
  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data) return <Loading />;

  const { totals } = data;
  const count = (l: Lifecycle) => data.stages.find((s) => s.lifecycle === l)?.n ?? 0;
  const change = totals.revenue_prev ? Math.round((totals.revenue_30 / totals.revenue_prev - 1) * 100) : null;
  if (!totals.shoppers) {
    return (
      <Page title="Today" heading="An empty rail">
        <Empty title="Start with your shoppers"><p>Import a CSV, add someone by hand, or load the sample brand from settings to look around.</p><div className="row row--wrap"><Link className="btn btn--lime" to="/app/shoppers?import=1">Import a CSV</Link><Link className="btn" to="/app/settings">Load sample data</Link></div></Empty>
      </Page>
    );
  }
  const finish = (t: Task) => run(t.id, async () => { await api(`/tasks/${t.id}`, 'PATCH', { done: true }); reload(); }, 'Done');

  return (
    <Page
      title="Today"
      heading={count('cooling') ? `${plural(count('cooling'), 'regular')} ${count('cooling') === 1 ? 'is' : 'are'} drifting off` : 'Everyone is accounted for'}
      text={<>{inr(totals.revenue_30)} from {plural(totals.orders_30, 'order')} in the last 30 days{change !== null && <>, {change >= 0 ? 'up' : 'down'} {Math.abs(change)}% on the 30 before</>}.</>}
      actions={<><Link className="btn" to="/app/silence">Silence report</Link><Link className="btn btn--lime" to="/app/campaigns/new">New campaign</Link></>}
    >
      <div className="today">
        <Revenue months={data.months} />

        <section className="today__feed">
          <h2>Coming in</h2>
          {data.activity.length ? (
            <ul aria-live="off">{data.activity.map((a) => <li key={a.id}><Link to={`/app/campaigns/${a.campaign_id}`}><b>{a.shopper}</b><CommState status={a.status} /><small>{CHANNEL_LABEL[a.channel]}, {ago(a.at)}</small></Link></li>)}</ul>
          ) : <p className="hint">Opens and clicks show up here the moment they happen.</p>}
        </section>

        <section className="today__stages">
          <h2><CountUp to={totals.shoppers} duration={0.9} /> shoppers</h2>
          <div className="stages">
            {LIFECYCLES.filter(count).map((l) => <Link key={l} to={`/app/shoppers?lifecycle=${l}`} data-stage={l} style={{ flexGrow: count(l) }}><b className="num">{count(l)}</b><span>{LIFECYCLE_LABEL[l]}</span></Link>)}
          </div>
          <p className="hint">Active means an order in the last 45 days. Cooling is 45 to 90, dormant is longer.</p>
        </section>

        <section>
          <h2>Worth a message today</h2>
          {data.slipping.length ? <ul className="people">{data.slipping.map((s) => <li key={s.customer_id}><Link to={`/app/shoppers/${s.customer_id}`}><b>{s.name}</b><span>{s.days_since_last_order} days quiet</span><span className="num">{inrShort(s.total_spend)}</span></Link></li>)}</ul> : <p className="hint">Nobody is slipping right now.</p>}
        </section>

        <section>
          <div className="row row--end"><h2>Follow-ups</h2><Link className="link" to="/app/tasks">All follow-ups</Link></div>
          {data.tasks.length ? (
            <ul className="tasks">{data.tasks.map((t) => <li key={t.id}><label><input type="checkbox" checked={false} onChange={() => void finish(t)} /><span>{t.title}</span></label><small data-late={due(t.due_on).late || undefined}>{due(t.due_on).text}</small></li>)}</ul>
          ) : <p className="hint">Nothing due. Add one from a shopper's page.</p>}
        </section>

        <section>
          <h2>What each channel gets you</h2>
          {data.channels.length ? (
            <table className="table"><thead><tr><th>Channel</th><th>Delivered</th><th>Opened</th><th>Clicked</th></tr></thead>
              <tbody>{data.channels.map((c) => <tr key={c.channel}><th scope="row">{CHANNEL_LABEL[c.channel]}</th><td className="num">{c.delivered}</td><td className="num">{pct(c.opened, c.delivered)}</td><td className="num">{pct(c.clicked, c.delivered)}</td></tr>)}</tbody></table>
          ) : <p className="hint">Send a campaign and compare channels here.</p>}
        </section>
      </div>
    </Page>
  );
}
