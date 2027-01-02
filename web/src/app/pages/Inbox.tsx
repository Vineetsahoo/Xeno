import { type Shopper } from '#shared';
import { ArrowLeft, ArrowUp } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, useApi, usePoll, type Chat, type Thread } from '../../lib/api.ts';
import { ago, inr, plural } from '../../lib/format.ts';
import { Empty, Loading, Problem, useAction } from '../../ui/index.tsx';
import { fade, Look, productName } from '../../ui/Look.tsx';
import { did } from '../guide.tsx';
import { Stage } from '../parts.tsx';

interface Conversation { shopper: Shopper; lines: Chat[]; typing: boolean }

/** Openers picked from what the client last said. Tapping one fills the box; it never sends. */
function ideas(last: string | undefined, s: Shopper): string[] {
  const t = (last ?? '').toLowerCase();
  if (/photo|picture|send me/.test(t)) return ['Sending them over now. Tell me which one you lean towards.', 'I can show you in person too. Is Saturday at 4 good?'];
  if (/fitting|saturday|friday|thursday|free|\d\s?pm|appointment/.test(t)) return ['Saturday at 4 is yours. Bring the shoes you plan to wear.', 'That slot just went. Would 5:30 work?'];
  if (/price|cost|come to|roughly|how much|budget/.test(t)) return ['Let me add it up properly and send you the full price tonight, fitting included.', 'The price per piece stays the same. Nothing changes for you.'];
  if (/sleeve|length|size|fit|short|long|let out/.test(t)) return [`We can adjust that. Could you drop in so we can measure${s.size ? ` the ${s.size} on you` : ''}?`, 'Yes, there is 3 cm to let out. It takes two days.'];
  if (/thank|great|perfect|lovely/.test(t)) return ['My pleasure. Send me a picture when you wear it.', 'Any time. I will let you know when the next pieces land.'];
  return [`Hi ${s.name.split(' ')[0]}, a few new pieces came in that made me think of you. Shall I keep one aside?`, 'Would you like to come by this week and try it on?'];
}

const day = (iso: string) => new Date(iso).toDateString();
const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
const dayName = (iso: string) => {
  const n = Math.round((+new Date(day(new Date().toISOString())) - +new Date(day(iso))) / 86_400_000);
  return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : new Intl.DateTimeFormat('en-IN', { weekday: n < 7 ? 'long' : undefined, day: n < 7 ? undefined : 'numeric', month: n < 7 ? undefined : 'long' }).format(new Date(iso));
};

function Talk({ id, sent }: { id: string; sent: () => void }) {
  const { data, error, reload, set } = useApi<Conversation>(`/inbox/${id}`);
  const { busy, run } = useAction();
  const [body, setBody] = useState('');
  const [fast, setFast] = useState(0);
  const lines = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  // Look often just after you write, because an answer may be on its way.
  usePoll(async () => { await reload(); setFast((n) => Math.max(0, n - 1)); }, fast || data?.typing ? 1200 : 5000);
  const count = data?.lines.length ?? 0;
  useLayoutEffect(() => { const el = lines.current; if (el) el.scrollTop = el.scrollHeight; }, [count, data?.typing]);
  const seen = useRef(0);
  useEffect(() => { if (count !== seen.current) { seen.current = count; sent(); } }, [count, sent]);

  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data) return <Loading />;
  const s = data.shopper, last = data.lines.at(-1);
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const text = body.trim();
    if (!text || busy) return;
    void run('send', async () => {
      const line = await api<Chat>(`/inbox/${id}`, 'POST', { body: text });
      setBody(''); set((d) => ({ ...d, lines: [...d.lines, line] })); setFast(12); did('answer');
    });
  };
  return (
    <>
      <section className="talk" aria-label={`Conversation with ${s.name}`}>
        <header><Link to="/app/inbox" className="icon-btn talk__back" aria-label="All conversations"><ArrowLeft size={20} /></Link><Look sku={s.last_sku} face /><div><h2><Link to={`/app/clients/${id}`}>{s.name}</Link></h2><p className="hint">{[s.city, s.size && `size ${s.size}`].filter(Boolean).join(', ')}</p></div></header>
        <div className="talk__lines" ref={lines} role="log" aria-live="polite">
          {data.lines.map((l, i) => (
            <div key={l.id} className="talk__line" data-dir={l.direction}>
              {(!i || day(data.lines[i - 1]!.at) !== day(l.at)) && <p className="talk__day">{dayName(l.at)}</p>}
              <div className="bubble"><p>{l.body}</p><small>{l.campaign ? `From “${l.campaign}”, ` : ''}{time.format(new Date(l.at))}</small></div>
            </div>
          ))}
          {data.typing && <div className="talk__line" data-dir="in"><div className="bubble bubble--typing" aria-label={`${s.name} is typing`}><i /><i /><i /></div></div>}
          {!count && <p className="hint">Nothing said yet. Start with something they bought.</p>}
        </div>
        <form onSubmit={submit}>
          {!body && !data.typing && last?.direction !== 'out' && <div className="talk__ideas">{ideas(last?.body, s).map((t) => <button type="button" key={t} onClick={() => { setBody(t); box.current?.focus(); }}>{t}</button>)}</div>}
          <div className="talk__box"><textarea ref={box} rows={1} value={body} maxLength={1000} aria-label={`Write to ${s.name}`} placeholder={`Write to ${s.name.split(' ')[0]}`} onChange={(e) => setBody(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} /><button className="talk__send" aria-label="Send" disabled={!body.trim() || busy === 'send'}><ArrowUp size={20} /></button></div>
          <p className="talk__note">Nobody real gets this. The client's replies are simulated.</p>
        </form>
      </section>
      <aside className="who">
        <Look sku={s.last_sku} quiet={fade(s.days_since_last_order)} />
        <Stage value={s.lifecycle} />
        <dl><div><dt>Spent</dt><dd className="num">{inr(s.total_spend)}</dd></div><div><dt>Orders</dt><dd className="num">{s.total_orders}</dd></div><div><dt>Last bought</dt><dd>{productName(s.last_sku) ?? 'Nothing yet'}{s.days_since_last_order !== null && <small>{plural(s.days_since_last_order, 'day')} ago</small>}</dd></div></dl>
        <Link className="btn" to={`/app/clients/${id}`}>Open their page</Link>
      </aside>
    </>
  );
}

export default function Inbox() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error, reload } = useApi<Thread[]>('/inbox');
  usePoll(reload, 5000);
  useEffect(() => { document.title = 'Inbox | Wear Theory'; }, []);
  // On a wide screen there is room for both, so open the first one.
  useEffect(() => { if (!id && data?.length && matchMedia('(min-width: 861px)').matches) navigate(`/app/inbox/${(data.find((t) => t.unread) ?? data[0]!).customer_id}`, { replace: true }); }, [id, data, navigate]);
  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data) return <Loading />;
  if (!data.length && !id) return <div className="page"><Empty title="No conversations yet"><p>When a client writes back to a campaign, it lands here. You can also write first from their page.</p><Link className="btn btn--lime" to="/app/clients">Choose a client</Link></Empty></div>;
  return (
    <div className="inbox" data-open={id ? true : undefined}>
      <section className="threads" aria-label="Conversations">
        <h1>Inbox</h1>
        <ul>{data.map((t) => (
          <li key={t.customer_id}><Link to={`/app/inbox/${t.customer_id}`} aria-current={t.customer_id === id ? 'page' : undefined} data-unread={t.unread || undefined}>
            <Look sku={t.last_sku} face /><div><b>{t.name}</b><small>{ago(t.at)}</small><p>{t.direction === 'out' && 'You: '}{t.body}</p></div>{t.unread > 0 && <i className="num">{t.unread}<span className="sr"> new</span></i>}
          </Link></li>
        ))}</ul>
      </section>
      {id ? <Talk key={id} id={id} sent={reload} /> : <p className="inbox__none hint">Choose a conversation.</p>}
    </div>
  );
}
