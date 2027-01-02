import { readSign, readSilence, type Shopper } from '#shared';
import { Router } from 'express';
import { db } from '../db/index.ts';
import { sendDue } from './campaigns.ts';
import { COLUMNS } from './shoppers.ts';

export const overviewRouter = Router();

overviewRouter.get('/', async (_req, res) => {
  const { workspace_id } = res.locals.me;
  await sendDue(workspace_id);
  const ws = [workspace_id];
  const [[totals], months, stages, slipping, activity, tasks, waiting, pipeline] = await Promise.all([
    db.query(
      `select (select count(*)::int from customers where workspace_id = $1) as shoppers,
        coalesce(sum(amount) filter (where order_date > now() - interval '30 days'), 0)::float8 as revenue_30,
        coalesce(sum(amount) filter (where order_date between now() - interval '60 days' and now() - interval '30 days'), 0)::float8 as revenue_prev,
        count(*) filter (where order_date > now() - interval '30 days')::int as orders_30
       from orders where workspace_id = $1`, ws),
    db.query(
      `select to_char(m, 'YYYY-MM') as month, coalesce(sum(o.amount), 0)::float8 as revenue, count(o.id)::int as orders
       from generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') m
       left join orders o on o.workspace_id = $1 and o.order_date >= m and o.order_date < m + interval '1 month' group by m order by m`, ws),
    db.query('select lifecycle, count(*)::int as n from customer_stats where workspace_id = $1 group by lifecycle', ws),
    db.query(`select ${COLUMNS} from customer_stats where workspace_id = $1 and lifecycle in ('cooling', 'dormant') order by total_spend desc limit 6`, ws),
    db.query(
      `select m.id, m.status, m.channel, m.campaign_id, m.customer_id, p.name as shopper, m.at
       from deliveries m join customers p on p.id = m.customer_id where m.workspace_id = $1 and m.was_sent order by m.at desc limit 8`, ws),
    db.query(
      `select t.id, t.title, t.due_on, t.done_at, t.customer_id, c.name as shopper from tasks t left join customers c on c.id = t.customer_id
       where t.workspace_id = $1 and (t.done_at is null or t.done_at > now() - interval '12 hours') order by t.done_at nulls first, t.due_on nulls last, t.created_at limit 40`, ws),
    db.query(
      `select distinct on (h.customer_id) h.customer_id, h.body, h.at, c.name, s.last_sku from chats h join customers c on c.id = h.customer_id join customer_stats s on s.customer_id = c.id
       where h.workspace_id = $1 and h.direction = 'in' and h.read_at is null and h.at <= now() order by h.customer_id, h.at desc limit 50`, ws),
    db.query(`select stage, count(*)::int as n, sum(value)::float8 as value from deals where workspace_id = $1 group by stage`, ws),
  ]);
  res.json({ totals, months, stages, slipping, activity, tasks, waiting: waiting.sort((a, b) => +new Date(b.at) - +new Date(a.at)), pipeline });
});

/** Small and cheap: what the menu needs to know every few seconds. */
overviewRouter.get('/pulse', async (_req, res) => {
  const [r] = await db.query(`select count(distinct customer_id)::int as unread from chats where workspace_id = $1 and direction = 'in' and read_at is null and at <= now()`, [res.locals.me.workspace_id]);
  res.json(r);
});

/** Who your clients are, and who has gone quiet. Both are worked out from their orders. */
overviewRouter.get('/insights', async (_req, res) => {
  const ws = [res.locals.me.workspace_id];
  const [people, quiet, channels] = await Promise.all([
    db.query<Shopper>(`select ${COLUMNS} from customer_stats where workspace_id = $1 order by total_spend desc limit 2000`, ws),
    db.query<Shopper & { messages_sent: number }>(
      `select ${COLUMNS}, (select count(*)::int from deliveries m where m.customer_id = s.customer_id and m.was_sent) as messages_sent from customer_stats s
       where workspace_id = $1 and (days_since_last_order > 60 or days_since_last_order is null)
         and not exists (select 1 from deliveries m where m.customer_id = s.customer_id and m.was_opened)
       order by total_spend desc limit 100`, ws),
    db.query(
      `select channel, count(*) filter (where was_delivered)::int as delivered, count(*) filter (where was_opened)::int as opened, count(*) filter (where was_clicked)::int as clicked
       from deliveries where workspace_id = $1 group by channel order by delivered desc`, ws),
  ]);
  res.json({
    people: people.map((p) => ({ customer_id: p.customer_id, name: p.name, city: p.city, total_spend: p.total_spend, last_sku: p.last_sku, ...readSign(p) })),
    quiet: quiet.map((q) => ({ ...q, ...readSilence(q, res.locals.me.workspace) })),
    channels,
  });
});
