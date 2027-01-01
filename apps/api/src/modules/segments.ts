import { promptSchema, rulesSchema, segmentSchema, type SegmentRules, type Shopper } from '@wear-theory/shared';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { db, type Db } from '../db/index.ts';
import { aiAudience } from '../lib/ai.ts';
import { id, one, parse } from '../lib/http.ts';
import { segmentSql } from '../lib/segment-sql.ts';
import { COLUMNS } from './shoppers.ts';

/** Model calls cost money, so each workspace gets a budget. */
export const aiLimit = rateLimit({
  windowMs: 60_000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false,
  keyGenerator: (_req, res) => res.locals.me.workspace_id,
  handler: (_req, res) => void res.status(429).json({ error: 'That is a lot of drafts in one minute. Give it a moment.' }),
});

export async function countAudience(workspaceId: string, rules: SegmentRules) {
  const params: unknown[] = [workspaceId];
  const [r] = await db.query<{ n: number; reachable: number; spend: number }>(
    `select count(*)::int as n, count(*) filter (where not opted_out)::int as reachable, coalesce(sum(total_spend), 0)::float8 as spend
     from customer_stats where workspace_id = $1 and ${segmentSql(rules, params)}`, params);
  return r!;
}

/** Who a campaign would actually go to. Shoppers who opted out are never included. */
export function recipients(tx: Db, workspaceId: string, rules: SegmentRules) {
  const params: unknown[] = [workspaceId];
  return tx.query<Pick<Shopper, 'customer_id' | 'name'>>(
    `select customer_id, name from customer_stats where workspace_id = $1 and not opted_out and ${segmentSql(rules, params)}`, params);
}

async function preview(workspaceId: string, rules: SegmentRules) {
  const params: unknown[] = [workspaceId];
  const where = segmentSql(rules, params);
  const shoppers = await db.query(`select ${COLUMNS} from customer_stats where workspace_id = $1 and ${where} order by total_spend desc limit 24`, params);
  return { ...(await countAudience(workspaceId, rules)), shoppers };
}

export const segmentsRouter = Router();

segmentsRouter.get('/', async (_req, res) => {
  const ws = res.locals.me.workspace_id;
  const rows = await db.query('select id, name, description, rules, created_at from segments where workspace_id = $1 order by created_at desc limit 200', [ws]);
  res.json(await Promise.all(rows.map(async (s) => {
    // Rules saved before validation existed might not parse. Show them, but as unusable.
    const rules = rulesSchema.safeParse(s.rules);
    return { ...s, size: rules.success ? (await countAudience(ws, rules.data)).n : null };
  })));
});

segmentsRouter.post('/preview', async (req, res) => {
  const { rules } = parse(z.object({ rules: rulesSchema }), req.body);
  res.json(await preview(res.locals.me.workspace_id, rules));
});

segmentsRouter.post('/read', aiLimit, async (req, res) => {
  const { prompt } = parse(promptSchema, req.body);
  const { rules, source } = await aiAudience(prompt);
  res.json({ rules, source, ...(await preview(res.locals.me.workspace_id, rules)) });
});

segmentsRouter.post('/', async (req, res) => {
  const b = parse(segmentSchema, req.body);
  const [row] = await db.query(
    'insert into segments (workspace_id, name, description, rules) values ($1, $2, $3, $4::jsonb) returning id, name, description, rules, created_at',
    [res.locals.me.workspace_id, b.name, b.description, JSON.stringify(b.rules)]);
  res.status(201).json(row);
});
segmentsRouter.put('/:id', async (req, res) => {
  const b = parse(segmentSchema, req.body);
  res.json(one(await db.query(
    'update segments set name = $3, description = $4, rules = $5::jsonb where workspace_id = $1 and id = $2 returning id, name, description, rules, created_at',
    [res.locals.me.workspace_id, id(req), b.name, b.description, JSON.stringify(b.rules)]), 'Segment'));
});
segmentsRouter.delete('/:id', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  await db.tx(async (tx) => {
    one(await tx.query('delete from segments where workspace_id = $1 and id = $2 returning id', [ws, id(req)]), 'Segment');
    // With nobody to send to, anything still waiting goes back to being a draft.
    await tx.query(`update campaigns set status = 'draft', scheduled_at = null where workspace_id = $1 and segment_id is null and status = 'scheduled'`, [ws]);
  });
  res.status(204).end();
});
