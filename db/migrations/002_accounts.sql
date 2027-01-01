-- Accounts, sessions and workspaces. Every CRM row now belongs to a workspace.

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
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index password_resets_user_idx on password_resets (user_id);

alter table customers add column if not exists workspace_id uuid references workspaces(id) on delete cascade;
alter table orders add column if not exists workspace_id uuid references workspaces(id) on delete cascade;
alter table segments add column if not exists workspace_id uuid references workspaces(id) on delete cascade;
alter table campaigns add column if not exists workspace_id uuid references workspaces(id) on delete cascade;
alter table communications add column if not exists workspace_id uuid references workspaces(id) on delete cascade;
alter table archetypes add column if not exists workspace_id uuid references workspaces(id) on delete cascade;

-- Rows from before accounts existed go into one workspace with no users.
-- Nobody can see it until someone runs `npm run db:claim -- you@example.com`.
do $$
declare legacy uuid;
begin
  if exists (select 1 from customers) or exists (select 1 from segments) then
    insert into workspaces (name) values ('Imported workspace') returning id into legacy;
    update customers set workspace_id = legacy;
    update orders set workspace_id = legacy;
    update segments set workspace_id = legacy;
    update campaigns set workspace_id = legacy;
    update communications set workspace_id = legacy;
    update archetypes set workspace_id = legacy;
  end if;
end $$;

alter table customers alter column workspace_id set not null;
alter table orders alter column workspace_id set not null;
alter table segments alter column workspace_id set not null;
alter table campaigns alter column workspace_id set not null;
alter table communications alter column workspace_id set not null;
alter table archetypes alter column workspace_id set not null;

-- Two brands can share a shopper, so email is unique per workspace.
alter table customers drop constraint if exists customers_email_key;
create unique index customers_workspace_email_key on customers (workspace_id, lower(email));
