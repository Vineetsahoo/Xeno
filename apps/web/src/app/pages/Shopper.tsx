import { DEAL_STAGE_LABEL, orderSchema, type Archetype, type Channel, type CommStatus, type DealStage, type Shopper } from '@wear-theory/shared';
import { MessageSquare, ShoppingBag, StickyNote, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, useApi, type Task } from '../../lib/api.ts';
import { date, due, inr, plural } from '../../lib/format.ts';
import { Dialog, Field, Loading, Problem, useAction, useToast } from '../../ui/index.tsx';
import SquishSwitch from '../../ui/react-bits/SquishSwitch/SquishSwitch.tsx';
import { useLiveReload } from '../live.tsx';
import { CHANNEL_LABEL, CommState, Page, Stage } from '../parts.tsx';
import { ShopperForm } from '../ShopperForm.tsx';

interface Data {
  shopper: Shopper;
  orders: { id: string; amount: number; items: { name: string }[]; order_date: string }[];
  messages: { id: string; channel: Channel; message: string; status: CommStatus; created_at: string; campaign_id: string; campaign: string }[];
  notes: { id: string; body: string; created_at: string; author: string | null }[];
  tasks: Omit<Task, 'shopper' | 'customer_id'>[];
  deals: { id: string; title: string; value: number; stage: DealStage }[];
  sign: Archetype | null;
}

export default function ShopperPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const say = useToast();
  const { busy, run } = useAction();
  const { data, error, reload } = useApi<Data>(`/shoppers/${id}`);
  const [dialog, setDialog] = useState<'edit' | 'order' | 'delete' | null>(null);
  const [note, setNote] = useState('');
  const [task, setTask] = useState({ title: '', due: '' });
  const [order, setOrder] = useState({ item: '', amount: '' });
  useLiveReload(reload, (e) => e.type === 'message');

  const timeline = useMemo(() => data ? [
    ...data.orders.map((o) => ({ kind: 'order' as const, at: o.order_date, o })),
    ...data.messages.map((m) => ({ kind: 'message' as const, at: m.created_at, m })),
    ...data.notes.map((n) => ({ kind: 'note' as const, at: n.created_at, n })),
  ].sort((a, b) => b.at.localeCompare(a.at)) : [], [data]);

  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data) return <Loading />;
  const s = data.shopper;
  const send = (key: string, path: string, body: unknown, done: string, after: () => void) => (e: FormEvent) => {
    e.preventDefault();
    void run(key, async () => { await api(path, 'POST', body); after(); await reload(); }, done);
  };

  return (
    <Page title={s.name} text={<><Stage value={s.lifecycle} /> {[s.city, s.email, s.phone].filter(Boolean).join('  /  ')}</>}
      actions={<><button className="btn" onClick={() => setDialog('order')}>Add order</button><button className="btn" onClick={() => setDialog('edit')}>Edit</button><button className="btn btn--bare btn--bad" onClick={() => setDialog('delete')}>Delete</button></>}>
      <div className="profile">
        <div className="profile__main">
          <dl className="facts">
            <div><dt>Lifetime spend</dt><dd className="num">{inr(s.total_spend)}</dd></div>
            <div><dt>Orders</dt><dd className="num">{s.total_orders}</dd></div>
            <div><dt>Average order</dt><dd className="num">{inr(s.avg_order_value)}</dd></div>
            <div><dt>Since last order</dt><dd className="num">{s.days_since_last_order === null ? 'Never' : plural(s.days_since_last_order, 'day')}</dd></div>
          </dl>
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
                    {t.kind === 'order' && <p>Bought <b>{t.o.items.map((x) => x.name).join(', ') || 'an order'}</b> for <span className="num">{inr(t.o.amount)}</span></p>}
                    {t.kind === 'message' && <><p><Link className="link" to={`/app/campaigns/${t.m.campaign_id}`}>{t.m.campaign}</Link> on {CHANNEL_LABEL[t.m.channel]} <CommState status={t.m.status} /></p><p className="hint">{t.m.message}</p></>}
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
          <section className="sign marks">
            {data.sign ? <><p className="sign__symbol" aria-hidden="true">{data.sign.symbol}</p><h2>{data.sign.archetype_name}</h2><p>{data.sign.description}</p><p className="hint">{data.sign.messaging_tip}</p></> : <><h2>No sign yet</h2><p className="hint">Read one from how {s.name.split(' ')[0]} buys.</p></>}
            <button className="btn btn--sm" disabled={busy === 'sign'} onClick={() => void run('sign', async () => { await api(`/signs/${id}`, 'POST'); await reload(); })}>{busy === 'sign' ? 'Reading' : data.sign ? 'Read again' : 'Read their sign'}</button>
          </section>
          <section>
            <h2>Follow-ups</h2>
            <ul className="tasks">{data.tasks.map((t) => <li key={t.id} data-done={!!t.done_at || undefined}><label><input type="checkbox" checked={!!t.done_at} onChange={(e) => void run(t.id, async () => { await api(`/tasks/${t.id}`, 'PATCH', { done: e.target.checked }); await reload(); })} /><span>{t.title}</span></label><small data-late={(!t.done_at && due(t.due_on).late) || undefined}>{t.done_at ? 'Done' : due(t.due_on).text}</small></li>)}</ul>
            <form className="stack stack--tight" onSubmit={send('task', '/tasks', { title: task.title, due_on: task.due || null, customer_id: id }, 'Follow-up added', () => setTask({ title: '', due: '' }))}>
              <input className="input" aria-label="New follow-up" placeholder="Call about the fitting" maxLength={160} value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} />
              <div className="row"><input className="input" type="date" aria-label="Due date" value={task.due} onChange={(e) => setTask({ ...task, due: e.target.value })} /><button className="btn" disabled={!task.title.trim() || busy === 'task'}>Add</button></div>
            </form>
          </section>
          {data.deals.length > 0 && <section><h2>On the board</h2><ul className="people">{data.deals.map((d) => <li key={d.id}><Link to="/app/board"><b>{d.title}</b><span>{DEAL_STAGE_LABEL[d.stage]}</span><span className="num">{inr(d.value)}</span></Link></li>)}</ul></section>}
          <section>
            <h2>Contact</h2>
            {s.tags.length > 0 && <p className="tags">{s.tags.map((t) => <Link key={t} to={`/app/shoppers?q=${encodeURIComponent(t)}`}>{t}</Link>)}</p>}
            <div className="row row--end"><div><p>{s.opted_out ? 'Opted out' : 'Happy to hear from you'}</p><p className="hint">{s.opted_out ? 'Left out of every campaign.' : 'Included in campaigns.'}</p></div>
              <SquishSwitch checked={!s.opted_out} disabled={busy === 'opt'} ariaLabel="Include in campaigns" trackColor="var(--line)" trackOnColor="#a8ff00" thumbColor="#fdfef9" thumbOnColor="#0b0e05"
                onChange={(on) => void run('opt', async () => { await api(`/shoppers/${id}`, 'PATCH', { opted_out: !on }); await reload(); })} /></div>
          </section>
        </aside>
      </div>

      <Dialog open={dialog === 'edit'} onClose={() => setDialog(null)} title="Edit shopper"><ShopperForm shopper={s} cancel={() => setDialog(null)} done={() => { setDialog(null); say('Changes saved'); void reload(); }} /></Dialog>
      <Dialog open={dialog === 'order'} onClose={() => setDialog(null)} title="Add an order">
        <form onSubmit={(e) => {
          e.preventDefault();
          const r = orderSchema.safeParse({ item: order.item, amount: Number(order.amount) });
          if (!r.success) return say(r.error.issues[0]!.message, 'bad');
          void run('order', async () => { await api(`/shoppers/${id}/orders`, 'POST', r.data); setDialog(null); setOrder({ item: '', amount: '' }); await reload(); }, 'Order added');
        }}>
          <Field label="Item" autoFocus value={order.item} maxLength={120} onChange={(e) => setOrder({ ...order, item: e.target.value })} />
          <Field label="Amount in ₹" type="number" min="1" step="any" inputMode="decimal" value={order.amount} onChange={(e) => setOrder({ ...order, amount: e.target.value })} />
          <div className="dialog__foot"><button className="btn btn--lime" disabled={busy === 'order'}>Add order</button></div>
        </form>
      </Dialog>
      <Dialog open={dialog === 'delete'} onClose={() => setDialog(null)} title={`Delete ${s.name}?`}>
        <div className="stack"><p>This removes their orders, messages, notes and follow-ups. It can't be undone.</p>
          <div className="dialog__foot"><button className="btn btn--bare" onClick={() => setDialog(null)}>Keep them</button><button className="btn btn--bad" onClick={() => void run('delete', async () => { await api(`/shoppers/${id}`, 'DELETE'); navigate('/app/shoppers', { replace: true }); }, `${s.name} deleted`)}>Delete shopper</button></div></div>
      </Dialog>
    </Page>
  );
}
