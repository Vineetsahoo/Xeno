process.env.NODE_ENV = 'test';
process.env.CHANNEL_SECRET = 'test-secret';
process.env.GROQ_API_KEY = '';
process.env.DATABASE_URL = '';

import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import test, { after, before } from 'node:test';

// A fake channel service that records what it was asked to send.
const outbox: { communicationId: string; message: string }[] = [];
let channelUp = true;
const channel = createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d)).on('end', () => {
    if (channelUp) outbox.push(JSON.parse(body));
    res.writeHead(channelUp ? 202 : 503).end();
  });
});
await new Promise<void>((r) => channel.listen(0, r));
process.env.CHANNEL_SERVICE_URL = `http://127.0.0.1:${(channel.address() as AddressInfo).port}`;

const { createApp } = await import('../src/app.ts');
const { db } = await import('../src/db/index.ts');
const { migrate } = await import('../src/db/migrate.ts');
const { sign } = await import('../src/lib/crypto.ts');
const { tick } = await import('../src/lib/scheduler.ts');

let server: Server;
let base = '';
before(async () => {
  await migrate();
  await new Promise<void>((r) => { server = createApp().listen(0, () => r()); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});
after(async () => {
  server.closeAllConnections();
  server.close();
  channel.closeAllConnections();
  channel.close();
  await db.close();
});

const PASSWORD = 'correct horse battery';
class Client {
  cookie = '';
  async call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const res = await fetch(base + path, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', ...(this.cookie && { Cookie: this.cookie }), ...headers },
    });
    const set = res.headers.getSetCookie()[0];
    if (set) this.cookie = set.split(';')[0]!;
    const text = await res.text();
    return { status: res.status, set, body: text.startsWith('{') || text.startsWith('[') || text === 'null' ? JSON.parse(text) : text };
  }
  async signUp(email: string, sampleData = false) {
    const r = await this.call('POST', '/auth/signup', { name: 'Asha', workspace: 'Brand', email, password: PASSWORD, sampleData });
    assert.equal(r.status, 201);
    return this;
  }
}
const receipt = (communicationId: string, event: string, secret = 'test-secret') => {
  const body = JSON.stringify({ communicationId, event, timestamp: new Date().toISOString() });
  return fetch(`${base}/receipts`, { method: 'POST', body, headers: { 'X-Signature': sign(body, secret) } });
};
const until = async (fn: () => Promise<boolean>) => {
  for (let i = 0; i < 100; i++) { if (await fn()) return; await new Promise((r) => setTimeout(r, 20)); }
  assert.fail('timed out');
};
async function makeCampaign(c: Client, shoppers: { name: string; opted_out?: boolean }[]) {
  for (const [i, s] of shoppers.entries()) {
    const r = await c.call('POST', '/shoppers', { ...s, email: `s${i}-${Math.random()}@example.com` });
    assert.equal(r.status, 201);
  }
  const seg = await c.call('POST', '/segments', { name: 'All', rules: { match: 'all', conditions: [] } });
  const camp = await c.call('POST', '/campaigns', { name: 'Hi', segment_id: seg.body.id, channel: 'sms', message_template: 'Hi {{ name }}!' });
  assert.equal(camp.status, 201);
  return camp.body.id as string;
}

test('every CRM route needs a session', async () => {
  const c = new Client();
  for (const p of ['overview', 'shoppers', 'segments', 'campaigns', 'signs', 'silence', 'deals', 'tasks', 'account/sessions', 'events', 'shoppers/export.csv']) {
    assert.equal((await c.call('GET', `/${p}`)).status, 401, p);
  }
  assert.equal((await c.call('GET', '/auth/me')).body, null);
});

test('sign up, sign out, sign in', async () => {
  const c = await new Client().signUp('asha@example.com');
  assert.equal((await c.call('GET', '/auth/me')).body.email, 'asha@example.com');
  const old = c.cookie;
  const out = await c.call('POST', '/auth/signout');
  assert.match(out.set!, /Expires=Thu, 01 Jan 1970/);
  c.cookie = old;
  assert.equal((await c.call('GET', '/auth/me')).body, null, 'the token is dead on the server, not just in the browser');

  const wrong = await c.call('POST', '/auth/signin', { email: 'asha@example.com', password: 'nope' });
  const unknown = await c.call('POST', '/auth/signin', { email: 'nobody@example.com', password: 'nope' });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.body, unknown.body);
  const ok = await c.call('POST', '/auth/signin', { email: ' ASHA@example.com ', password: PASSWORD });
  assert.equal(ok.status, 204);
  assert.match(ok.set!, /HttpOnly/);
  assert.match(ok.set!, /SameSite=Lax/);
  assert.equal((await c.call('POST', '/auth/signup', { name: 'A', workspace: 'B', email: 'Asha@example.com', password: PASSWORD })).status, 409);
});

test('passwords and session tokens are stored hashed', async () => {
  const c = await new Client().signUp('hash@example.com');
  const [u] = await db.query(`select password_hash from users where email = 'hash@example.com'`);
  assert.match(u!.password_hash, /^scrypt\$/);
  const token = c.cookie.split('=')[1]!;
  const rows = await db.query('select token_hash from sessions');
  assert.ok(rows.every((r) => r.token_hash !== token));
});

test('a reset link works once and signs out other devices', async () => {
  const c = await new Client().signUp('reset@example.com');
  const lines: string[] = [];
  const log = console.log;
  console.log = (s: string) => void lines.push(s);
  try {
    assert.equal((await new Client().call('POST', '/auth/forgot', { email: 'nobody@example.com' })).status, 204);
    assert.equal((await new Client().call('POST', '/auth/forgot', { email: 'reset@example.com' })).status, 204);
    await until(async () => lines.some((l) => l.includes('reset#')));
  } finally { console.log = log; }
  assert.equal(lines.filter((l) => l.includes('reset#')).length, 1);
  const token = /reset#(\S+)/.exec(lines.join('\n'))![1];
  const fresh = new Client();
  assert.equal((await fresh.call('POST', '/auth/reset', { token, password: 'another long password' })).status, 204);
  assert.equal((await c.call('GET', '/auth/me')).body, null);
  assert.equal((await fresh.call('GET', '/auth/me')).body.email, 'reset@example.com');
  assert.equal((await new Client().call('POST', '/auth/reset', { token, password: 'another long password' })).status, 400);
});

test('writes from another site are refused', async () => {
  const c = await new Client().signUp('origin@example.com');
  const body = { title: 'x' };
  assert.equal((await c.call('POST', '/tasks', body, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await c.call('POST', '/tasks', body, { Origin: 'http://localhost:5173' })).status, 201);
});

test('one workspace cannot reach another', async () => {
  const a = await new Client().signUp('a@example.com');
  const b = await new Client().signUp('b@example.com');
  const campaign = await makeCampaign(a, [{ name: 'Private Person' }]);
  const shopper = (await a.call('GET', '/shoppers')).body.rows[0].customer_id;
  const segment = (await a.call('GET', '/segments')).body[0].id;
  const deal = (await a.call('POST', '/deals', { title: 'd', customer_id: shopper, value: 10 })).body.id;
  const task = (await a.call('POST', '/tasks', { title: 't', customer_id: shopper })).body.id;
  const note = (await a.call('POST', `/shoppers/${shopper}/notes`, { body: 'n' })).body.id;
  const session = (await a.call('GET', '/account/sessions')).body[0].id;
  const rules = { match: 'all', conditions: [] };
  const draft = { name: 'x', segment_id: segment, channel: 'sms', message_template: 'x' };
  const attempts: [string, string, unknown?][] = [
    ['GET', `/shoppers/${shopper}`], ['PATCH', `/shoppers/${shopper}`, { name: 'Hacked' }], ['DELETE', `/shoppers/${shopper}`],
    ['POST', `/shoppers/${shopper}/orders`, { amount: 5, item: 'x' }], ['POST', `/shoppers/${shopper}/notes`, { body: 'x' }],
    ['DELETE', `/shoppers/${shopper}/notes/${note}`], ['PUT', `/segments/${segment}`, { name: 'x', rules }], ['DELETE', `/segments/${segment}`],
    ['GET', `/campaigns/${campaign}`], ['PUT', `/campaigns/${campaign}`, draft], ['DELETE', `/campaigns/${campaign}`],
    ['POST', `/campaigns/${campaign}/send`], ['POST', `/campaigns/${campaign}/schedule`, { at: new Date(Date.now() + 1e6).toISOString() }],
    ['POST', `/campaigns/${campaign}/unschedule`], ['POST', '/campaigns', draft],
    ['POST', '/deals', { title: 'x', customer_id: shopper, value: 1 }], ['PATCH', `/deals/${deal}`, { stage: 'won' }], ['DELETE', `/deals/${deal}`],
    ['POST', '/tasks', { title: 'x', customer_id: shopper }], ['PATCH', `/tasks/${task}`, { done: true }], ['DELETE', `/tasks/${task}`],
    ['POST', `/signs/${shopper}`], ['POST', `/silence/${shopper}`],
  ];
  for (const [m, p, body] of attempts) assert.equal((await b.call(m, p, body)).status, 404, `${m} ${p}`);
  await b.call('DELETE', `/account/sessions/${session}`);
  assert.equal((await a.call('GET', '/auth/me')).body.email, 'a@example.com');
  assert.equal((await b.call('GET', '/shoppers')).body.total, 0);
  assert.equal((await a.call('GET', `/shoppers/${shopper}`)).body.shopper.name, 'Private Person');
});

test('a campaign goes out once, skips opt-outs and follows its receipts', async () => {
  const c = await new Client().signUp('send@example.com');
  const id = await makeCampaign(c, [{ name: 'Priya Shah' }, { name: '$& Money' }, { name: 'Left Alone', opted_out: true }]);
  outbox.length = 0;
  const sends = await Promise.all([1, 2, 3].map(() => c.call('POST', `/campaigns/${id}/send`)));
  assert.deepEqual(sends.map((s) => s.status).sort(), [200, 409, 409]);
  await until(async () => outbox.length === 2);
  assert.deepEqual(outbox.map((m) => m.message).sort(), ['Hi $&!', 'Hi Priya!']);

  const [first, second] = outbox.map((m) => m.communicationId) as [string, string];
  assert.equal((await receipt(first, 'sent', 'wrong')).status, 401);
  await receipt(first, 'opened'); // arrives before "delivered"
  await receipt(first, 'delivered');
  await receipt(first, 'sent');
  await receipt(first, 'failed'); // nonsense after an open
  let view = (await c.call('GET', `/campaigns/${id}`)).body;
  assert.equal(view.messages.find((m: any) => m.id === first).status, 'opened');
  assert.deepEqual([view.campaign.sent, view.campaign.delivered, view.campaign.opened, view.campaign.failed], [1, 1, 1, 0]);
  assert.equal(view.campaign.status, 'sending');
  await receipt(second, 'failed');
  view = (await c.call('GET', `/campaigns/${id}`)).body;
  assert.equal(view.campaign.status, 'completed');
  assert.equal(view.campaign.failed, 1);
  assert.equal((await c.call('PUT', `/campaigns/${id}`, { name: 'x', segment_id: view.campaign.segment_id, channel: 'sms', message_template: 'x' })).status, 409);
});

test('messages fail visibly when the channel is down', async () => {
  const c = await new Client().signUp('down@example.com');
  const id = await makeCampaign(c, [{ name: 'Priya Shah' }]);
  channelUp = false;
  const err = console.error; console.error = () => {};
  try {
    await c.call('POST', `/campaigns/${id}/send`);
    await until(async () => (await c.call('GET', `/campaigns/${id}`)).body.campaign.status === 'completed');
  } finally { channelUp = true; console.error = err; }
  assert.equal((await c.call('GET', `/campaigns/${id}`)).body.messages[0].failure_reason, 'channel_unreachable');
});

test('a scheduled campaign waits, then sends', async () => {
  const c = await new Client().signUp('later@example.com');
  const id = await makeCampaign(c, [{ name: 'Priya Shah' }]);
  assert.equal((await c.call('POST', `/campaigns/${id}/schedule`, { at: '2020-01-01T00:00:00Z' })).status, 400);
  assert.equal((await c.call('POST', `/campaigns/${id}/schedule`, { at: new Date(Date.now() + 60_000).toISOString() })).body.status, 'scheduled');
  await tick();
  assert.equal((await c.call('GET', `/campaigns/${id}`)).body.campaign.status, 'scheduled');
  await db.query(`update campaigns set scheduled_at = now() - interval '1 second' where id = $1`, [id]);
  await tick();
  assert.equal((await c.call('GET', `/campaigns/${id}`)).body.campaign.status, 'sending');
});

test('segment values are data, never SQL', async () => {
  const c = await new Client().signUp('rules@example.com');
  await c.call('POST', '/shoppers', { name: 'One', email: 'one@example.com', city: '100%' });
  await c.call('POST', '/shoppers', { name: 'Two', email: 'two@example.com', city: 'Pune' });
  const count = async (field: string, op: string, value: unknown) =>
    (await c.call('POST', '/segments/preview', { rules: { match: 'all', conditions: [{ field, op, value }] } }));
  assert.equal((await count('city', 'eq', "' or 1=1 --")).body.n, 0);
  assert.equal((await count('city', 'contains', '%')).body.n, 1);
  assert.equal((await count('city', 'eq', 'pune')).body.n, 1);
  assert.equal((await count('password_hash', 'eq', 'x')).status, 400);
  assert.equal((await count('total_spend', 'contains', 'x')).status, 400);
  assert.equal((await count('total_spend', 'gt', 'x')).status, 400);
});

test('import skips duplicates and export defuses formulas', async () => {
  const c = await new Client().signUp('csv@example.com');
  const rows = [{ name: '=HYPERLINK("x")', email: 'f@example.com' }, { name: 'B', email: 'B@example.com' }, { name: 'B again', email: 'b@example.com' }];
  assert.deepEqual((await c.call('POST', '/shoppers/import', { rows })).body, { added: 2, skipped: 1 });
  assert.deepEqual((await c.call('POST', '/shoppers/import', { rows })).body, { added: 0, skipped: 3 });
  assert.match((await c.call('GET', '/shoppers/export.csv')).body, /"'=HYPERLINK/);
});

test('the sample brand fills every screen', async () => {
  const c = new Client();
  assert.equal((await c.call('POST', '/auth/demo')).status, 204);
  assert.equal((await c.call('GET', '/shoppers')).body.total, 60);
  const o = (await c.call('GET', '/overview')).body;
  assert.equal(o.months.length, 12);
  assert.ok(o.totals.orders_30 > 0 && o.slipping.length === 5 && o.activity.length === 14 && o.channels.length === 3 && o.tasks.length === 4);
  assert.equal((await c.call('GET', '/deals')).body.length, 7);
  assert.ok((await c.call('GET', '/silence')).body.length > 5);
  assert.equal((await c.call('POST', '/signs')).body.read, 60);
  const signs = (await c.call('GET', '/signs')).body;
  assert.ok(new Set(signs.map((s: any) => s.archetype_name)).size >= 5);
  const read = (await c.call('POST', '/segments/read', { prompt: 'Loyalists inactive 45 days' })).body;
  assert.equal(read.source, 'rules');
  const plan = (await c.call('POST', '/drops/plan', { collection: 'Winter Noir', vibe: 'Luxe' })).body;
  const other = await new Client().signUp('brand@example.com');
  assert.match((await other.call('POST', '/campaigns/copy', { goal: 'linen is back', channel: 'whatsapp' })).body.message, /note from Brand\./, 'drafts use the brand\'s own name');
  assert.ok(plan.waves.every((w: any) => w.audience > 0));
  assert.equal((await c.call('POST', '/drops', { collection: 'Winter Noir', waves: plan.waves })).body.campaigns.length, 3);

  await db.query(`update workspaces set created_at = now() - interval '2 days' where is_demo`);
  await tick();
  assert.equal((await c.call('GET', '/auth/me')).body, null, 'demo workspaces are cleared after a day');
});
