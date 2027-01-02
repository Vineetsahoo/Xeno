import type { Request } from 'express';
import { db } from '../db/index.ts';
import { isTest } from '../env.ts';
import { sha256 } from './crypto.ts';
import { HttpError } from './http.ts';

/** Counts an attempt and refuses once there are too many in the current window. */
export async function limit(name: string, who: string, max: number, minutes: number) {
  const slot = Math.floor(Date.now() / (minutes * 60_000));
  const [r] = await db.query<{ n: number }>(
    `insert into rate_hits (key, slot, expires_at) values ($1, $2, now() + make_interval(mins => $3))
     on conflict (key, slot) do update set n = rate_hits.n + 1 returning n`,
    [`${name}:${sha256(who)}`, slot, minutes]);
  if (r!.n > (isTest ? max * 20 : max)) throw new HttpError(429, 'Too many attempts. Wait a few minutes and try again.');
}
export const ip = (req: Request) => req.ip ?? 'unknown';
