import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';
import { env, isProduction, isTest } from '../env.ts';

export interface Db {
  query<T = Record<string, any>>(text: string, params?: unknown[]): Promise<T[]>;
}
interface Root extends Db {
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  /** Runs a script of several statements, such as a migration. */
  script(sql: string): Promise<void>;
  close(): Promise<void>;
}

// Dates without a time stay strings, so "due 5 March" can't shift across time zones.
const DATE_OID = 1082;

function postgres(url: string): Root {
  pg.types.setTypeParser(DATE_OID, (v) => v);
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const clean = new URL(url);
  clean.searchParams.delete('sslmode');
  clean.searchParams.delete('channel_binding');
  const pool = new pg.Pool({ connectionString: clean.href, max: 5, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 15_000, ssl: local ? false : { rejectUnauthorized: true } });
  pool.on('error', (err) => console.error('[db] idle client error:', err.message));
  if (process.env.VERCEL) attachDatabasePool(pool);
  const on = (c: pg.Pool | pg.PoolClient): Db => ({
    query: async <T>(text: string, params: unknown[] = []) => (await c.query(text, params)).rows as T[],
  });
  const tx: Root['tx'] = async (fn) => {
    const client = await pool.connect();
    try {
      await client.query('begin');
      const out = await fn(on(client));
      await client.query('commit');
      return out;
    } catch (err) {
      await client.query('rollback').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  };
  return { ...on(pool), tx, script: (sql) => tx(async (db) => void (await db.query(sql))), close: () => pool.end() };
}

/** Postgres inside this process: saved in .data/ for local use, in memory for tests. */
async function embedded(): Promise<Root> {
  const { PGlite } = await import('@electric-sql/pglite');
  const { mkdirSync } = await import('node:fs');
  const dir = '.data/postgres';
  if (!isTest) mkdirSync(dir, { recursive: true });
  const lite = new PGlite(isTest ? undefined : dir, { parsers: { [DATE_OID]: (v: string) => v } });
  const on = (c: { query: (typeof lite)['query'] }): Db => ({
    query: async <T>(text: string, params: unknown[] = []) => (await c.query<T>(text, params)).rows,
  });
  return {
    ...on(lite),
    tx: (fn) => lite.transaction((t) => fn(on(t as never))) as Promise<any>,
    script: (sql) => lite.transaction(async (t) => void (await t.exec(sql))) as Promise<void>,
    close: () => lite.close(),
  };
}

/** Production without a database answers with a clear message instead of crashing. */
const missing: Root = Object.fromEntries(['query', 'tx', 'script', 'close'].map((k) => [k, async () => { throw new Error('DATABASE_URL is not set'); }])) as never;

export const db: Root = env.DATABASE_URL ? postgres(env.DATABASE_URL) : isProduction ? missing : await embedded();
