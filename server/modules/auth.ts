import { changePasswordSchema, forgotSchema, profileSchema, resetSchema, signInSchema, signUpSchema } from '#shared';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { clearWorkspace, loadBrand } from '../db/brand.ts';
import { db, type Db } from '../db/index.ts';
import { isProduction } from '../env.ts';
import { checkPassword, hashPassword, newToken, sha256 } from '../lib/crypto.ts';
import { HttpError, id, parse } from '../lib/http.ts';
import { aiEnabled } from '../lib/ai.ts';
import { canEmail, sendPasswordReset } from '../lib/mailer.ts';
import { ip, limit } from '../lib/rate.ts';

export interface Me {
  session_id: string;
  user_id: string;
  workspace_id: string;
  name: string;
  email: string;
  workspace: string;
  is_demo: boolean;
}
declare global {
  namespace Express {
    interface Locals { me: Me }
  }
}

// The __Host- prefix makes browsers refuse the cookie unless it is Secure and host-only.
const COOKIE = isProduction ? '__Host-wt_session' : 'wt_session';
const DAYS = 30;

async function startSession(tx: Db, req: Request, res: Response, userId: string, days = DAYS) {
  const token = newToken();
  await tx.query(
    `insert into sessions (user_id, token_hash, user_agent, expires_at) values ($1, $2, $3, now() + make_interval(days => $4))`,
    [userId, sha256(token), req.get('user-agent')?.slice(0, 300) ?? null, days],
  );
  res.cookie(COOKIE, token, { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/', maxAge: days * 86_400_000 });
}

async function readSession(req: Request): Promise<Me | undefined> {
  const token = req.cookies?.[COOKIE];
  if (typeof token !== 'string' || token.length > 100) return;
  const [me] = await db.query<Me & { stale: boolean }>(
    `select s.id as session_id, u.id as user_id, u.workspace_id, u.name, u.email, w.name as workspace, w.is_demo,
            s.last_seen_at < now() - interval '5 minutes' as stale
     from sessions s join users u on u.id = s.user_id join workspaces w on w.id = u.workspace_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [sha256(token)],
  );
  if (me?.stale) await db.query('update sessions set last_seen_at = now() where id = $1', [me.session_id]);
  return me;
}

/** Everything behind this has `res.locals.me`, the only source of workspace identity. */
export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const me = await readSession(req);
  if (!me) throw new HttpError(401, 'Sign in to continue');
  res.locals.me = me;
  next();
}

const publicMe = ({ name, email, workspace, is_demo }: Me) => ({ name, email, workspace, is_demo, ai: aiEnabled });

/** The address this request came to. On Vercel the proxy sets these headers itself. */
const origin = (req: Request) => `${req.protocol}://${req.get('x-forwarded-host') ?? req.get('host')}`;

/** Clears what has expired. Runs when a demo starts, so no scheduled job is needed. */
async function tidy() {
  await db.query(`delete from workspaces where is_demo and created_at < now() - interval '1 day'`);
  await db.query('delete from sessions where expires_at < now()');
  await db.query('delete from password_resets where expires_at < now()');
  await db.query('delete from rate_hits where expires_at < now()');
}

export const authRouter = Router();

authRouter.get('/me', async (req, res) => {
  const me = await readSession(req);
  res.json(me ? publicMe(me) : null);
});

authRouter.post('/signup', async (req, res) => {
  const body = parse(signUpSchema, req.body);
  await limit('signup', ip(req), 10, 60);
  const hash = await hashPassword(body.password);
  await db.tx(async (tx) => {
    const [ws] = await tx.query('insert into workspaces (name) values ($1) returning id', [body.workspace]);
    const [user] = await tx.query(
      'insert into users (workspace_id, name, email, password_hash) values ($1, $2, $3, $4) on conflict (email) do nothing returning id',
      [ws!.id, body.name, body.email, hash],
    );
    if (!user) throw new HttpError(409, 'That email already has an account. Sign in instead.');
    if (body.sampleData) await loadBrand(tx, ws!.id);
    await startSession(tx, req, res, user.id);
  });
  res.status(201).json({ name: body.name, email: body.email, workspace: body.workspace, is_demo: false, ai: aiEnabled });
});

authRouter.post('/signin', async (req, res) => {
  const body = parse(signInSchema, req.body);
  await limit('signin', ip(req), 30, 15);
  await limit('signin-email', body.email, 10, 15);
  const [user] = await db.query('select id, password_hash from users where email = $1', [body.email]);
  if (!(await checkPassword(body.password, user?.password_hash))) {
    throw new HttpError(401, "That email and password don't match");
  }
  await startSession(db, req, res, user!.id);
  res.status(204).end();
});

/** Each visitor gets a private copy of the sample brand. It is deleted after a day. */
authRouter.post('/demo', async (req, res) => {
  await limit('demo', ip(req), 12, 60);
  await tidy();
  const hash = await hashPassword(newToken());
  await db.tx(async (tx) => {
    const [ws] = await tx.query(`insert into workspaces (name, is_demo) values ('Wear Theory', true) returning id`);
    const [user] = await tx.query(
      `insert into users (workspace_id, name, email, password_hash) values ($1, 'Asha Menon', $2, $3) returning id`,
      [ws!.id, `guest-${newToken().slice(0, 12).toLowerCase()}@demo.invalid`, hash],
    );
    await loadBrand(tx, ws!.id);
    await startSession(tx, req, res, user!.id, 1);
  });
  res.status(204).end();
});

authRouter.post('/signout', async (req, res) => {
  const token = req.cookies?.[COOKIE];
  if (typeof token === 'string') await db.query('delete from sessions where token_hash = $1', [sha256(token)]);
  res.clearCookie(COOKIE, { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/' });
  res.status(204).end();
});

authRouter.post('/forgot', async (req, res) => {
  const { email } = parse(forgotSchema, req.body);
  if (!canEmail) throw new HttpError(503, "This site can't send email yet, so passwords can't be reset here.");
  await limit('forgot', ip(req), 10, 60);
  await limit('forgot-email', email, 3, 60);
  // Nothing in the reply says whether the account exists.
  res.status(204);
  try {
    const [user] = await db.query('select id, name from users where email = $1', [email]);
    if (!user) return void res.end();
    const token = newToken();
    await db.tx(async (tx) => {
      await tx.query('delete from password_resets where user_id = $1', [user.id]);
      await tx.query(`insert into password_resets (token_hash, user_id, expires_at) values ($1, $2, now() + interval '30 minutes')`, [sha256(token), user.id]);
    });
    await sendPasswordReset(email, user.name, origin(req), token);
  } catch (err) {
    console.error('[auth] could not send a reset email:', (err as Error).message);
  }
  res.end();
});

authRouter.post('/reset', async (req, res) => {
  await limit('reset', ip(req), 10, 60);
  const { token, password } = parse(resetSchema, req.body);
  const hash = await hashPassword(password);
  await db.tx(async (tx) => {
    const [row] = await tx.query('delete from password_resets where token_hash = $1 and expires_at > now() returning user_id', [sha256(token)]);
    if (!row) throw new HttpError(400, 'This reset link has expired or was already used. Ask for a new one.');
    await tx.query('update users set password_hash = $1 where id = $2', [hash, row.user_id]);
    await tx.query('delete from sessions where user_id = $1', [row.user_id]);
    await startSession(tx, req, res, row.user_id);
  });
  res.status(204).end();
});

/** Settings. Mounted behind requireUser. */
export const accountRouter = Router();

accountRouter.patch('/', async (req, res) => {
  const { me } = res.locals;
  const body = parse(profileSchema, req.body);
  await db.tx(async (tx) => {
    await tx.query('update users set name = $1 where id = $2', [body.name, me.user_id]);
    await tx.query('update workspaces set name = $1 where id = $2', [body.workspace, me.workspace_id]);
  });
  res.json(publicMe({ ...me, ...body }));
});

accountRouter.post('/password', async (req, res) => {
  const { me } = res.locals;
  await limit('password', me.user_id, 10, 15);
  const body = parse(changePasswordSchema, req.body);
  const [user] = await db.query('select password_hash from users where id = $1', [me.user_id]);
  if (!(await checkPassword(body.current, user?.password_hash))) throw new HttpError(400, 'Your current password is not right');
  const hash = await hashPassword(body.password);
  await db.tx(async (tx) => {
    await tx.query('update users set password_hash = $1 where id = $2', [hash, me.user_id]);
    await tx.query('delete from sessions where user_id = $1 and id <> $2', [me.user_id, me.session_id]);
  });
  res.status(204).end();
});

accountRouter.get('/sessions', async (_req, res) => {
  const { me } = res.locals;
  res.json(await db.query(
    `select id, user_agent, created_at, last_seen_at, id = $2 as current from sessions where user_id = $1 and expires_at > now() order by last_seen_at desc limit 50`,
    [me.user_id, me.session_id],
  ));
});

accountRouter.delete('/sessions/:id', async (req, res) => {
  await db.query('delete from sessions where id = $1 and user_id = $2', [id(req), res.locals.me.user_id]);
  res.status(204).end();
});

accountRouter.post('/sample-data', async (_req, res) => {
  const { workspace_id } = res.locals.me;
  await limit('sample', workspace_id, 10, 60);
  await db.tx(async (tx) => {
    await clearWorkspace(tx, workspace_id);
    await loadBrand(tx, workspace_id);
  });
  res.status(204).end();
});
accountRouter.delete('/data', async (_req, res) => {
  await db.tx((tx) => clearWorkspace(tx, res.locals.me.workspace_id));
  res.status(204).end();
});
