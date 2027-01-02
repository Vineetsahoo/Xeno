import { DEAL_STAGES, DEAL_STAGE_LABEL, dealSchema, type DealStage, type Shopper } from '#shared';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { Plus, Trash2 } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, useApi, type Deal } from '../../lib/api.ts';
import { inr, inrShort } from '../../lib/format.ts';
import { Dialog, Field, Loading, Problem, useAction, useToast } from '../../ui/index.tsx';
import { Look } from '../../ui/Look.tsx';
import { did } from '../guide.tsx';
import { Page } from '../parts.tsx';

gsap.registerPlugin(Flip);

function NewDeal({ stage, done }: { stage: DealStage; done: (d: Deal) => void }) {
  const { data } = useApi<{ rows: Shopper[] }>('/shoppers?size=100&sort=name');
  const [v, setV] = useState({ title: '', customer_id: '', value: '' });
  const { busy, run } = useAction();
  const say = useToast();
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const r = dealSchema.safeParse({ ...v, value: Number(v.value) || 0, stage });
      if (!r.success) return say(r.error.issues[0]!.message, 'bad');
      void run('add', async () => done(await api<Deal>('/deals', 'POST', r.data)));
    }}>
      <Field label="What are you making for them" autoFocus maxLength={120} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} placeholder="Wedding guest looks" />
      <Field label="Client">{(id) => <select id={id} className="input" value={v.customer_id} onChange={(e) => setV({ ...v, customer_id: e.target.value })}><option value="">Choose a client</option>{data?.rows.map((s) => <option key={s.customer_id} value={s.customer_id}>{s.name}</option>)}</select>}</Field>
      <Field label="Worth, in ₹" type="number" min="0" inputMode="numeric" value={v.value} onChange={(e) => setV({ ...v, value: e.target.value })} />
      <div className="dialog__foot"><button className="btn btn--lime" disabled={!!busy}>Add to {DEAL_STAGE_LABEL[stage].toLowerCase()}</button></div>
    </form>
  );
}

export default function Pipeline() {
  const { data, error, reload, set } = useApi<Deal[]>('/deals');
  const { run } = useAction();
  const [adding, setAdding] = useState<DealStage | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<{ stage: DealStage; before: string | null } | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const before = useRef<Flip.FlipState>(null);

  useLayoutEffect(() => {
    if (!before.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const f = Flip.from(before.current, { targets: '.deal', duration: 0.32, ease: 'power3.out' });
    before.current = null;
    return () => void f.progress(1);
  }, [data]);

  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data) return <Loading />;
  const column = (s: DealStage) => data.filter((d) => d.stage === s).sort((a, b) => a.position - b.position);
  const move = (id: string, stage: DealStage, beforeId: string | null) => {
    const list = column(stage).filter((d) => d.id !== id);
    const i = beforeId ? list.findIndex((d) => d.id === beforeId) : list.length;
    if (beforeId === id || i < 0) return;
    const prev = list[i - 1]?.position, next = list[i]?.position;
    const position = prev === undefined ? (next ?? 1) - 1 : next === undefined ? prev + 1 : (prev + next) / 2;
    before.current = Flip.getState(board.current!.querySelectorAll('.deal'));
    set((l) => l.map((d) => (d.id === id ? { ...d, stage, position } : d)));
    void run(id, async () => { const d = await api<Deal>(`/deals/${id}`, 'PATCH', { stage, position }); did('deal'); return d; }).then((ok) => { if (ok === undefined) void reload(); });
  };
  const live = data.filter((d) => d.stage !== 'won' && d.stage !== 'lost');

  return (
    <Page title="Pipeline" text={`${inr(live.reduce((n, d) => n + d.value, 0))} in progress. Styling, fittings and made-to-measure, one client at a time.`} actions={<button className="btn btn--lime" onClick={() => setAdding('enquiry')}>Add work</button>}>
      <div className="board" ref={board}>
        {DEAL_STAGES.map((stage) => {
          const list = column(stage);
          return (
            <section key={stage} data-over={over?.stage === stage || undefined} aria-label={DEAL_STAGE_LABEL[stage]}
              onDragOver={(e) => { if (!drag) return; e.preventDefault(); if (e.target === e.currentTarget && over?.before !== null) setOver({ stage, before: null }); else if (over?.stage !== stage) setOver({ stage, before: null }); }}
              onDrop={(e) => { e.preventDefault(); if (drag) move(drag, stage, over?.stage === stage ? over.before : null); setDrag(null); setOver(null); }}>
              <header><h2>{DEAL_STAGE_LABEL[stage]}</h2><span className="num">{list.length ? inrShort(list.reduce((n, d) => n + d.value, 0)) : ''}</span><button className="icon-btn" aria-label={`Add to ${DEAL_STAGE_LABEL[stage]}`} onClick={() => setAdding(stage)}><Plus size={17} /></button></header>
              {list.map((d) => (
                <article key={d.id} className="deal" data-flip-id={d.id} draggable data-drag={drag === d.id || undefined} data-before={(over?.before === d.id && drag !== d.id) || undefined}
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', d.title); setDrag(d.id); }} onDragEnd={() => { setDrag(null); setOver(null); }}
                  onDragOver={(e) => { if (!drag) return; e.preventDefault(); e.stopPropagation(); const b = e.currentTarget.getBoundingClientRect(); const after = e.clientY > b.top + b.height / 2; const target = after ? list[list.indexOf(d) + 1]?.id ?? null : d.id; if (over?.stage !== stage || over.before !== target) setOver({ stage, before: target }); }}>
                  <Look sku={d.last_sku} />
                  <h3>{d.title}</h3>
                  <p><Link to={`/app/clients/${d.customer_id}`} draggable={false}>{d.shopper}</Link><span className="num">{inr(d.value)}</span></p>
                  <div className="row row--end">
                    <select aria-label={`Move ${d.title}`} value={d.stage} onChange={(e) => move(d.id, e.target.value as DealStage, null)}>{DEAL_STAGES.map((s) => <option key={s} value={s}>{DEAL_STAGE_LABEL[s]}</option>)}</select>
                    <button className="icon-btn" aria-label={`Remove ${d.title}`} onClick={() => void run(d.id, async () => { await api(`/deals/${d.id}`, 'DELETE'); set((l) => l.filter((x) => x.id !== d.id)); }, 'Removed from the pipeline')}><Trash2 size={15} /></button>
                  </div>
                </article>
              ))}
              {!list.length && <p className="board__empty">{drag ? 'Drop it here' : 'Nothing here'}</p>}
            </section>
          );
        })}
      </div>
      <Dialog open={!!adding} onClose={() => setAdding(null)} title="Add work">{adding && <NewDeal stage={adding} done={(d) => { setAdding(null); set((l) => [...l, d]); }} />}</Dialog>
    </Page>
  );
}
