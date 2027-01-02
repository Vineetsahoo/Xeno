import { DEAL_STAGE_LABEL, PRODUCTS, type Archetype, type Channel, type CommStatus, type DealStage, type Shopper } from '#shared';
import { MessageSquare, ShoppingBag, StickyNote, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, useApi, type Chat, type Task } from '../../lib/api.ts';
import { date, due, inr, plural } from '../../lib/format.ts';
import { Dialog, Loading, Problem, useAction, useToast } from '../../ui/index.tsx';
import SquishSwitch from '../../ui/react-bits/SquishSwitch/SquishSwitch.tsx';
import { fade, Look } from '../../ui/Look.tsx';
import { ClientForm } from '../ClientForm.tsx';
import { did } from '../guide.tsx';
import { CHANNEL_LABEL, CommState, Page, Stage } from '../parts.tsx';

interface Data {
  shopper: Shopper;
  orders: { id: string; amount: number; item: string; sku: string | null; order_date: string }[];
  messages: { id: string; channel: Channel; body: string; status: CommStatus; at: string; campaign_id: string; campaign: string }[];
  notes: { id: string; body: string; created_at: string; author: string | null }[];
  tasks: Omit<Task, 'shopper' | 'customer_id'>[];
  deals: { id: string; title: string; value: number; stage: DealStage }[];
  chats: Chat[];
  sign: Archetype;
}

export default function ClientPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const say = useToast();
  const { busy, run } = useAction();
  const { data, error, reload } = useApi<Data>(`/shoppers/${id}`);
  const [dialog, setDialog] = useState<'edit' | 'order' | 'delete' | null>(null);
  const [note, setNote] = useState('');
  const [task, setTask] = useState({ title: '', due: '' });
  const known = Boolean(data);
  useEffect(() => { if (known) did('client'); }, [known]);

  const timeline = useMemo(() => data ? [
    ...data.orders.map((o) => ({ kind: 'order' as const, at: o.order_date, o })),
    ...data.messages.map((m) => ({ kind: 'message' as const, at: m.at, m })),
    ...data.notes.map((n) => ({ kind: 'note' as const, at: n.created_at, n })),
  ].sort((a, b) => b.at.localeCompare(a.at)) : [], [data]);

  const wardrobe = useMemo(() => [...new Map((data?.orders ?? []).filter((o) => o.sku).map((o) => [o.sku!, o])).values()], [data]);

  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data) return <Loading />;
  const s = data.shopper;
  const send = (key: string, path: string, body: unknown, done: string, after: () => void) => (e: FormEvent) => {
    e.preventDefault();
    void run(key, async () => { await api(path, 'POST', body); after(); await reload(); }, done);
  };

  return (
    <Page title={s.name} text={<><Stage value={s.lifecycle} /> {[s.city, s.email, s.phone].filter(Boolean).join('  /  ')}</>}
      actions={<><Link className="btn btn--lime" to={`/app/inbox/${id}`}>Write to {s.name.split(' ')[0]}</Link><button className="btn" onClick={() => setDialog('order')}>Add order</button><button className="btn" onClick={() => setDialog('edit')}>Edit</button><button className="btn btn--bare btn--bad" onClick={() => setDialog('delete')}>Delete</button></>}>
      <div className="profile">
        <div className="profile__main">
          <dl className="facts">
            <div><dt>Lifetime spend</dt><dd className="num">{inr(s.total_spend)}</dd></div>
            <div><dt>Orders</dt><dd className="num">{s.total_orders}</dd></div>
            <div><dt>Average order</dt><dd className="num">{inr(s.avg_order_value)}</dd></div>
            <div><dt>Since last order</dt><dd className="num">{s.days_since_last_order === null ? 'Never' : plural(s.days_since_last_order, 'day')}</dd></div>
          </dl>
          {wardrobe.length > 0 && (
            <section><h2>Wardrobe</h2>
              <ul className="wardrobe">{wardrobe.map((o) => <li key={o.sku}><Look sku={o.sku} /><b>{o.item}</b><small>{date(o.order_date)}</small></li>)}</ul></section>
          )}
          {data.chats.length > 0 && (
            <section className="lately"><h2>Last said</h2>
              <Link to={`/app/inbox/${id}`}>{data.chats.slice(0, 2).reverse().map((c) => <p key={c.id} data-dir={c.direction}>{c.body}</p>)}</Link></section>
          )}
          <form className="note" onSubmit={send('note', `/shoppers/${id}/notes`, { body: note }, 'Note saved', () => setNote(''))}>
            <label htmlFor="note" className="sr">Write a note</label>
            <textarea id="note" className="input" rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={`Something to remember about ${s.name.split(' ')[0]}`} />
            <button className="btn" disabled={!note.trim() || busy === 'note'}>Save note</button>
          </form>
          <section>
            <h2>History</h2>
            {timeline.length ? (
              <ol className="timeline">{timeline.map((t) => (
                <li key={`${t.kind}${t.kind === 'order' ? t.o.id : t.kind === 'message' ? t.m.id : t.n.id}`} data-kind={t.kind}>
                  <i aria-hidden="true">{t.kind === 'order' ? <ShoppingBag size={15} /> : t.kind === 'message' ? <MessageSquare size={15} /> : <StickyNote size={15} />}</i>
                  <div>
                    {t.kind === 'order' && <p>Bought <b>{t.o.item}</b> for <span className="num">{inr(t.o.amount)}</span></p>}
                    {t.kind === 'message' && <><p><Link className="link" to={`/app/campaigns/${t.m.campaign_id}`}>{t.m.campaign}</Link> on {CHANNEL_LABEL[t.m.channel]} <CommState status={t.m.status} /></p><p className="hint">{t.m.body}</p></>}
                    {t.kind === 'note' && <p className="timeline__note">{t.n.body}</p>}
                  </div>
                  <small>{t.kind === 'note' && t.n.author ? `${t.n.author}, ` : ''}{date(t.at)}</small>
                  {t.kind === 'note' && <button className="icon-btn" aria-label="Delete note" onClick={() => void run(t.n.id, async () => { await api(`/shoppers/${id}/notes/${t.n.id}`, 'DELETE'); await reload(); }, 'Note deleted')}><Trash2 size={15} /></button>}
                </li>
              ))}</ol>
            ) : <p className="hint">Orders, messages and notes will collect here.</p>}
          </section>
        </div>

        <aside className="profile__side">
          <figure className="portrait marks"><Look sku={s.last_sku} quiet={fade(s.days_since_last_order)} /></figure>
          <section className="sign">
            <h2>{data.sign.archetype_name}</h2><p>{data.sign.description}</p><p className="hint">{data.sign.messaging_tip}</p>
          </section>
          <section>
            <h2>Follow-ups</h2>
            <ul className="tasks">{data.tasks.map((t) => <li key={t.id} data-done={!!t.done_at || undefined}><label><input type="checkbox" checked={!!t.done_at} onChange={(e) => void run(t.id, async () => { await api(`/tasks/${t.id}`, 'PATCH', { done: e.target.checked }); await reload(); })} /><span>{t.title}</span></label><small data-late={(!t.done_at && due(t.due_on).late) || undefined}>{t.done_at ? 'Done' : due(t.due_on).text}</small></li>)}</ul>
            <form className="stack stack--tight" onSubmit={send('task', '/tasks', { title: task.title, due_on: task.due || null, customer_id: id }, 'Follow-up added', () => setTask({ title: '', due: '' }))}>
              <input className="input" aria-label="New follow-up" placeholder="Call about the fitting" maxLength={160} value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} />
              <div className="row"><input className="input" type="date" aria-label="Due date" value={task.due} onChange={(e) => setTask({ ...task, due: e.target.value })} /><button className="btn" disabled={!task.title.trim() || busy === 'task'}>Add</button></div>
            </form>
          </section>
          {data.deals.length > 0 && <section><h2>In the studio</h2><ul className="people">{data.deals.map((d) => <li key={d.id}><Link to="/app/pipeline"><b>{d.title}</b><span>{DEAL_STAGE_LABEL[d.stage]}</span><span className="num">{inr(d.value)}</span></Link></li>)}</ul></section>}
          <section>
            <h2>Contact</h2>
            {s.tags.length > 0 && <p className="tags">{s.tags.map((t) => <Link key={t} to={`/app/clients?q=${encodeURIComponent(t)}`}>{t}</Link>)}</p>}
            <div className="row row--end"><div><p>{s.opted_out ? 'Opted out' : 'Happy to hear from you'}</p><p className="hint">{s.opted_out ? 'Left out of every campaign.' : 'Included in campaigns.'}</p></div>
              <SquishSwitch checked={!s.opted_out} disabled={busy === 'opt'} ariaLabel="Include in campaigns" trackColor="var(--line)" trackOnColor="#a8ff00" thumbColor="#fdfef9" thumbOnColor="#0b0e05"
                onChange={(on) => void run('opt', async () => { await api(`/shoppers/${id}`, 'PATCH', { opted_out: !on }); await reload(); })} /></div>
          </section>
        </aside>
      </div>

      <Dialog open={dialog === 'edit'} onClose={() => setDialog(null)} title="Edit client"><ClientForm shopper={s} cancel={() => setDialog(null)} done={() => { setDialog(null); say('Changes saved'); void reload(); }} /></Dialog>
      <Dialog open={dialog === 'order'} onClose={() => setDialog(null)} title="What did they buy?">
        <ul className="picker">{PRODUCTS.map((p) => (
          <li key={p.sku}><button className="card" disabled={busy === 'order'} onClick={() => void run('order', async () => { await api(`/shoppers/${id}/orders`, 'POST', { sku: p.sku }); setDialog(null); await reload(); }, `${p.name} added`)}><Look sku={p.sku} /><b>{p.name}</b><small className="num">{inr(p.price)}</small></button></li>
        ))}</ul>
      </Dialog>
      <Dialog open={dialog === 'delete'} onClose={() => setDialog(null)} title={`Delete ${s.name}?`}>
        <div className="stack"><p>This removes their orders, messages, notes and follow-ups. It can't be undone.</p>
          <div className="dialog__foot"><button className="btn btn--bare" onClick={() => setDialog(null)}>Keep them</button><button className="btn btn--bad" onClick={() => void run('delete', async () => { await api(`/shoppers/${id}`, 'DELETE'); navigate('/app/clients', { replace: true }); }, `${s.name} deleted`)}>Delete client</button></div></div>
      </Dialog>
    </Page>
  );
}
