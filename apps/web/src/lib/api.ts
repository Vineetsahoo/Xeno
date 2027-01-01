import type { Archetype, CampaignStatus, Channel, CommStatus, DealStage, SegmentRules, Shopper } from '@wear-theory/shared';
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

/* What the API returns. */
export interface Me { name: string; email: string; workspace: string; is_demo: boolean; ai: boolean }
export interface Segment { id: string; name: string; description: string | null; rules: SegmentRules; created_at: string; size: number | null }
export interface Preview { n: number; reachable: number; spend: number; shoppers: Shopper[] }
export interface Campaign {
  id: string; name: string; channel: Channel; message_template: string; status: CampaignStatus; goal: string | null; created_at: string;
  sent_at: string | null; scheduled_at: string | null; segment_id: string | null; segment: string | null;
  total: number; queued: number; failed: number; sent: number; delivered: number; opened: number; clicked: number;
}
export interface Message { id: string; status: CommStatus; message: string; failure_reason: string | null; customer_id: string; shopper: string; at: string }
export interface Task { id: string; title: string; due_on: string | null; done_at: string | null; customer_id: string | null; shopper: string | null }
export interface Deal { id: string; title: string; value: number; stage: DealStage; position: number; customer_id: string; shopper: string; city: string | null; updated_at: string }
export interface Signed extends Archetype { customer_id: string; name: string; city: string | null; total_spend: number; days_since_last_order: number | null }
export type LiveEvent =
  | { type: 'message'; campaignId: string; commId: string; status: CommStatus; shopper: string; channel: Channel; at: string }
  | { type: 'campaign'; campaignId: string; status: CampaignStatus };
