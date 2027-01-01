import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { db } from './db/index.ts';
import { env, isProduction } from './env.ts';
import { subscribe } from './lib/events.ts';
import { HttpError, onError } from './lib/http.ts';
import { accountRouter, authRouter, requireUser } from './modules/auth.ts';
import { dealsRouter, tasksRouter } from './modules/board.ts';
import { campaignsRouter } from './modules/campaigns.ts';
import { dropsRouter } from './modules/drops.ts';
import { overviewRouter } from './modules/overview.ts';
import { receiptsRouter } from './modules/receipts.ts';
import { segmentsRouter } from './modules/segments.ts';
import { shoppersRouter } from './modules/shoppers.ts';
import { signsRouter, silenceRouter } from './modules/signs.ts';

/** SameSite cookies stop most cross-site writes; this stops the rest. */
function sameOrigin(req: Request, _res: Response, next: NextFunction) {
  const origin = req.get('origin');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && origin && origin !== env.WEB_ORIGIN) {
    throw new HttpError(403, 'This request came from another site');
  }
  next();
}

export function createApp() {
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        // React sets inline style attributes; scripts stay limited to our own files.
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        upgradeInsecureRequests: isProduction ? [] : null,
      },
    },
  }));

  app.get('/health', async (_req, res) => {
    await db.query('select 1');
    res.json({ ok: true });
  });

  // Before the JSON parser: its signature is checked against the raw body.
  app.use('/api/receipts', receiptsRouter);

  const api = express.Router();
  api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.use(rateLimit({
    windowMs: 60_000, limit: env.NODE_ENV === 'test' ? 10_000 : 400, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, res) => void res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' }),
  }));
  api.use(sameOrigin, cookieParser());
  // Only the import accepts a large body, and only once we know who is asking.
  api.use('/shoppers/import', requireUser, express.json({ limit: '1mb' }));
  api.use(express.json({ limit: '64kb' }));
  api.use('/auth', authRouter);

  api.use(requireUser);
  api.get('/events', (req, res) => {
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    res.write('retry: 3000\n\n');
    const stop = subscribe(res.locals.me.workspace_id, (e) => void res.write(`data: ${JSON.stringify(e)}\n\n`));
    const beat = setInterval(() => void res.write(': beat\n\n'), 25_000);
    // Reconnect now and then, so a signed-out session can't keep listening.
    const end = setTimeout(() => res.end(), 10 * 60_000);
    req.on('close', () => { stop(); clearInterval(beat); clearTimeout(end); });
  });
  api.use('/account', accountRouter);
  api.use('/overview', overviewRouter);
  api.use('/shoppers', shoppersRouter);
  api.use('/segments', segmentsRouter);
  api.use('/campaigns', campaignsRouter);
  api.use('/drops', dropsRouter);
  api.use('/signs', signsRouter);
  api.use('/silence', silenceRouter);
  api.use('/deals', dealsRouter);
  api.use('/tasks', tasksRouter);
  api.use((_req, _res, next) => next(new HttpError(404, 'There is nothing at this address')));
  app.use('/api', api);

  // In production the API also serves the built site, so cookies stay first-party.
  const site = fileURLToPath(new URL('../../web/dist', import.meta.url));
  if (existsSync(site)) {
    app.use('/assets', express.static(`${site}/assets`, { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(site));
    app.get('/{*path}', (_req, res) => res.set('Cache-Control', 'no-cache').sendFile('index.html', { root: site }));
  }
  app.use(onError);
  return app;
}
