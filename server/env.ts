import 'dotenv/config';

const read = (key: string) => process.env[key]?.trim() || undefined;

export const isProduction = process.env.NODE_ENV === 'production';
export const isTest = process.env.NODE_ENV === 'test';
export const env = {
  PORT: Number(read('PORT') ?? 4000),
  DATABASE_URL: read('DATABASE_URL'),
  GROQ_API_KEY: read('GROQ_API_KEY'),
  GROQ_MODEL: read('GROQ_MODEL') ?? 'openai/gpt-oss-120b',
  SMTP_URL: read('SMTP_URL'),
  MAIL_FROM: read('MAIL_FROM') ?? 'Wear Theory <hello@localhost>',
};
