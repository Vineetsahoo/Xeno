import { Router } from 'express';
import { db } from '../db/index.ts';
import { COLUMNS } from './shoppers.ts';

export const overviewRouter = Router();

overviewRouter.get('/', async (_req, res) => {
  const ws = [res.locals.me.workspace_id];
  const [[totals], months, stages, slipping, channels, activity, tasks] = await Promise.all([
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
    db.query(`select ${COLUMNS} from customer_stats where workspace_id = $1 and lifecycle in ('cooling', 'dormant') order by total_spend desc limit 5`, ws),
    db.query(
      `select channel, count(*)::int as total, count(delivered_at)::int as delivered, count(opened_at)::int as opened, count(clicked_at)::int as clicked
       from communications where workspace_id = $1 group by channel order by total desc`, ws),
    db.query(
      `select m.id, m.status, m.channel, m.campaign_id, p.name as shopper, coalesce(m.failed_at, m.clicked_at, m.opened_at, m.delivered_at, m.sent_at, m.created_at) as at
       from communications m join customers p on p.id = m.customer_id where m.workspace_id = $1 order by at desc limit 14`, ws),
    db.query(
      `select t.id, t.title, t.due_on, t.done_at, t.customer_id, c.name as shopper from tasks t left join customers c on c.id = t.customer_id
       where t.workspace_id = $1 and t.done_at is null order by t.due_on nulls last limit 5`, ws),
  ]);
  res.json({ totals, months, stages, slipping, channels, activity, tasks });
});
