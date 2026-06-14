create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────────────────
-- Customers & orders
-- ─────────────────────────────────────────────────────────────────────────

create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text unique not null,
  phone text,
  city text,
  created_at timestamptz not null default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id) on delete cascade,
  amount numeric not null,
  items jsonb not null default '[]',
  order_date timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index idx_orders_customer_id on orders(customer_id);

-- ─────────────────────────────────────────────────────────────────────────
-- Segments
-- ─────────────────────────────────────────────────────────────────────────

create table segments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  rules jsonb not null,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────────────────
-- Campaigns & communications
-- ─────────────────────────────────────────────────────────────────────────

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  segment_id uuid references segments(id),
  channel text not null check (channel in ('whatsapp', 'sms', 'email', 'rcs')),
  message_template text not null,
  status text not null default 'draft' check (status in ('draft', 'sending', 'completed')),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create table communications (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  channel text not null,
  message text not null,
  status text not null default 'queued'
    check (status in ('queued', 'sent', 'delivered', 'opened', 'clicked', 'failed')),
  failure_reason text,
  sent_at timestamptz,
  delivered_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_comms_campaign_id on communications(campaign_id);
create index idx_comms_customer_id on communications(customer_id);

-- ─────────────────────────────────────────────────────────────────────────
-- Customer stats view — backbone of the segment engine
-- ─────────────────────────────────────────────────────────────────────────

create or replace view customer_stats as
select
  c.id as customer_id,
  c.name,
  c.email,
  c.phone,
  c.city,
  c.created_at,
  coalesce(o.total_spend, 0) as total_spend,
  coalesce(o.total_orders, 0) as total_orders,
  o.last_order_at,
  case
    when o.last_order_at is null then null
    else extract(day from now() - o.last_order_at)::int
  end as days_since_last_order
from customers c
left join (
  select
    customer_id,
    sum(amount) as total_spend,
    count(*) as total_orders,
    max(order_date) as last_order_at
  from orders
  group by customer_id
) o on o.customer_id = c.id;
