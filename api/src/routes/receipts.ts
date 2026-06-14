import { Router } from 'express';
import { supabase } from '../db.js';
import type { CommunicationStatus, ReceiptPayload } from '../types.js';

export const receiptsRouter = Router();

const TIMESTAMP_FIELD: Record<CommunicationStatus, string | null> = {
  queued: null,
  sent: 'sent_at',
  delivered: 'delivered_at',
  opened: 'opened_at',
  clicked: 'clicked_at',
  failed: 'failed_at',
};

// Defines the "natural" progression of a communication. Used to ignore
// out-of-order callbacks that would otherwise move a communication
// backwards (e.g. a delayed "delivered" arriving after "opened").
const STATUS_RANK: Record<CommunicationStatus, number> = {
  queued: 0,
  sent: 1,
  delivered: 2,
  opened: 3,
  clicked: 4,
  failed: 99, // failure can happen at any stage and always wins
};

receiptsRouter.post('/', async (req, res) => {
  const { communicationId, event, timestamp, reason } = req.body as ReceiptPayload;

  const timestampField = TIMESTAMP_FIELD[event];
  if (!communicationId || !timestampField) {
    return res.status(400).json({ error: 'Invalid receipt payload' });
  }

  const { data: current, error: fetchError } = await supabase
    .from('communications')
    .select('status')
    .eq('id', communicationId)
    .single();

  if (fetchError || !current) {
    return res.status(404).json({ error: 'Communication not found' });
  }

  if (event !== 'failed' && STATUS_RANK[event] < STATUS_RANK[current.status as CommunicationStatus]) {
    // Stale/out-of-order event — communication is already further along.
    return res.status(200).json({ skipped: true, reason: 'stale event' });
  }

  const update: Record<string, unknown> = {
    status: event,
    [timestampField]: timestamp ?? new Date().toISOString(),
  };
  if (event === 'failed' && reason) update.failure_reason = reason;

  const { error } = await supabase.from('communications').update(update).eq('id', communicationId);
  if (error) return res.status(400).json({ error: error.message });

  res.status(204).send();
});
