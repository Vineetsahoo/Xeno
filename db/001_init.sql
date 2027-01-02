-- One brand is one workspace. Every row below it carries workspace_id.

create table workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table users (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  created_at timestamptz not null default now()
);
create index users_workspace_idx on users (workspace_id);

-- Only the SHA-256 of a session token is stored, so a leaked table can't be replayed.
create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user_idx on sessions (user_id);
create index sessions_expiry_idx on sessions (expires_at);

create table password_resets (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create index password_resets_user_idx on password_resets (user_id);

-- Attempt counters live here because functions don't share memory.
create table rate_hits (
  key text not null,
  slot bigint not null,
  n int not null default 1,
  expires_at timestamptz not null,
  primary key (key, slot)
);
create index rate_hits_expiry_idx on rate_hits (expires_at);

create table customers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  email text not null,
  phone text,
  city text,
  size text,
  tags text[] not null default '{}',
  opted_out boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index customers_workspace_email_key on customers (workspace_id, lower(email));
create index customers_workspace_created_idx on customers (workspace_id, created_at desc);

create table orders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  amount numeric not null check (amount > 0),
  item text not null,
  sku text,
  order_date timestamptz not null default now()
);
create index orders_customer_date_idx on orders (customer_id, order_date desc);
create index orders_workspace_date_idx on orders (workspace_id, order_date desc);

create table notes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index notes_customer_idx on notes (customer_id, created_at desc);
create index notes_workspace_idx on notes (workspace_id);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  customer_id uuid references customers(id) on delete cascade,
  title text not null,
  due_on date,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index tasks_workspace_idx on tasks (workspace_id, due_on);
create index tasks_customer_idx on tasks (customer_id);

create table deals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  title text not null,
  value numeric not null default 0 check (value >= 0),
  stage text not null default 'enquiry' check (stage in ('enquiry', 'styling', 'fitting', 'won', 'lost')),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index deals_workspace_idx on deals (workspace_id, stage, position);
create index deals_customer_idx on deals (customer_id);

create table segments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  description text,
  rules jsonb not null,
  created_at timestamptz not null default now()
);
create index segments_workspace_idx on segments (workspace_id, created_at desc);

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  segment_id uuid references segments(id) on delete set null,
  name text not null,
  channel text not null check (channel in ('whatsapp', 'sms', 'email', 'rcs')),
  message_template text not null,
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'sent')),
  scheduled_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index campaigns_workspace_idx on campaigns (workspace_id, created_at desc);
create index campaigns_segment_idx on campaigns (segment_id);

-- Each message is written once, with the time of everything that will happen to
-- it. A time in the future hasn't happened yet; the deliveries view hides it.
create table messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  campaign_id uuid not null references campaigns(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  channel text not null,
  body text not null,
  failure_reason text,
  created_at timestamptz not null default now(),
  sent_at timestamptz not null,
  delivered_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  failed_at timestamptz,
  unique (campaign_id, customer_id)
);
create index messages_workspace_idx on messages (workspace_id, sent_at desc);
create index messages_customer_idx on messages (customer_id);

-- One-to-one conversation. Replies obey the same rule about future times.
create table chats (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  campaign_id uuid references campaigns(id) on delete set null,
  direction text not null check (direction in ('in', 'out')),
  body text not null,
  at timestamptz not null default now(),
  read_at timestamptz
);
create index chats_thread_idx on chats (customer_id, at);
create index chats_workspace_idx on chats (workspace_id, at desc);
create index chats_campaign_idx on chats (campaign_id);

create view customer_stats with (security_invoker = true) as
select
  c.id as customer_id, c.workspace_id, c.name, c.email, c.phone, c.city, c.size, c.tags, c.opted_out, c.created_at,
  coalesce(o.total_spend, 0)::float8 as total_spend,
  coalesce(o.total_orders, 0)::int as total_orders,
  coalesce(o.avg_order_value, 0)::float8 as avg_order_value,
  o.last_order_at, o.last_sku,
  d.days as days_since_last_order,
  case when d.days is null then 'prospect' when d.days <= 45 then 'active' when d.days <= 90 then 'cooling' else 'dormant' end as lifecycle
from customers c
left join lateral (
  select sum(amount) as total_spend, count(*) as total_orders, round(avg(amount)) as avg_order_value,
         max(order_date) as last_order_at, (array_agg(sku order by order_date desc))[1] as last_sku
  from orders where orders.customer_id = c.id
) o on true
left join lateral (select extract(day from now() - o.last_order_at)::int as days) d on true;

create view deliveries with (security_invoker = true) as
select
  m.id, m.workspace_id, m.campaign_id, m.customer_id, m.channel, m.body,
  case when m.failed_at <= now() then 'failed' when m.clicked_at <= now() then 'clicked' when m.opened_at <= now() then 'opened'
       when m.delivered_at <= now() then 'delivered' when m.sent_at <= now() then 'sent' else 'queued' end as status,
  case when m.failed_at <= now() then m.failure_reason end as failure_reason,
  greatest(m.created_at,
    case when m.sent_at <= now() then m.sent_at end, case when m.delivered_at <= now() then m.delivered_at end,
    case when m.opened_at <= now() then m.opened_at end, case when m.clicked_at <= now() then m.clicked_at end,
    case when m.failed_at <= now() then m.failed_at end) as at,
  m.sent_at <= now() as was_sent,
  coalesce(m.delivered_at <= now(), false) as was_delivered,
  coalesce(m.opened_at <= now(), false) as was_opened,
  coalesce(m.clicked_at <= now(), false) as was_clicked,
  coalesce(m.failed_at, m.delivered_at, m.sent_at) > now() as in_flight
from messages m;

-- Closes the REST endpoint that Supabase, if used, would publish for these tables.
-- The server connects as their owner and is unaffected.
alter table workspaces enable row level security;
alter table users enable row level security;
alter table sessions enable row level security;
alter table password_resets enable row level security;
alter table rate_hits enable row level security;
alter table customers enable row level security;
alter table orders enable row level security;
alter table notes enable row level security;
alter table tasks enable row level security;
alter table deals enable row level security;
alter table segments enable row level security;
alter table campaigns enable row level security;
alter table messages enable row level security;
alter table chats enable row level security;
