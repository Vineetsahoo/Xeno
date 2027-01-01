import { campaignSchema, copySchema, rulesSchema, scheduleSchema } from '@wear-theory/shared';
import { Router } from 'express';
import { db } from '../db/index.ts';
import { env } from '../env.ts';
import { aiCopy } from '../lib/ai.ts';
import { sign } from '../lib/crypto.ts';
import { publish } from '../lib/events.ts';
import { HttpError, id, one, parse } from '../lib/http.ts';
import { aiLimit, countAudience, recipients } from './segments.ts';

const STATS = `select campaign_id, count(*)::int as total,
  count(*) filter (where status = 'queued')::int as queued,
  count(*) filter (where status = 'failed')::int as failed,
  count(sent_at)::int as sent, count(delivered_at)::int as delivered, count(opened_at)::int as opened, count(clicked_at)::int as clicked
  from communications where workspace_id = $1 group by campaign_id`;
const SELECT = `select c.id, c.name, c.channel, c.message_template, c.status, c.goal, c.created_at, c.sent_at, c.scheduled_at, c.segment_id,
  s.name as segment, coalesce(x.total, 0) as total, coalesce(x.queued, 0) as queued, coalesce(x.failed, 0) as failed,
  coalesce(x.sent, 0) as sent, coalesce(x.delivered, 0) as delivered, coalesce(x.opened, 0) as opened, coalesce(x.clicked, 0) as clicked
  from campaigns c left join segments s on s.id = c.segment_id left join (${STATS}) x on x.campaign_id = c.id`;

const findCampaign = async (ws: string, campaignId: string) =>
  one(await db.query(`${SELECT} where c.workspace_id = $1 and c.id = $2`, [ws, campaignId]), 'Campaign');

export const campaignsRouter = Router();

campaignsRouter.get('/', async (_req, res) => {
  res.json(await db.query(`${SELECT} where c.workspace_id = $1 order by c.created_at desc limit 200`, [res.locals.me.workspace_id]));
});

campaignsRouter.post('/copy', aiLimit, async (req, res) => {
  const b = parse(copySchema, req.body);
  res.json(await aiCopy(b.goal, b.channel, res.locals.me.workspace));
});

async function assertSegment(ws: string, segmentId: string) {
  one(await db.query('select id from segments where workspace_id = $1 and id = $2', [ws, segmentId]), 'Segment');
}

campaignsRouter.post('/', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const b = parse(campaignSchema, req.body);
  await assertSegment(ws, b.segment_id);
  const [row] = await db.query(
    'insert into campaigns (workspace_id, name, segment_id, channel, message_template) values ($1, $2, $3, $4, $5) returning id',
    [ws, b.name, b.segment_id, b.channel, b.message_template]);
  res.status(201).json(await findCampaign(ws, row!.id));
});

campaignsRouter.get('/:id', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const campaign = await findCampaign(ws, id(req));
  const messages = await db.query(
    `select m.id, m.status, m.message, m.failure_reason, m.customer_id, p.name as shopper,
            coalesce(m.failed_at, m.clicked_at, m.opened_at, m.delivered_at, m.sent_at, m.created_at) as at
     from communications m join customers p on p.id = m.customer_id
     where m.workspace_id = $1 and m.campaign_id = $2 order by at desc limit 500`, [ws, campaign.id]);
  let audience = null;
  if (campaign.segment_id && ['draft', 'scheduled'].includes(campaign.status)) {
    const [s] = await db.query('select rules from segments where workspace_id = $1 and id = $2', [ws, campaign.segment_id]);
    const rules = rulesSchema.safeParse(s?.rules);
    if (rules.success) audience = await countAudience(ws, rules.data);
  }
  res.json({ campaign, messages, audience });
});

campaignsRouter.put('/:id', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const b = parse(campaignSchema, req.body);
  await assertSegment(ws, b.segment_id);
  const rows = await db.query(
    `update campaigns set name = $3, segment_id = $4, channel = $5, message_template = $6 where workspace_id = $1 and id = $2 and status in ('draft', 'scheduled') returning id`,
    [ws, id(req), b.name, b.segment_id, b.channel, b.message_template]);
  if (!rows.length) { await findCampaign(ws, id(req)); throw new HttpError(409, 'This campaign has already gone out, so it can no longer be edited'); }
  res.json(await findCampaign(ws, id(req)));
});

campaignsRouter.delete('/:id', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const rows = await db.query(`delete from campaigns where workspace_id = $1 and id = $2 and status <> 'sending' returning id`, [ws, id(req)]);
  if (!rows.length) { await findCampaign(ws, id(req)); throw new HttpError(409, 'Wait for this campaign to finish sending before deleting it'); }
  res.status(204).end();
});

campaignsRouter.post('/:id/schedule', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const { at } = parse(scheduleSchema, req.body);
  const wait = Date.parse(at) - Date.now();
  if (wait < 0) throw new HttpError(400, 'Choose a time in the future');
  if (wait > 366 * 86_400_000) throw new HttpError(400, 'Choose a time within the next year');
  const rows = await db.query(
    `update campaigns set status = 'scheduled', scheduled_at = $3 where workspace_id = $1 and id = $2 and status in ('draft', 'scheduled') and segment_id is not null returning id`, [ws, id(req), at]);
  if (!rows.length) { await findCampaign(ws, id(req)); throw new HttpError(409, 'Only a draft with a segment can be scheduled'); }
  res.json(await findCampaign(ws, id(req)));
});
campaignsRouter.post('/:id/unschedule', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  await db.query(`update campaigns set status = 'draft', scheduled_at = null where workspace_id = $1 and id = $2 and status = 'scheduled'`, [ws, id(req)]);
  res.json(await findCampaign(ws, id(req)));
});

campaignsRouter.post('/:id/send', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  await findCampaign(ws, id(req));
  res.json({ recipients: await sendCampaign(ws, id(req)) });
});

/**
 * Sends a campaign exactly once:
 *  1. Claim it. The status check and the change are one statement, so a double
 *     click, or a click racing the scheduler, leaves one winner.
 *  2. Write a row per recipient before anything leaves, in the same transaction.
 *  3. Hand the rows to the channel service, which reports back to /api/receipts.
 */
export async function sendCampaign(ws: string, campaignId: string): Promise<number> {
  const queued = await db.tx(async (tx) => {
    const [c] = await tx.query(
      `update campaigns set status = 'sending', sent_at = now() where workspace_id = $1 and id = $2 and status in ('draft', 'scheduled') returning segment_id, channel, message_template`, [ws, campaignId]);
    if (!c) throw new HttpError(409, 'This campaign has already been sent');
    const [segment] = await tx.query('select rules from segments where workspace_id = $1 and id = $2', [ws, c.segment_id]);
    if (!segment) throw new HttpError(400, 'Choose a segment for this campaign first');
    const people = await recipients(tx, ws, parse(rulesSchema, segment.rules));
    if (!people.length) throw new HttpError(400, 'Nobody in this segment can be reached right now');
    const rows = people.map((p) => ({
      customer_id: p.customer_id,
      // A function replacement, so a "$&" in someone's name stays text.
      message: c.message_template.replace(/{{\s*name\s*}}/gi, () => p.name.split(' ')[0] || 'there'),
    }));
    return tx.query<{ id: string; channel: string; message: string }>(
      `insert into communications (workspace_id, campaign_id, customer_id, channel, message)
       select $1, $2, r.customer_id, $3, r.message from jsonb_to_recordset($4::jsonb) as r(customer_id uuid, message text)
       on conflict do nothing returning id, channel, message`, [ws, campaignId, c.channel, JSON.stringify(rows)]);
  });
  publish(ws, { type: 'campaign', campaignId, status: 'sending' });
  void dispatch(ws, campaignId, queued);
  return queued.length;
}

async function dispatch(ws: string, campaignId: string, queue: { id: string; channel: string; message: string }[]) {
  const pending = [...queue];
  const failed: string[] = [];
  const worker = async () => {
    for (let m = pending.shift(); m; m = pending.shift()) {
      const body = JSON.stringify({ communicationId: m.id, channel: m.channel, message: m.message });
      try {
        const res = await fetch(`${env.CHANNEL_SERVICE_URL}/send`, {
          method: 'POST', body, signal: AbortSignal.timeout(8_000),
          headers: { 'Content-Type': 'application/json', 'X-Signature': sign(body, env.CHANNEL_SECRET) },
        });
        if (!res.ok) throw new Error(`channel service responded ${res.status}`);
      } catch (err) {
        if (!failed.length) console.error('[send] could not reach the channel service:', (err as Error).message);
        failed.push(m.id);
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: 8 }, worker));
    if (failed.length) {
      await db.query(`update communications set status = 'failed', failed_at = now(), failure_reason = 'channel_unreachable' where workspace_id = $1 and id = any($2::uuid[]) and status = 'queued'`, [ws, failed]);
      await finishIfDone(ws, campaignId);
    }
  } catch (err) {
    console.error('[send]', err);
  }
}

/** A campaign is complete once nothing is waiting on the channel. */
export async function finishIfDone(ws: string, campaignId: string) {
  const done = await db.query(
    `update campaigns set status = 'completed' where workspace_id = $1 and id = $2 and status = 'sending'
       and not exists (select 1 from communications where campaign_id = $2 and status in ('queued', 'sent')) returning id`, [ws, campaignId]);
  if (done.length) publish(ws, { type: 'campaign', campaignId, status: 'completed' });
}
