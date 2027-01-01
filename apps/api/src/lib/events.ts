import { EventEmitter } from 'node:events';
import type { CommStatus } from '@wear-theory/shared';

/** Pushed to every open tab in a workspace over server-sent events. */
export type LiveEvent =
  | { type: 'message'; campaignId: string; commId: string; status: CommStatus; shopper: string; channel: string; at: string }
  | { type: 'campaign'; campaignId: string; status: string };

// In-process, which suits a single API instance. Use Postgres LISTEN/NOTIFY to run several.
const bus = new EventEmitter().setMaxListeners(0);

export const publish = (workspaceId: string, e: LiveEvent) => void bus.emit(workspaceId, e);
export function subscribe(workspaceId: string, fn: (e: LiveEvent) => void) {
  bus.on(workspaceId, fn);
  return () => void bus.off(workspaceId, fn);
}
