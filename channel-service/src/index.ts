import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));

interface SendRequest {
  communicationId: string;
  channel: string;
  message: string;
  callbackUrl: string;
}

const rand = (min: number, max: number) => Math.random() * (max - min) + min;
const chance = (p: number) => Math.random() < p;

function sendEvent(callbackUrl: string, communicationId: string, event: string, extra: Record<string, unknown> = {}) {
  fetch(callbackUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ communicationId, event, timestamp: new Date().toISOString(), ...extra }),
  }).catch((err) => console.error('Failed to call back CRM for', communicationId, err.message));
}

/**
 * Stubbed channel: doesn't deliver anything for real. Acknowledges the send
 * immediately, then simulates a realistic lifecycle of events on randomised
 * delays, reporting each one back to the CRM via callbackUrl.
 *
 * Lifecycle: sent -> delivered -> opened -> clicked, with a chance of
 * "failed" at the outset or at the delivery step.
 */
app.post('/send', (req, res) => {
  const { communicationId, callbackUrl } = req.body as SendRequest;

  if (!communicationId || !callbackUrl) {
    return res.status(400).json({ error: 'communicationId and callbackUrl are required' });
  }

  res.status(202).json({ status: 'queued' });

  // ~5% of sends fail outright (e.g. invalid number / bounced address).
  if (chance(0.05)) {
    setTimeout(
      () => sendEvent(callbackUrl, communicationId, 'failed', { reason: 'invalid_recipient' }),
      rand(300, 1000)
    );
    return;
  }

  setTimeout(() => {
    sendEvent(callbackUrl, communicationId, 'sent');

    // ~90% of sent messages get delivered; the rest fail at delivery.
    if (chance(0.9)) {
      setTimeout(() => {
        sendEvent(callbackUrl, communicationId, 'delivered');

        // ~50% of delivered messages get opened.
        if (chance(0.5)) {
          setTimeout(() => {
            sendEvent(callbackUrl, communicationId, 'opened');

            // ~35% of opened messages get clicked.
            if (chance(0.35)) {
              setTimeout(
                () => sendEvent(callbackUrl, communicationId, 'clicked'),
                rand(1000, 5000)
              );
            }
          }, rand(2000, 8000));
        }
      }, rand(1000, 3000));
    } else {
      setTimeout(
        () => sendEvent(callbackUrl, communicationId, 'failed', { reason: 'delivery_failed' }),
        rand(1000, 3000)
      );
    }
  }, rand(500, 1500));
});

const port = process.env.PORT ?? 4001;
app.listen(port, () => console.log(`Channel service listening on :${port}`));
