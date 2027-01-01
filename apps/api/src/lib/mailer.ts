import nodemailer from 'nodemailer';
import { env, isProduction } from '../env.ts';

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;
if (!transport && isProduction) console.warn('[mail] SMTP_URL is not set, so password reset emails cannot be sent');

export async function sendPasswordReset(to: string, name: string, token: string) {
  // The token sits in the fragment, which browsers never send to servers or in Referer.
  const link = `${env.WEB_ORIGIN}/reset#${token}`;
  if (!transport) {
    if (!isProduction) console.log(`\n[mail] Password reset for ${to}\n       ${link}\n`);
    return;
  }
  await transport.sendMail({
    from: env.MAIL_FROM,
    to,
    subject: 'Reset your Wear Theory password',
    text: `Hi ${name},\n\nChoose a new password here:\n${link}\n\nThe link works once and expires in 30 minutes. If you didn't ask for it, you can ignore this email and nothing will change.\n\nWear Theory`,
  });
}
