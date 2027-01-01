import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import type { LiveEvent } from '../lib/api.ts';

type Listener = (e: LiveEvent) => void;
const Context = createContext<Set<Listener>>(new Set());

/** One server-sent event stream for the whole app. */
export function LiveProvider({ children }: { children: ReactNode }) {
  const listeners = useRef(new Set<Listener>()).current;
  useEffect(() => {
    const source = new EventSource('/api/events');
    source.onmessage = (m) => { const e = JSON.parse(m.data) as LiveEvent; listeners.forEach((fn) => fn(e)); };
    return () => source.close();
  }, [listeners]);
  return <Context value={listeners}>{children}</Context>;
}
export function useLive(fn: Listener) {
  const listeners = useContext(Context);
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    const l: Listener = (e) => latest.current(e);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, [listeners]);
}
/** Collapses a burst of live events into one refresh. */
export function useLiveReload(reload: () => void, matches: (e: LiveEvent) => boolean) {
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  useLive((e) => {
    if (!matches(e) || timer.current) return;
    timer.current = window.setTimeout(() => { timer.current = 0; reload(); }, 600);
  });
}
