import { campaignSchema, copySchema, rulesSchema, scheduleSchema, type Channel } from '#shared';
import { Router } from 'express';
import { db } from '../db/index.ts';
import { aiCopy } from '../lib/ai.ts';
import { HttpError, id, one, parse } from '../lib/http.ts';
import { journey } from '../lib/simulate.ts';
import { countAudience, draftLimit, recipients } from './segments.ts';

const SELECT = `select c.id, c.name, c.channel, c.message_template, c.created_at, c.sent_at, c.scheduled_at, c.segment_id, s.name as segment,
    case when c.status = 'sent' and x.in_flight > 0 then 'sending' else c.status end as status,
    coalesce(x.total, 0) as total, coalesce(x.failed, 0) as failed, coalesce(x.sent, 0) as sent, coalesce(x.delivered, 0) as delivered,
    coalesce(x.opened, 0) as opened, coalesce(x.clicked, 0) as clicked, coalesce(r.n, 0) as replies
  from campaigns c left join segments s on s.id = c.segment_id
  left join (select campaign_id, count(*)::int as total, count(*) filter (where in_flight)::int as in_flight, count(*) filter (where status = 'failed')::int as failed,
      count(*) filter (where was_sent)::int as sent, count(*) filter (where was_delivered)::int as delivered,
      count(*) filter (where was_opened)::int as opened, count(*) filter (where was_clicked)::int as clicked
    from deliveries where workspace_id = $1 group by campaign_id) x on x.campaign_id = c.id
  left join (select campaign_id, count(distinct customer_id)::int as n from chats where workspace_id = $1 and direction = 'in' and at <= now() group by campaign_id) r on r.campaign_id = c.id`;

const findCampaign = async (ws: string, campaignId: string) =>
  one(await db.query(`${SELECT} where c.workspace_id = $1 and c.id = $2`, [ws, campaignId]), 'Campaign');

/**
 * Sends whatever has come due, as of its due time. Called when someone looks, so
 * nothing has to run in the background: a campaign set for 9:00 and first looked at
 * at 9:30 shows half an hour of results.
 */
export async function sendDue(ws: string) {
  const due = await db.query<{ id: string }>(`select id from campaigns where workspace_id = $1 and status = 'scheduled' and scheduled_at <= now() order by scheduled_at limit 20`, [ws]);
  for (const c of due) {
    try {
      await sendCampaign(ws, c.id);
    } catch (err) {
      if (!(err instanceof HttpError)) throw err;
      // Nobody to send to. Hand it back as a draft.
      await db.query(`update campaigns set status = 'draft', scheduled_at = null where workspace_id = $1 and id = $2 and status = 'scheduled'`, [ws, c.id]);
    }
  }
}

/**
 * Sends a campaign exactly once. The status check and the change are one statement,
 * so two clicks, or a click and a schedule, leave one winner. Every message is saved
 * in the same transaction, and a unique index allows one per client.
 */
async function sendCampaign(ws: string, campaignId: string): Promise<number> {
  return db.tx(async (tx) => {
    const [c] = await tx.query<{ segment_id: string | null; channel: Channel; message_template: string; start: Date }>(
      `update campaigns set status = 'sent', sent_at = case when status = 'scheduled' then least(scheduled_at, now()) else now() end
       where workspace_id = $1 and id = $2 and status in ('draft', 'scheduled') returning segment_id, channel, message_template, sent_at as start`, [ws, campaignId]);
    if (!c) throw new HttpError(409, 'This campaign has already been sent');
    const [segment] = await tx.query('select rules from segments where workspace_id = $1 and id = $2', [ws, c.segment_id]);
    if (!segment) throw new HttpError(400, 'Choose an audience for this campaign first');
    const people = await recipients(tx, ws, parse(rulesSchema, segment.rules));
    if (!people.length) throw new HttpError(400, 'Nobody in this audience can be reached right now');
    const start = new Date(c.start).getTime();
    const rows = people.map((p) => {
      const { reply, ...plan } = journey(c.channel, start);
      // A function replacement, so a "$&" in someone's name stays text.
      return { customer_id: p.customer_id, body: c.message_template.replace(/{{\s*name\s*}}/gi, () => p.name.split(' ')[0] || 'there'), ...plan, reply: reply?.body, reply_at: reply?.at };
    });
    const json = JSON.stringify(rows);
    await tx.query(
      `insert into messages (workspace_id, campaign_id, customer_id, channel, body, created_at, sent_at, delivered_at, opened_at, clicked_at, failed_at, failure_reason)
       select $1, $2, r.customer_id, $3, r.body, $5, r.sent_at, r.delivered_at, r.opened_at, r.clicked_at, r.failed_at, r.failure_reason
       from jsonb_to_recordset($4::jsonb) as r(customer_id uuid, body text, sent_at timestamptz, delivered_at timestamptz, opened_at timestamptz, clicked_at timestamptz, failed_at timestamptz, failure_reason text)`,
      [ws, campaignId, c.channel, json, c.start]);
    await tx.query(
      `insert into chats (workspace_id, customer_id, campaign_id, direction, body, at)
       select $1, r.customer_id, $2, 'in', r.reply, r.reply_at from jsonb_to_recordset($3::jsonb) as r(customer_id uuid, reply text, reply_at timestamptz) where r.reply is not null`,
      [ws, campaignId, json]);
    return rows.length;
  });
}

export const campaignsRouter = Router();

campaignsRouter.get('/', async (_req, res) => {
  const ws = res.locals.me.workspace_id;
  await sendDue(ws);
  res.json(await db.query(`${SELECT} where c.workspace_id = $1 order by c.created_at desc limit 200`, [ws]));
});

campaignsRouter.post('/copy', async (req, res) => {
  const { me } = res.locals;
  const b = parse(copySchema, req.body);
  await draftLimit(me.workspace_id);
  res.json(await aiCopy(b.goal, b.channel, me.workspace));
});

async function assertSegment(ws: string, segmentId: string) {
  one(await db.query('select id from segments where workspace_id = $1 and id = $2', [ws, segmentId]), 'Audience');
}

campaignsRouter.post('/', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const b = parse(campaignSchema, req.body);
  await assertSegment(ws, b.segment_id);
  const [row] = await db.query(
    'insert into campaigns (workspace_id, name, segment_id, channel, message_template) values ($1, $2, $3, $4, $5) returning id', [ws, b.name, b.segment_id, b.channel, b.message_template]);
  res.status(201).json(await findCampaign(ws, row!.id));
});

campaignsRouter.get('/:id', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  await sendDue(ws);
  const campaign = await findCampaign(ws, id(req));
  const messages = await db.query(
    `select m.id, m.status, m.failure_reason, m.customer_id, p.name as shopper, m.at,
       (select sku from orders where customer_id = m.customer_id order by order_date desc limit 1) as last_sku,
       (select body from chats where campaign_id = m.campaign_id and customer_id = m.customer_id and direction = 'in' and at <= now() order by at limit 1) as reply
     from deliveries m join customers p on p.id = m.customer_id where m.workspace_id = $1 and m.campaign_id = $2 order by m.at desc, p.name limit 500`, [ws, campaign.id]);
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
  const campaign = await findCampaign(ws, id(req));
  if (!rows.length) throw new HttpError(409, 'This campaign has already gone out, so it can no longer be edited');
  res.json(campaign);
});

campaignsRouter.delete('/:id', async (req, res) => {
  one(await db.query('delete from campaigns where workspace_id = $1 and id = $2 returning id', [res.locals.me.workspace_id, id(req)]), 'Campaign');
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
  const campaign = await findCampaign(ws, id(req));
  if (!rows.length) throw new HttpError(409, 'Only a draft with an audience can be scheduled');
  res.json(campaign);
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
