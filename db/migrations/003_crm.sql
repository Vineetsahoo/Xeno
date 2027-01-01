-- Shopper profiles, follow-ups, the clienteling board and scheduled campaigns.

alter table customers add column if not exists tags text[] not null default '{}';
alter table customers add column if not exists opted_out boolean not null default false;

create table notes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  author_id uuid references users(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  customer_id uuid references customers(id) on delete cascade,
  title text not null,
  due_on date,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create table deals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  title text not null,
  value numeric not null default 0 check (value >= 0),
  stage text not null default 'enquiry'
    check (stage in ('enquiry', 'styling', 'fitting', 'won', 'lost')),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table campaigns add column if not exists scheduled_at timestamptz;
alter table campaigns add column if not exists goal text;
alter table campaigns drop constraint if exists campaigns_status_check;
alter table campaigns add constraint campaigns_status_check
  check (status in ('draft', 'scheduled', 'sending', 'completed'));
-- Deleting a segment keeps the history of what was sent to it.
alter table campaigns drop constraint if exists campaigns_segment_id_fkey;
alter table campaigns add constraint campaigns_segment_id_fkey
  foreign key (segment_id) references segments(id) on delete set null;

-- A shopper gets a campaign once, even if two sends race.
create unique index communications_once_per_campaign on communications (campaign_id, customer_id);

create index customers_workspace_created_idx on customers (workspace_id, created_at desc);
create index orders_customer_date_idx on orders (customer_id, order_date desc);
create index orders_workspace_date_idx on orders (workspace_id, order_date desc);
create index segments_workspace_idx on segments (workspace_id);
create index campaigns_workspace_idx on campaigns (workspace_id, created_at desc);
create index campaigns_due_idx on campaigns (scheduled_at) where status = 'scheduled';
create index communications_workspace_idx on communications (workspace_id, created_at desc);
create index communications_customer_idx on communications (customer_id);
create index archetypes_workspace_idx on archetypes (workspace_id);
create index notes_customer_idx on notes (customer_id, created_at desc);
create index notes_workspace_idx on notes (workspace_id);
create index notes_author_idx on notes (author_id);
create index tasks_workspace_idx on tasks (workspace_id, due_on) where done_at is null;
create index tasks_customer_idx on tasks (customer_id);
create index deals_workspace_idx on deals (workspace_id, stage, position);
create index deals_customer_idx on deals (customer_id);

drop view if exists customer_stats;
create view customer_stats with (security_invoker = true) as
select
  c.id as customer_id,
  c.workspace_id,
  c.name, c.email, c.phone, c.city, c.tags, c.opted_out, c.created_at,
  coalesce(o.total_spend, 0)::float8 as total_spend,
  coalesce(o.total_orders, 0)::int as total_orders,
  coalesce(o.avg_order_value, 0)::float8 as avg_order_value,
  o.last_order_at,
  d.days as days_since_last_order,
  case
    when d.days is null then 'prospect'
    when d.days <= 45 then 'active'
    when d.days <= 90 then 'cooling'
    else 'dormant'
  end as lifecycle
from customers c
left join lateral (
  select sum(amount) as total_spend, count(*) as total_orders,
         round(avg(amount)) as avg_order_value, max(order_date) as last_order_at
  from orders where orders.customer_id = c.id
) o on true
left join lateral (
  select extract(day from now() - o.last_order_at)::int as days
) d on true;

-- Supabase publishes the public schema over REST. RLS with no policies closes
-- that door; the API connects as the table owner and is unaffected.
alter table workspaces enable row level security;
alter table users enable row level security;
alter table sessions enable row level security;
alter table password_resets enable row level security;
alter table customers enable row level security;
alter table orders enable row level security;
alter table segments enable row level security;
alter table campaigns enable row level security;
alter table communications enable row level security;
alter table archetypes enable row level security;
alter table notes enable row level security;
alter table tasks enable row level security;
alter table deals enable row level security;
