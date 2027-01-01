/**
 * A stand-in for WhatsApp, SMS, email and RCS. Nothing is delivered. It accepts a
 * message, then reports a believable sequence of events back to the CRM:
 * sent, delivered, opened, clicked, with failures along the way.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import 'dotenv/config';
import express from 'express';
import { dispatchSchema, type Channel, type Receipt } from '@wear-theory/shared';

const { PORT = '4001', CRM_URL = 'http://localhost:4000', NODE_ENV, CHANNEL_SECRET } = process.env;
if (NODE_ENV === 'production' && (CHANNEL_SECRET?.length ?? 0) < 32) throw new Error('Set CHANNEL_SECRET (32+ characters) before running in production');
const secret = CHANNEL_SECRET || 'local-development-channel-secret';
const sign = (body: string) => createHmac('sha256', secret).update(body).digest('hex');

// How each channel tends to behave: share opened, share of those clicked.
const HABITS: Record<Channel, { open: number; click: number }> = {
  whatsapp: { open: 0.78, click: 0.38 }, rcs: { open: 0.62, click: 0.32 },
  sms: { open: 0.55, click: 0.16 }, email: { open: 0.38, click: 0.28 },
};
const wait = (min: number, max: number) => new Promise((r) => setTimeout(r, min + Math.random() * (max - min)));
const chance = (p: number) => Math.random() < p;

async function report(communicationId: string, event: Receipt['event'], reason?: string) {
  const body = JSON.stringify({ communicationId, event, timestamp: new Date().toISOString(), reason } satisfies Receipt);
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await wait(500 * 2 ** attempt, 800 * 2 ** attempt);
    try {
      const res = await fetch(`${CRM_URL}/api/receipts`, {
        method: 'POST', body, headers: { 'Content-Type': 'application/json', 'X-Signature': sign(body) }, signal: AbortSignal.timeout(8_000),
      });
      if (res.ok || res.status < 500) return;
    } catch { /* try again */ }
  }
  console.error(`[channel] gave up reporting "${event}" for ${communicationId}`);
}

async function simulate(id: string, channel: Channel) {
  await wait(400, 2_200);
  if (chance(0.05)) return report(id, 'failed', 'invalid_recipient');
  await report(id, 'sent');
  await wait(800, 3_000);
  if (chance(0.06)) return report(id, 'failed', 'delivery_failed');
  await report(id, 'delivered');
  if (!chance(HABITS[channel].open)) return;
  await wait(1_500, 9_000);
  await report(id, 'opened');
  if (!chance(HABITS[channel].click)) return;
  await wait(1_000, 6_000);
  await report(id, 'clicked');
}

const app = express().disable('x-powered-by');
app.get('/health', (_req, res) => void res.json({ ok: true }));
app.post('/send', express.text({ type: '*/*', limit: '8kb' }), (req, res) => {
  const body = typeof req.body === 'string' ? req.body : '';
  const expected = Buffer.from(sign(body)), given = Buffer.from(req.get('x-signature') ?? '');
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return void res.status(401).json({ error: 'Bad signature' });
  const message = dispatchSchema.safeParse(JSON.parse(body));
  if (!message.success) return void res.status(400).json({ error: 'Invalid message' });
  res.status(202).json({ status: 'queued' });
  void simulate(message.data.communicationId, message.data.channel);
});
app.listen(Number(PORT), () => console.log(`[channel] simulator on http://localhost:${PORT}, reporting to ${CRM_URL}`));
