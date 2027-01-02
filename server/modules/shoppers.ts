import { importSchema, PRODUCTS, noteSchema, orderSchema, shopperPatchSchema, shopperQuerySchema, shopperSchema, readSign, type Shopper } from '#shared';
import { Router } from 'express';
import { db } from '../db/index.ts';
import { HttpError, id, one, parse } from '../lib/http.ts';

export const COLUMNS = `customer_id, name, email, phone, city, size, tags, opted_out, created_at, total_spend, total_orders,
  avg_order_value, last_order_at, days_since_last_order, last_sku, lifecycle`;

const ORDER = {
  recent: 'created_at desc', spend: 'total_spend desc', orders: 'total_orders desc',
  quiet: 'days_since_last_order desc nulls last', name: 'lower(name)',
} as const;

export async function findShopper(workspaceId: string, customerId: string): Promise<Shopper> {
  return one(await db.query<Shopper>(`select ${COLUMNS} from customer_stats where workspace_id = $1 and customer_id = $2`, [workspaceId, customerId]), 'Client');
}

const duplicate = (err: any) => {
  if (err?.code === '23505') throw new HttpError(409, 'Another client already uses that email');
  throw err;
};

export const shoppersRouter = Router();

function filters(workspaceId: string, q: { q: string; city: string; lifecycle: string }) {
  const params: unknown[] = [workspaceId];
  const where = ['workspace_id = $1'];
  if (q.q) {
    params.push(`%${q.q.replace(/[\\%_]/g, '\\$&')}%`, q.q.toLowerCase());
    where.push(`(name ilike $${params.length - 1} or email ilike $${params.length - 1} or phone ilike $${params.length - 1} or $${params.length} = any(tags))`);
  }
  if (q.city) { params.push(q.city); where.push(`city = $${params.length}`); }
  if (q.lifecycle) { params.push(q.lifecycle); where.push(`lifecycle = $${params.length}`); }
  return { params, where: where.join(' and ') };
}

shoppersRouter.get('/', async (req, res) => {
  const q = parse(shopperQuerySchema, req.query);
  const { params, where } = filters(res.locals.me.workspace_id, q);
  const [count] = await db.query<{ n: number }>(`select count(*)::int as n from customer_stats where ${where}`, params);
  const rows = await db.query(
    `select ${COLUMNS} from customer_stats where ${where} order by ${ORDER[q.sort]}, customer_id limit $${params.length + 1} offset $${params.length + 2}`,
    [...params, q.size, (q.page - 1) * q.size],
  );
  res.json({ total: count!.n, rows });
});

shoppersRouter.get('/facets', async (_req, res) => {
  const ws = [res.locals.me.workspace_id];
  const cities = await db.query('select city, count(*)::int as n from customers where workspace_id = $1 and city is not null group by city order by n desc, city limit 100', ws);
  res.json({ cities });
});

shoppersRouter.get('/export.csv', async (req, res) => {
  const { params, where } = filters(res.locals.me.workspace_id, parse(shopperQuerySchema, req.query));
  const rows = await db.query<Shopper>(`select ${COLUMNS} from customer_stats where ${where} order by lower(name) limit 50000`, params);
  const cell = (v: unknown) => {
    let s = v == null ? '' : String(v);
    // A leading =, +, - or @ would run as a formula in Excel or Sheets.
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const line = (r: Shopper) => [r.name, r.email, r.phone, r.city, r.tags.join(' | '), r.lifecycle, r.total_orders, r.total_spend, r.days_since_last_order, r.opted_out ? 'yes' : 'no'].map(cell).join(',');
  res.type('text/csv').attachment('clients.csv');
  res.send(['name,email,phone,city,tags,stage,orders,lifetime_spend,days_since_last_order,opted_out', ...rows.map(line)].join('\r\n'));
});

shoppersRouter.post('/', async (req, res) => {
  const b = parse(shopperSchema, req.body);
  const [row] = await db
    .query('insert into customers (workspace_id, name, email, phone, city, tags, opted_out, size) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id',
      [res.locals.me.workspace_id, b.name, b.email, b.phone, b.city, b.tags, b.opted_out, b.size])
    .catch(duplicate);
  res.status(201).json(await findShopper(res.locals.me.workspace_id, row!.id));
});

shoppersRouter.post('/import', async (req, res) => {
  const { rows } = parse(importSchema, req.body);
  const unique = [...new Map(rows.map((r) => [r.email, r])).values()];
  const added = await db.query(
    `insert into customers (workspace_id, name, email, phone, city, size, tags, opted_out)
     select $1, r.name, r.email, r.phone, r.city, r.size, r.tags, r.opted_out
     from jsonb_to_recordset($2::jsonb) as r(name text, email text, phone text, city text, size text, tags text[], opted_out boolean)
     on conflict do nothing returning id`,
    [res.locals.me.workspace_id, JSON.stringify(unique)],
  );
  res.status(201).json({ added: added.length, skipped: rows.length - added.length });
});

shoppersRouter.get('/:id', async (req, res) => {
  const ws = res.locals.me.workspace_id;
  const shopper = await findShopper(ws, id(req));
  const key = [ws, shopper.customer_id];
  const orders = await db.query('select id, amount::float8 as amount, item, sku, order_date from orders where workspace_id = $1 and customer_id = $2 order by order_date desc limit 200', key);
  const messages = await db.query(
    `select m.id, m.channel, m.body, m.status, m.at, m.campaign_id, c.name as campaign
     from deliveries m join campaigns c on c.id = m.campaign_id where m.workspace_id = $1 and m.customer_id = $2 and m.was_sent order by m.at desc limit 100`, key);
  const notes = await db.query(
    'select id, body, created_at, author from notes where workspace_id = $1 and customer_id = $2 order by created_at desc limit 200', key);
  const tasks = await db.query('select id, title, due_on, done_at from tasks where workspace_id = $1 and customer_id = $2 order by done_at nulls first, due_on nulls last limit 100', key);
  const deals = await db.query('select id, title, value::float8 as value, stage from deals where workspace_id = $1 and customer_id = $2 order by updated_at desc limit 50', key);
  const chats = await db.query('select id, direction, body, at from chats where workspace_id = $1 and customer_id = $2 and at <= now() order by at desc limit 100', key);
  res.json({ shopper, orders, messages, notes, tasks, deals, chats, sign: readSign(shopper) });
});

const WRITABLE = ['name', 'email', 'phone', 'city', 'size', 'tags', 'opted_out'] as const;
shoppersRouter.patch('/:id', async (req, res) => {
  const ws = res.locals.me.workspace_id, customerId = id(req);
  const b = parse(shopperPatchSchema, req.body);
  const keys = WRITABLE.filter((k) => b[k] !== undefined);
  if (keys.length) {
    const rows = await db
      .query(`update customers set ${keys.map((k, i) => `${k} = $${i + 3}`).join(', ')} where workspace_id = $1 and id = $2 returning id`, [ws, customerId, ...keys.map((k) => b[k])])
      .catch(duplicate);
    one(rows, 'Client');
  }
  res.json(await findShopper(ws, customerId));
});

shoppersRouter.delete('/:id', async (req, res) => {
  one(await db.query('delete from customers where workspace_id = $1 and id = $2 returning id', [res.locals.me.workspace_id, id(req)]), 'Client');
  res.status(204).end();
});

// Inserting through customers means a shopper in another workspace simply isn't found.
shoppersRouter.post('/:id/orders', async (req, res) => {
  const { sku } = parse(orderSchema, req.body);
  const product = PRODUCTS.find((p) => p.sku === sku)!;
  one(await db.query(
    `insert into orders (workspace_id, customer_id, amount, item, sku) select workspace_id, id, $3, $4, $5 from customers where workspace_id = $1 and id = $2 returning id`,
    [res.locals.me.workspace_id, id(req), product.price, product.name, sku]), 'Client');
  res.status(204).end();
});

shoppersRouter.post('/:id/notes', async (req, res) => {
  const { me } = res.locals;
  const b = parse(noteSchema, req.body);
  const row = one(await db.query(
    `insert into notes (workspace_id, customer_id, author, body) select workspace_id, id, $3, $4 from customers where workspace_id = $1 and id = $2 returning id, body, created_at, author`,
    [me.workspace_id, id(req), me.name, b.body]), 'Client');
  res.status(201).json(row);
});
shoppersRouter.delete('/:id/notes/:noteId', async (req, res) => {
  one(await db.query('delete from notes where workspace_id = $1 and customer_id = $2 and id = $3 returning id', [res.locals.me.workspace_id, id(req), id(req, 'noteId')]), 'Note');
  res.status(204).end();
});
