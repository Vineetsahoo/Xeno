import 'dotenv/config';
import { z } from 'zod';

const blank = (v: unknown) => (v === '' ? undefined : v);
const optional = z.preprocess(blank, z.string().optional());

const parsed = z
  .object({
    NODE_ENV: z.string().default('development'),
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: optional,
    DATABASE_SSL: z.enum(['require', 'disable']).default('require'),
    DATABASE_CA: optional,
    WEB_ORIGIN: z.url().default('http://localhost:5173'),
    CHANNEL_SECRET: optional,
    CHANNEL_SERVICE_URL: z.url().default('http://localhost:4001'),
    GROQ_API_KEY: optional,
    GROQ_MODEL: z.string().default('openai/gpt-oss-120b'),
    SMTP_URL: optional,
    MAIL_FROM: z.string().default('Wear Theory <hello@localhost>'),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  })
  .parse(process.env);

export const isProduction = parsed.NODE_ENV === 'production';

if (isProduction) {
  const missing = (['DATABASE_URL', 'CHANNEL_SECRET'] as const).filter((k) => !parsed[k]);
  if (missing.length) throw new Error(`Set ${missing.join(' and ')} before running in production`);
  if (parsed.CHANNEL_SECRET!.length < 32) throw new Error('CHANNEL_SECRET must be at least 32 characters');
}

export const env = {
  ...parsed,
  WEB_ORIGIN: new URL(parsed.WEB_ORIGIN).origin,
  // Local-only default. Production refuses to start without a real one.
  CHANNEL_SECRET: parsed.CHANNEL_SECRET ?? 'local-development-channel-secret',
};
