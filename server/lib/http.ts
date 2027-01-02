import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

/** An error whose message is safe to show to the person using the app. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}
export const notFound = (what: string) => new HttpError(404, `${what} not found`);

export function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const r = schema.safeParse(value ?? {});
  if (r.success) return r.data;
  throw new HttpError(400, r.error.issues[0]?.message ?? 'That request was not valid');
}

const uuid = z.uuid();
/** Reads a uuid path parameter. A malformed one is simply not found. */
export function id(req: Request, name = 'id'): string {
  const r = uuid.safeParse(req.params[name]);
  if (!r.success) throw notFound('That');
  return r.data;
}

/** Returns the first row, or responds 404. */
export function one<T>(rows: T[], what: string): T {
  if (!rows[0]) throw notFound(what);
  return rows[0];
}

export function onError(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) return void res.end();
  if (err instanceof HttpError) return void res.status(err.status).json({ error: err.message });
  if (err?.type === 'entity.parse.failed') return void res.status(400).json({ error: 'The request body is not valid JSON' });
  if (err?.type === 'entity.too.large') return void res.status(413).json({ error: 'That is too much data for one request' });
  console.error('[api]', err);
  res.status(500).json({ error: 'Something broke on our side. Try again in a moment.' });
}
