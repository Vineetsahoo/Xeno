import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db } from './index.ts';

const DIR = fileURLToPath(new URL('../../../../db/migrations/', import.meta.url));

/** Applies each file in db/migrations once, in name order, each in its own transaction. */
export async function migrate() {
  await db.query('create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())');
  await db.query('alter table schema_migrations enable row level security');
  const done = new Set((await db.query<{ name: string }>('select name from schema_migrations')).map((r) => r.name));
  for (const name of readdirSync(DIR).filter((f) => /^\d+_\w+\.sql$/.test(f)).sort()) {
    if (done.has(name)) continue;
    // `name` is a file from this repository and matches \w+, so it is safe to inline.
    await db.script(`${readFileSync(DIR + name, 'utf8')}\n;insert into schema_migrations (name) values ('${name}');`);
    console.log(`[db] applied ${name}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await migrate();
  await db.close();
}
