import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { db } from './db/index.ts';
import { HttpError, onError } from './lib/http.ts';
import { accountRouter, authRouter, requireUser } from './modules/auth.ts';
import { dealsRouter, tasksRouter } from './modules/board.ts';
import { campaignsRouter } from './modules/campaigns.ts';
import { dropsRouter } from './modules/drops.ts';
import { inboxRouter } from './modules/inbox.ts';
import { overviewRouter } from './modules/overview.ts';
import { segmentsRouter } from './modules/segments.ts';
import { shoppersRouter } from './modules/shoppers.ts';

/** SameSite cookies stop most cross-site writes; this stops the rest. */
function sameOrigin(req: Request, _res: Response, next: NextFunction) {
  const origin = req.get('origin');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && origin) {
    const host = req.get('x-forwarded-host') ?? req.get('host');
    if (!URL.canParse(origin) || new URL(origin).host !== host) throw new HttpError(403, 'This request came from another site');
  }
  next();
}

export function createApp() {
  const app = express();
  // Vercel is the only proxy in front of the function, and it overwrites these headers.
  app.set('trust proxy', process.env.VERCEL ? 1 : false);
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'none'"] } } }));

  const api = express.Router();
  api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.get('/health', async (_req, res) => { await db.query('select 1'); res.json({ ok: true }); });
  api.use(sameOrigin, cookieParser());
  // Only the import accepts a large body, and only once we know who is asking.
  api.use('/shoppers/import', requireUser, express.json({ limit: '1mb' }));
  api.use(express.json({ limit: '64kb' }));
  api.use('/auth', authRouter);

  api.use(requireUser);
  api.use('/account', accountRouter);
  api.use('/overview', overviewRouter);
  api.use('/inbox', inboxRouter);
  api.use('/shoppers', shoppersRouter);
  api.use('/deals', dealsRouter);
  api.use('/tasks', tasksRouter);
  api.use('/segments', segmentsRouter);
  api.use('/campaigns', campaignsRouter);
  api.use('/drops', dropsRouter);
  api.use((_req, _res, next) => next(new HttpError(404, 'There is nothing at this address')));
  app.use('/api', api);
  app.use(onError);
  return app;
}
