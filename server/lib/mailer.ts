import nodemailer from 'nodemailer';
import { env, isProduction } from '../env.ts';

/** False when a reset email could not be sent, so the site can say so up front. */
export const canEmail = Boolean(env.SMTP_URL) || !isProduction;

export async function sendPasswordReset(to: string, name: string, origin: string, token: string) {
  // The token sits in the fragment, which browsers never send to servers or in Referer.
  const link = `${origin}/reset#${token}`;
  if (!env.SMTP_URL) return console.log(`\n[mail] Password reset for ${to}\n       ${link}\n`);
  await nodemailer.createTransport(env.SMTP_URL).sendMail({
    from: env.MAIL_FROM, to, subject: 'Reset your Wear Theory password',
    text: `Hi ${name},\n\nChoose a new password here:\n${link}\n\nThe link works once and expires in 30 minutes. If you didn't ask for it, you can ignore this email and nothing will change.\n\nWear Theory`,
  });
}
