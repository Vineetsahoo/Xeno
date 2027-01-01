-- The original single-brand schema. Every statement is safe to run against a
-- database that already has these tables, so an existing project upgrades in place.

create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  city text,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id) on delete cascade,
  amount numeric not null,
  items jsonb not null default '[]',
  order_date timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists segments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  rules jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  segment_id uuid references segments(id),
  channel text not null check (channel in ('whatsapp', 'sms', 'email', 'rcs')),
  message_template text not null,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create table if not exists communications (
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

create table if not exists archetypes (
  customer_id uuid primary key references customers(id) on delete cascade,
  archetype_name text not null,
  symbol text,
  description text,
  messaging_tip text,
  generated_at timestamptz not null default now()
);
