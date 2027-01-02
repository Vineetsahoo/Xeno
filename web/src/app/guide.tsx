import { ArrowUpRight, Check, ChevronDown } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { useSession } from '../lib/session.tsx';

const STEPS = [
  { id: 'answer', title: 'Answer a client', text: 'Four people are waiting. Write back and they reply.', to: '/app/inbox' },
  { id: 'client', title: 'Open someone', text: 'See what they own, said and promised.', to: '/app/clients' },
  { id: 'deal', title: 'Move some work along', text: 'Drag a card from Styling to Fitting.', to: '/app/pipeline' },
  { id: 'audience', title: 'Find an audience', text: 'Ask for it in a sentence.', to: '/app/audiences' },
  { id: 'send', title: 'Send a campaign', text: 'Open the draft, hold the button, watch them come back.', to: '/app/campaigns' },
] as const;
export type StepId = (typeof STEPS)[number]['id'];

const KEY = 'wt-guide';
interface State { who: string; done: StepId[]; hidden: boolean }
const read = (): State => { try { return { who: '', done: [], hidden: false, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { who: '', done: [], hidden: false }; } };
let state = read();
const watchers = new Set<() => void>();
function write(next: State) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: lasts for this visit */ }
  watchers.forEach((f) => f());
}
const subscribe = (f: () => void) => { watchers.add(f); return () => void watchers.delete(f); };

/** Called by a screen when its step has really happened. */
export function did(step: StepId) { if (!state.done.includes(step)) write({ ...state, done: [...state.done, step] }); }
export const showGuide = () => write({ ...state, hidden: false, done: [] });

/** Five things to try. Each one ticks itself off when you do it. */
export function Guide() {
  const { me } = useSession();
  const s = useSyncExternalStore(subscribe, () => state);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (me && state.who !== me.email) write({ who: me.email, done: [], hidden: false }); }, [me]);
  if (s.hidden) return null;
  const next = STEPS.find((x) => !s.done.includes(x.id));
  return (
    <aside className="guide" aria-label="Things to try">
      <button className="guide__head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>{!next ? "That's the whole loop" : open ? 'Five things to try' : <><small>Try this</small>{next.title}</>}</span>
        <span className="guide__bars" aria-label={`${s.done.length} of ${STEPS.length} done`}>{STEPS.map((x, i) => <i key={x.id} data-on={i < s.done.length || undefined} />)}</span>
        <ChevronDown size={16} />
      </button>
      {open && (
        <>
          <ol>{STEPS.map((x) => {
            const done = s.done.includes(x.id);
            return (
              <li key={x.id} data-done={done || undefined} data-next={x === next || undefined}>
                <Link to={x.to}><i aria-hidden="true">{done && <Check size={13} strokeWidth={3} />}</i><span><b>{x.title}</b>{x === next && <small>{x.text}</small>}</span>{x === next && <ArrowUpRight size={16} aria-hidden="true" />}<em className="sr">{done ? 'Done' : ''}</em></Link>
              </li>
            );
          })}</ol>
          <button className="guide__hide" onClick={() => write({ ...state, hidden: true })}>{next ? 'Hide this' : 'Close'}</button>
        </>
      )}
    </aside>
  );
}
