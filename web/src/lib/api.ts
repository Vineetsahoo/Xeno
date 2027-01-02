import type { Archetype, CampaignStatus, Channel, CommStatus, DealStage, Lifecycle, SegmentRules, Shopper } from '#shared';
import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export async function api<T = void>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method, signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    if (res.status === 401 && !path.startsWith('/auth')) window.dispatchEvent(new Event('wt:signed-out'));
    throw new ApiError(res.status, json?.error ?? 'The server is not responding properly. Try again in a moment.');
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Loads a path and keeps the previous data on screen while it refreshes. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ data?: T; error?: string; path: string | null }>({ path });
  const abort = useRef<AbortController>(null);
  const load = useCallback(async () => {
    if (!path) return;
    abort.current?.abort();
    const control = (abort.current = new AbortController());
    try {
      const data = await api<T>(path, 'GET', undefined, control.signal);
      if (!control.signal.aborted) setState({ data, path });
    } catch (err) {
      if (!control.signal.aborted) setState((s) => ({ ...s, error: (err as Error).message, path }));
    }
  }, [path]);
  useEffect(() => {
    void load();
    return () => abort.current?.abort();
  }, [load]);
  const set = useCallback((fn: (d: T) => T) => setState((s) => (s.data === undefined ? s : { ...s, data: fn(s.data) })), []);
  return { data: state.data, error: state.error, fresh: state.path === path, reload: load, set };
}

let touched = Date.now();
for (const e of ['pointerdown', 'pointermove', 'keydown', 'scroll']) addEventListener(e, () => { touched = Date.now(); }, { passive: true, capture: true });

/**
 * Calls `fn` every `ms` while `on` is true and the tab is in front. It rests after five
 * minutes without a touch, so a forgotten tab doesn't keep the database awake.
 */
export function usePoll(fn: () => unknown, ms: number, on = true) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    if (!on) return;
    const tick = () => { if (!document.hidden && Date.now() - touched < 300_000) void latest.current(); };
    const t = setInterval(tick, ms);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [ms, on]);
}

/* What the API returns. */
export interface Me { name: string; email: string; workspace: string; is_demo: boolean; ai: boolean }
export interface Segment { id: string; name: string; description: string | null; rules: SegmentRules; created_at: string; size: number | null }
export interface Preview { n: number; reachable: number; spend: number; shoppers: Shopper[] }
export interface Campaign {
  id: string; name: string; channel: Channel; message_template: string; status: CampaignStatus; created_at: string;
  sent_at: string | null; scheduled_at: string | null; segment_id: string | null; segment: string | null;
  total: number; failed: number; sent: number; delivered: number; opened: number; clicked: number; replies: number;
}
export interface Message { id: string; status: CommStatus; failure_reason: string | null; customer_id: string; shopper: string; last_sku: string | null; at: string; reply: string | null }
export interface Task { id: string; title: string; due_on: string | null; done_at: string | null; customer_id: string | null; shopper: string | null }
export interface Deal { id: string; title: string; value: number; stage: DealStage; position: number; customer_id: string; shopper: string; last_sku: string | null; city: string | null; updated_at: string }
export interface Signed extends Archetype { customer_id: string; name: string; city: string | null; total_spend: number; last_sku: string | null }
export interface Chat { id: string; direction: 'in' | 'out'; body: string; at: string; campaign?: string | null }
export interface Thread { customer_id: string; name: string; city: string | null; last_sku: string | null; lifecycle: Lifecycle; body: string; direction: 'in' | 'out'; at: string; unread: number }
