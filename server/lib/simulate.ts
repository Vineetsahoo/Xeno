/**
 * The stand-in for WhatsApp, SMS, email, RCS and the people on the other end.
 * It decides what will happen to a message, and when, at the moment it is sent.
 */
import type { Channel } from '#shared';

const HABITS: Record<Channel, { open: number; click: number; reply: number }> = {
  whatsapp: { open: 0.8, click: 0.45, reply: 0.34 }, rcs: { open: 0.64, click: 0.36, reply: 0.2 },
  sms: { open: 0.55, click: 0.2, reply: 0.16 }, email: { open: 0.42, click: 0.3, reply: 0.08 },
};
const chance = (p: number) => Math.random() < p;
const between = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;
const at = (start: number, seconds: number) => new Date(start + seconds * 1000).toISOString();

const ANSWERS = [
  "Oh I've been waiting for this. Do you still have my size?", 'How long can you hold one for me?', 'Is this the heavier fabric or the lighter one?',
  "Love it. Can I come and try it on Saturday?", "Is there anything similar in a darker colour?", 'Yes please! What would it cost with delivery?',
  'Can I see it in person first?', "I'm travelling till Monday, can you keep one aside?",
];

export function journey(channel: Channel, start: number) {
  const h = HABITS[channel];
  const sent = between(0.6, 4);
  const plan: { sent_at: string; delivered_at?: string; opened_at?: string; clicked_at?: string; failed_at?: string; failure_reason?: string; reply?: { body: string; at: string } } = { sent_at: at(start, sent) };
  const arrived = sent + between(0.8, 3.5);
  if (chance(0.05)) return { ...plan, failed_at: at(start, arrived), failure_reason: pick(['invalid_recipient', 'delivery_failed']) };
  plan.delivered_at = at(start, arrived);
  if (!chance(h.open)) return plan;
  const opened = arrived + between(1.5, 12);
  plan.opened_at = at(start, opened);
  if (chance(h.click)) plan.clicked_at = at(start, opened + between(1, 7));
  if (chance(h.reply)) plan.reply = { body: pick(ANSWERS), at: at(start, opened + between(5, 20)) };
  return plan;
}

/** What a client writes back to a one-to-one message, from what it was about. */
export function answer(said: string, size: string | null, turn: number): { body: string; after: number } | null {
  if (turn >= 4) return null;
  const s = said.toLowerCase();
  const body =
    /(saturday|sunday|tomorrow|today|visit|come (in|by)|drop (in|by)|try (it|them) on|appointment|\d\s?(am|pm))/.test(s) ? pick(["That works. I'll be there around 4.", 'Perfect, see you then!', 'Can we make it a little later, maybe 5?'])
    : /(hold|aside|reserve|kept|keep one)/.test(s) ? pick(['Thank you! I can pick it up this week.', "You're the best. I'll come by Saturday."])
    : /(₹|rs\.?\s?\d|price|cost|\d,\d{3})/.test(s) ? pick(["That's fine. Can I pay when I collect it?", "Alright, let's do it.", 'A little more than I planned, but yes.'])
    : /(size|fit|measure|length|sleeve)/.test(s) ? (size ? `I'm usually a ${size}, but I like the sleeves long.` : "I'm between sizes, so whichever is roomier.")
    : /\?/.test(s) ? pick(['Yes, that would be great.', "Yes please. Whenever you're free.", 'I think so. Could you send me a photo?'])
    : /(thank|sorry|welcome|pleasure)/.test(s) ? pick(['Thank you, really appreciate it.', 'No worries at all!'])
    : pick(['Sounds good to me.', "Lovely, thank you for letting me know.", 'Great. Keep me posted!']);
  return { body, after: between(3.5, 8) };
}
