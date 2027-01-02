import { replySchema } from '#shared';
import { Router } from 'express';
import { db } from '../db/index.ts';
import { id, parse } from '../lib/http.ts';
import { limit } from '../lib/rate.ts';
import { answer } from '../lib/simulate.ts';
import { findShopper } from './shoppers.ts';

export const inboxRouter = Router();

/** One row per client who has written in, newest first. */
inboxRouter.get('/', async (_req, res) => {
  res.json(await db.query(
    `select c.id as customer_id, c.name, c.city, s.last_sku, s.lifecycle, l.body, l.direction, l.at, u.n as unread
     from customers c
     join lateral (select body, direction, at from chats where customer_id = c.id and at <= now() order by at desc limit 1) l on true
     join lateral (select count(*) filter (where read_at is null)::int as n from chats where customer_id = c.id and direction = 'in' and at <= now()) u on true
     join customer_stats s on s.customer_id = c.id
     where c.workspace_id = $1 order by l.at desc limit 200`, [res.locals.me.workspace_id]));
});

/** The conversation, including the campaign message that someone replied to. */
inboxRouter.get('/:id', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const shopper = await findShopper(ws, id(req));
  const key = [ws, shopper.customer_id];
  await db.query(`update chats set read_at = now() where workspace_id = $1 and customer_id = $2 and direction = 'in' and read_at is null and at <= now()`, key);
  const lines = await db.query(
    `select id, direction, body, at, null as campaign from chats where workspace_id = $1 and customer_id = $2 and at <= now()
     union all
     select m.id, 'out', m.body, m.sent_at, k.name from messages m join campaigns k on k.id = m.campaign_id
     where m.workspace_id = $1 and m.customer_id = $2 and m.sent_at <= now() and exists (select 1 from chats h where h.campaign_id = m.campaign_id and h.customer_id = m.customer_id and h.at <= now())
     order by at limit 300`, key);
  const [typing] = await db.query(`select 1 from chats where workspace_id = $1 and customer_id = $2 and direction = 'in' and at > now() and at < now() + interval '20 seconds' limit 1`, key);
  res.json({ shopper, lines, typing: Boolean(typing) });
});

inboxRouter.post('/:id', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const { body } = parse(replySchema, req.body);
  await limit('reply', ws, 40, 1);
  const shopper = await findShopper(ws, id(req));
  const key = [ws, shopper.customer_id];
  const [line] = await db.query(`insert into chats (workspace_id, customer_id, direction, body) values ($1, $2, 'out', $3) returning id, direction, body, at`, [...key, body]);
  const [recent] = await db.query<{ n: number; waiting: number }>(
    `select count(*) filter (where direction = 'out' and at > now() - interval '15 minutes')::int as n, count(*) filter (where direction = 'in' and at > now())::int as waiting from chats where workspace_id = $1 and customer_id = $2`, key);
  const back = recent!.waiting ? null : answer(body, shopper.size, recent!.n - 1);
  if (back) await db.query(`insert into chats (workspace_id, customer_id, direction, body, at) values ($1, $2, 'in', $3, now() + make_interval(secs => $4))`, [...key, back.body, back.after]);
  res.status(201).json(line);
});
