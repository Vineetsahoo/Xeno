import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { env } from '../env.ts';

export interface Db {
  query<T = Record<string, any>>(text: string, params?: unknown[]): Promise<T[]>;
}
interface Root extends Db {
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  /** Runs a multi-statement script, such as a migration. */
  script(sql: string): Promise<void>;
  close(): Promise<void>;
}

// Dates without a time stay strings, so "due 5 March" can't shift across time zones.
const DATE_OID = 1082;

function postgres(url: string): Root {
  pg.types.setTypeParser(DATE_OID, (v) => v);
  const ssl = env.DATABASE_SSL === 'disable'
    ? false
    : { rejectUnauthorized: true, ca: env.DATABASE_CA?.replace(/\\n/g, '\n') };
  const pool = new pg.Pool({ connectionString: url, max: 10, ssl });
  pool.on('error', (err) => console.error('[db] idle client error:', err.message));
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
  return {
    ...on(pool), tx,
    script: (sql) => tx(async (db) => void (await db.query(sql))),
    close: () => pool.end(),
  };
}

function embedded(): Root {
  const inMemory = env.NODE_ENV === 'test';
  const dir = fileURLToPath(new URL('../../../../.data/postgres', import.meta.url));
  if (!inMemory) mkdirSync(dir, { recursive: true });
  const lite = new PGlite(inMemory ? undefined : dir, { parsers: { [DATE_OID]: (v: string) => v } });
  type Runner = Pick<PGlite, 'query'>;
  const on = (c: Runner): Db => ({
    query: async <T>(text: string, params: unknown[] = []) => (await c.query<T>(text, params)).rows,
  });
  return {
    ...on(lite),
    tx: (fn) => lite.transaction((t) => fn(on(t as unknown as Runner))) as Promise<any>,
    script: (sql) => lite.transaction(async (t) => void (await t.exec(sql))) as Promise<void>,
    close: () => lite.close(),
  };
}

export const db: Root = env.DATABASE_URL ? postgres(env.DATABASE_URL) : embedded();
export const databaseKind = env.DATABASE_URL ? 'Postgres' : 'embedded Postgres (.data/postgres)';
