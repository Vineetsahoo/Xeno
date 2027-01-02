import { DEAL_STAGES, DEAL_STAGE_LABEL, type DealStage, type Shopper } from '#shared';
import { ArrowUpRight, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { AsciiType } from '../../gl/AsciiType.tsx';
import { api, useApi, usePoll, type Task } from '../../lib/api.ts';
import { ago, due, inr, inrShort, plural, today } from '../../lib/format.ts';
import { useSession } from '../../lib/session.tsx';
import { Loading, Problem, useAction } from '../../ui/index.tsx';
import { fade, Look } from '../../ui/Look.tsx';
import { Page } from '../parts.tsx';

interface Overview {
  totals: { shoppers: number; revenue_30: number; revenue_prev: number; orders_30: number };
  months: { month: string; revenue: number; orders: number }[];
  slipping: Shopper[];
  tasks: Task[];
  waiting: { customer_id: string; name: string; body: string; at: string; last_sku: string | null }[];
  pipeline: { stage: DealStage; n: number; value: number }[];
}
const month = (m: string, style: 'short' | 'long') => new Intl.DateTimeFormat('en-IN', { month: style }).format(new Date(`${m}-15`));
const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });

function Revenue({ months, totals }: Pick<Overview, 'months' | 'totals'>) {
  const [on, setOn] = useState(() => Math.max(0, months.findLastIndex((x) => x.orders > 0)));
  const top = Math.max(1, ...months.map((m) => m.revenue));
  const m = months[on]!;
  const change = totals.revenue_prev ? Math.round((totals.revenue_30 / totals.revenue_prev - 1) * 100) : null;
  return (
    <section className="revenue" aria-label="Sales by month">
      <div className="revenue__head">
        <p><strong className="num">{inrShort(m.revenue)}</strong><span>{month(m.month, 'long')}{on === months.length - 1 && ' so far'}, {plural(m.orders, 'order')}</span></p>
        {change !== null && <p className="hint">Last 30 days: {inrShort(totals.revenue_30)}, {change >= 0 ? 'up' : 'down'} {Math.abs(change)}% on the 30 before</p>}
      </div>
      <ol>{months.map((x, i) => (
        <li key={x.month}><button data-on={i === on || undefined} style={{ '--i': i } as React.CSSProperties} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onClick={() => setOn(i)} aria-label={`${month(x.month, 'long')}: ${inr(x.revenue)}, ${plural(x.orders, 'order')}`}><i style={{ height: `${Math.max(1.5, (x.revenue / top) * 100)}%` }} /></button><span aria-hidden="true">{month(x.month, 'short')}</span></li>
      ))}</ol>
    </section>
  );
}

function FollowUps({ tasks, reload }: { tasks: Task[]; reload: () => Promise<void> }) {
  const { busy, run } = useAction();
  const [title, setTitle] = useState('');
  const add = (e: FormEvent) => { e.preventDefault(); void run('add', async () => { await api('/tasks', 'POST', { title, due_on: today() }); setTitle(''); await reload(); }); };
  return (
    <section>
      <h2>Promised</h2>
      <ul className="tasks">{tasks.slice(0, 7).map((t) => (
        <li key={t.id} data-done={!!t.done_at || undefined}>
          <label><input type="checkbox" checked={!!t.done_at} disabled={busy === t.id} onChange={(e) => void run(t.id, async () => { await api(`/tasks/${t.id}`, 'PATCH', { done: e.target.checked }); await reload(); })} /><span>{t.title}</span></label>
          <small data-late={(!t.done_at && due(t.due_on).late) || undefined}>{t.done_at ? 'Done' : due(t.due_on).text}</small>
        </li>
      ))}</ul>
      {!tasks.length && <p className="hint">Nothing promised to anyone.</p>}
      <form className="quick" onSubmit={add}><input className="input" aria-label="Add a follow-up for today" placeholder="Add something for today" maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} /><button className="icon-btn" aria-label="Add" disabled={!title.trim() || busy === 'add'}><Plus size={20} /></button></form>
    </section>
  );
}

export default function Today() {
  const { me } = useSession();
  const { data, error, reload } = useApi<Overview>('/overview');
  usePoll(reload, 15_000);
  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data) return <Loading />;
  const { waiting } = data;
  const live = DEAL_STAGES.slice(0, 3).flatMap((s) => data.pipeline.filter((p) => p.stage === s));
  const now = new Date(), hour = now.getHours();

  return (
    <Page title="Today" heading={<AsciiType text={WEEKDAY.format(now)} size={10} className="today__day" />}
      text={`Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${me!.name.split(' ')[0]}. ${waiting.length ? `${plural(waiting.length, 'person is', 'people are')} waiting for you.` : 'Everyone has an answer.'}`}>
      {waiting.length > 0 && (
        <section aria-label="Waiting for a reply">
          <ul className="waiting">{waiting.slice(0, 4).map((w) => (
            <li key={w.customer_id}><Link to={`/app/inbox/${w.customer_id}`} className="marks">
              <Look sku={w.last_sku} />
              <div><h3>{w.name}</h3><p>{w.body}</p><small>{ago(w.at)}</small></div>
              <ArrowUpRight size={20} aria-hidden="true" />
            </Link></li>
          ))}</ul>
        </section>
      )}
      <div className="today">
        <Revenue months={data.months} totals={data.totals} />
        <FollowUps tasks={data.tasks} reload={reload} />
      </div>
      {data.slipping.length > 0 && (
        <section>
          <div className="row row--end"><div><h2>Fading</h2><p className="hint">Your biggest spenders who have gone quiet. The longer it has been, the more they turn into text.</p></div><Link className="btn" to="/app/insights">See everyone</Link></div>
          <ul className="wall wall--six">{data.slipping.map((s) => (
            <li key={s.customer_id}><Link to={`/app/clients/${s.customer_id}`} className="card"><Look sku={s.last_sku} quiet={fade(s.days_since_last_order)} /><b>{s.name}</b><small className="num">{plural(s.days_since_last_order ?? 0, 'day')} quiet</small></Link></li>
          ))}</ul>
        </section>
      )}
      {live.length > 0 && (
        <section>
          <div className="row row--end"><h2>In the studio</h2><Link className="btn" to="/app/pipeline">Open the pipeline</Link></div>
          <ul className="stages">{live.map((p) => <li key={p.stage} style={{ flexGrow: p.value }} data-stage={p.stage}><b className="num">{inrShort(p.value)}</b><span>{DEAL_STAGE_LABEL[p.stage]}, {p.n}</span></li>)}</ul>
        </section>
      )}
    </Page>
  );
}
