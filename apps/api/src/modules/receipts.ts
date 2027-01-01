import { receiptSchema, type CommStatus } from '@wear-theory/shared';
import express, { Router } from 'express';
import { db } from '../db/index.ts';
import { env } from '../env.ts';
import { verify } from '../lib/crypto.ts';
import { publish } from '../lib/events.ts';
import { HttpError, one, parse } from '../lib/http.ts';
import { finishIfDone } from './campaigns.ts';

const AT: Record<Exclude<CommStatus, 'queued'>, string> = {
  sent: 'sent_at', delivered: 'delivered_at', opened: 'opened_at', clicked: 'clicked_at', failed: 'failed_at',
};
const RANK = `array_position(array['queued','sent','delivered','opened','clicked'], `;

export const receiptsRouter = Router();

/**
 * Delivery reports from the channel service. The signature covers the raw body.
 * Events can arrive late, twice or out of order: a status only ever moves forward,
 * in a single UPDATE, so two reports landing together can't overwrite each other.
 */
receiptsRouter.post('/', express.text({ type: '*/*', limit: '4kb' }), async (req, res) => {
  const raw = typeof req.body === 'string' ? req.body : '';
  if (!verify(raw, req.get('x-signature'), env.CHANNEL_SECRET)) throw new HttpError(401, 'Bad signature');
  let json: unknown;
  try { json = JSON.parse(raw); } catch { throw new HttpError(400, 'The request body is not valid JSON'); }
  const r = parse(receiptSchema, json);

  const column = AT[r.event];
  const moves = r.event === 'failed' ? `m.status in ('queued', 'sent')` : `m.status <> 'failed' and ${RANK}$2::text) > ${RANK}m.status)`;
  const allowed = r.event === 'failed' ? `m.status in ('queued', 'sent')` : `m.status <> 'failed'`;
  const [row] = await db.query(
    `update communications m set
       status = case when ${moves} then $2::text else m.status end,
       ${column} = coalesce(m.${column}, $3::timestamptz),
       failure_reason = coalesce($4::text, m.failure_reason)
     from customers p where p.id = m.customer_id and m.id = $1 and ${allowed}
     returning m.workspace_id, m.campaign_id, m.status, m.channel, p.name`,
    [r.communicationId, r.event, r.timestamp, r.event === 'failed' ? (r.reason ?? 'unknown') : null]);

  if (!row) {
    one(await db.query('select 1 from communications where id = $1', [r.communicationId]), 'Message');
  } else {
    publish(row.workspace_id, { type: 'message', campaignId: row.campaign_id, commId: r.communicationId, status: row.status, shopper: row.name, channel: row.channel, at: r.timestamp });
    await finishIfDone(row.workspace_id, row.campaign_id);
  }
  res.status(204).end();
});
