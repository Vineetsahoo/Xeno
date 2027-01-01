import { launchSchema, planSchema } from '@wear-theory/shared';
import { Router } from 'express';
import { db } from '../db/index.ts';
import { aiDrop } from '../lib/ai.ts';
import { parse } from '../lib/http.ts';
import { aiLimit, countAudience } from './segments.ts';

export const dropsRouter = Router();

dropsRouter.post('/plan', aiLimit, async (req, res) => {
  const b = parse(planSchema, req.body);
  const plan = await aiDrop(b.collection, b.vibe, res.locals.me.workspace);
  const waves = await Promise.all(plan.waves.map(async (w) => ({ ...w, audience: (await countAudience(res.locals.me.workspace_id, w.rules)).reachable })));
  res.json({ ...plan, waves });
});

/** Turns a plan into segments and draft campaigns. Nothing is sent. */
dropsRouter.post('/', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const b = parse(launchSchema, req.body);
  const ids = await db.tx(async (tx) => {
    const out: string[] = [];
    for (const [i, w] of b.waves.entries()) {
      const [s] = await tx.query('insert into segments (workspace_id, name, description, rules) values ($1, $2, $3, $4::jsonb) returning id',
        [ws, `${b.collection}: ${w.label}`, w.segment, JSON.stringify(w.rules)]);
      const [c] = await tx.query(
        'insert into campaigns (workspace_id, name, segment_id, channel, message_template, goal) values ($1, $2, $3, $4, $5, $6) returning id',
        [ws, `${b.collection}, wave ${i + 1}: ${w.label}`, s!.id, w.channel, w.message, w.rationale || null]);
      out.push(c!.id);
    }
    return out;
  });
  res.status(201).json({ campaigns: ids });
});
