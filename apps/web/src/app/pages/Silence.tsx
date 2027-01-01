import type { Shopper, SilenceInsight, Source } from '@wear-theory/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { api, useApi } from '../../lib/api.ts';
import { inr, plural } from '../../lib/format.ts';
import { Empty, Loading, Problem, useAction, useToast } from '../../ui/index.tsx';
import LatticeLoader from '../../ui/react-bits/LatticeLoader/LatticeLoader.tsx';
import { Page } from '../parts.tsx';

type Quiet = Shopper & { messages_sent: number };
/** 4 bars within 30 days, down to none after 180. */
const signal = (d: number | null) => (d === null ? 0 : d < 30 ? 4 : d < 60 ? 3 : d < 90 ? 2 : d < 180 ? 1 : 0);
const Bars = ({ days }: { days: number | null }) => <span className="bars" role="img" aria-label={`Signal ${signal(days)} of 4`}>{[1, 2, 3, 4].map((n) => <i key={n} data-on={n <= signal(days) || undefined} />)}</span>;

export default function Silence() {
  const { data, error, reload } = useApi<Quiet[]>('/silence');
  const { busy, run } = useAction();
  const say = useToast();
  const [open, setOpen] = useState<string | null>(null);
  const [read, setRead] = useState<Record<string, SilenceInsight & { source: Source }>>({});
  const [limit, setLimit] = useState(20);
  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data) return <Loading label="Listening" />;
  const ignored = data.filter((s) => s.messages_sent > 0).length;
  const toggle = (id: string) => {
    if (open === id) return setOpen(null);
    setOpen(id);
    if (!read[id]) void run(id, async () => { const r = await api<SilenceInsight & { source: Source }>(`/silence/${id}`, 'POST'); setRead((x) => ({ ...x, [id]: r })); });
  };
  return (
    <Page title="Silence report" heading={`${plural(data.length, 'shopper')} you can't hear`} text={`They have never opened a campaign. You've written to ${ignored} of them; the rest haven't had a message yet.`}>
      {data.length ? (
        <><ul className="silence">{data.slice(0, limit).map((s) => {
          const r = read[s.customer_id], isOpen = open === s.customer_id;
          return (
            <li key={s.customer_id} data-open={isOpen || undefined}>
              <button className="silence__row" aria-expanded={isOpen} onClick={() => toggle(s.customer_id)}>
                <Bars days={s.days_since_last_order} /><b>{s.name}</b><span>{s.city}</span><span className="num">{inr(s.total_spend)}</span><span className="num">{s.days_since_last_order === null ? 'Never ordered' : `${s.days_since_last_order} days quiet`}</span>
              </button>
              {isOpen && (
                <div className="silence__read">
                  {!r ? (busy === s.customer_id ? <LatticeLoader label="Listening for a reason" pattern="ripple" color="var(--accent)" /> : <button className="btn" onClick={() => { setOpen(null); toggle(s.customer_id); }}>Try again</button>) : <>
                    <div><h3>Why they went quiet</h3><p>{r.theory}</p></div><div><h3>What might reach them</h3><p>{r.break_through}</p></div>
                    <blockquote>{r.draft_message.replace(/{{\s*name\s*}}/gi, s.name.split(' ')[0]!)}</blockquote>
                    <div className="row row--wrap"><button className="btn" onClick={() => void navigator.clipboard.writeText(r.draft_message.replace(/{{\s*name\s*}}/gi, s.name.split(' ')[0]!)).then(() => say('Message copied'), () => say("Couldn't copy. Select the text instead.", 'bad'))}>Copy message</button><Link className="btn btn--bare" to={`/app/shoppers/${s.customer_id}`}>Open {s.name.split(' ')[0]}'s page</Link><small className="hint">{r.source === 'ai' ? 'A guess by the language model.' : 'A guess from built-in rules.'}</small></div>
                  </>}
                </div>
              )}
            </li>
          );
        })}</ul>{data.length > limit && <button className="btn silence__more" onClick={() => setLimit(limit + 20)}>Show more</button>}</>
      ) : <Empty title="Everyone is listening"><p>Every shopper has opened at least one campaign.</p></Empty>}
    </Page>
  );
}
