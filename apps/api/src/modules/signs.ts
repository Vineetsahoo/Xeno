import type { Shopper } from '@wear-theory/shared';
import { Router } from 'express';
import { db } from '../db/index.ts';
import { aiSigns, aiSilence } from '../lib/ai.ts';
import { id } from '../lib/http.ts';
import { aiLimit } from './segments.ts';
import { COLUMNS, findShopper } from './shoppers.ts';

const BATCH = 12;

async function read(ws: string, shoppers: Shopper[]) {
  for (let i = 0; i < shoppers.length; i += BATCH) {
    const signs = await aiSigns(shoppers.slice(i, i + BATCH));
    await db.query(
      `insert into archetypes (workspace_id, customer_id, archetype_name, symbol, description, messaging_tip)
       select $1, r.customer_id, r.archetype_name, r.symbol, r.description, r.messaging_tip
       from jsonb_to_recordset($2::jsonb) as r(customer_id uuid, archetype_name text, symbol text, description text, messaging_tip text)
       on conflict (customer_id) do update set archetype_name = excluded.archetype_name, symbol = excluded.symbol,
         description = excluded.description, messaging_tip = excluded.messaging_tip, generated_at = now()`,
      [ws, JSON.stringify(signs)]);
  }
}

/** Shopper astrology: an archetype for everyone, from how they actually buy. */
export const signsRouter = Router();

signsRouter.get('/', async (_req, res) => {
  const ws = res.locals.me.workspace_id;
  res.json(await db.query(
    `select a.customer_id, a.archetype_name, a.symbol, a.description, a.messaging_tip, s.name, s.city, s.total_spend, s.days_since_last_order
     from archetypes a join customer_stats s on s.customer_id = a.customer_id where a.workspace_id = $1 order by s.total_spend desc limit 2000`, [ws]));
});

/** Reads up to 120 shoppers who have no sign yet. */
signsRouter.post('/', aiLimit, async (_req, res) => {
  const ws = res.locals.me.workspace_id;
  const missing = await db.query<Shopper>(
    `select ${COLUMNS} from customer_stats s where workspace_id = $1 and not exists (select 1 from archetypes a where a.customer_id = s.customer_id) order by total_spend desc limit 120`, [ws]);
  await read(ws, missing);
  res.json({ read: missing.length });
});

signsRouter.post('/:id', aiLimit, async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const shopper = await findShopper(ws, id(req));
  await read(ws, [shopper]);
  const [row] = await db.query('select customer_id, archetype_name, symbol, description, messaging_tip from archetypes where workspace_id = $1 and customer_id = $2', [ws, shopper.customer_id]);
  res.json(row);
});

/** The silence report: shoppers who have never opened anything. */
export const silenceRouter = Router();

silenceRouter.get('/', async (_req, res) => {
  res.json(await db.query(
    `select ${COLUMNS}, (select count(*)::int from communications m where m.customer_id = s.customer_id) as messages_sent
     from customer_stats s where workspace_id = $1
       and not exists (select 1 from communications m where m.customer_id = s.customer_id and m.opened_at is not null)
     order by days_since_last_order desc nulls first, total_spend desc limit 500`, [res.locals.me.workspace_id]));
});
silenceRouter.post('/:id', aiLimit, async (req, res) => {
  res.json(await aiSilence(await findShopper(res.locals.me.workspace_id, id(req)), res.locals.me.workspace));
});
