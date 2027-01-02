import { dealPatchSchema, dealSchema, taskPatchSchema, taskSchema } from '#shared';
import { Router } from 'express';
import { db } from '../db/index.ts';
import { id, one, parse } from '../lib/http.ts';
import { findShopper } from './shoppers.ts';

/** The clienteling board: one-to-one work such as styling, fittings and made-to-measure. */
export const dealsRouter = Router();
const DEAL = `select d.id, d.title, d.value::float8 as value, d.stage, d.position, d.customer_id, d.updated_at, c.name as shopper, c.city,
    (select sku from orders where customer_id = c.id order by order_date desc limit 1) as last_sku
  from deals d join customers c on c.id = d.customer_id where d.workspace_id = $1`;

dealsRouter.get('/', async (_req, res) => {
  res.json(await db.query(`${DEAL} order by d.position, d.created_at limit 500`, [res.locals.me.workspace_id]));
});
dealsRouter.post('/', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const b = parse(dealSchema, req.body);
  await findShopper(ws, b.customer_id);
  const [row] = await db.query(
    `insert into deals (workspace_id, customer_id, title, value, stage, position)
     values ($1, $2, $3, $4, $5, coalesce((select min(position) from deals where workspace_id = $1 and stage = $5), 0) - 1) returning id`,
    [ws, b.customer_id, b.title, b.value, b.stage]);
  res.status(201).json((await db.query(`${DEAL} and d.id = $2`, [ws, row!.id]))[0]);
});
dealsRouter.patch('/:id', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const b = parse(dealPatchSchema, req.body);
  const keys = (['title', 'value', 'stage', 'position'] as const).filter((k) => b[k] !== undefined);
  one(await db.query(
    `update deals set updated_at = now()${keys.map((k, i) => `, ${k} = $${i + 3}`).join('')} where workspace_id = $1 and id = $2 returning id`,
    [ws, id(req), ...keys.map((k) => b[k])]), 'Deal');
  res.json((await db.query(`${DEAL} and d.id = $2`, [ws, id(req)]))[0]);
});
dealsRouter.delete('/:id', async (req, res) => {
  one(await db.query('delete from deals where workspace_id = $1 and id = $2 returning id', [res.locals.me.workspace_id, id(req)]), 'Deal');
  res.status(204).end();
});

export const tasksRouter = Router();
const TASK = `select t.id, t.title, t.due_on, t.done_at, t.customer_id, c.name as shopper from tasks t left join customers c on c.id = t.customer_id where t.workspace_id = $1`;

tasksRouter.get('/', async (_req, res) => {
  res.json(await db.query(`${TASK} and (t.done_at is null or t.done_at > now() - interval '14 days') order by t.done_at desc nulls first, t.due_on nulls last, t.created_at limit 300`, [res.locals.me.workspace_id]));
});
tasksRouter.post('/', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const b = parse(taskSchema, req.body);
  if (b.customer_id) await findShopper(ws, b.customer_id);
  const [row] = await db.query('insert into tasks (workspace_id, customer_id, title, due_on) values ($1, $2, $3, $4) returning id', [ws, b.customer_id, b.title, b.due_on]);
  res.status(201).json((await db.query(`${TASK} and t.id = $2`, [ws, row!.id]))[0]);
});
tasksRouter.patch('/:id', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const { done } = parse(taskPatchSchema, req.body);
  one(await db.query('update tasks set done_at = case when $3 then coalesce(done_at, now()) end where workspace_id = $1 and id = $2 returning id', [ws, id(req), done]), 'Task');
  res.json((await db.query(`${TASK} and t.id = $2`, [ws, id(req)]))[0]);
});
tasksRouter.delete('/:id', async (req, res) => {
  one(await db.query('delete from tasks where workspace_id = $1 and id = $2 returning id', [res.locals.me.workspace_id, id(req)]), 'Task');
  res.status(204).end();
});
