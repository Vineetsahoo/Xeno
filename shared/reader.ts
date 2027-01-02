/**
 * The built-in reader: plain rules that do the same jobs as the language model.
 * They run when no GROQ_API_KEY is set, when Groq is down, and in the browser
 * for the live demo on the landing page.
 */
import { CITIES, type Archetype, type Channel, type Shopper, type SilenceInsight } from './domain.ts';
import type { SegmentCondition, SegmentRules, Wave } from './schemas.ts';

type Stats = Pick<Shopper, 'total_spend' | 'total_orders' | 'avg_order_value' | 'days_since_last_order' | 'city'>;

const money = (raw: string, unit?: string) => {
  const n = Number(raw.replace(/,/g, ''));
  if (/^k/i.test(unit ?? '')) return n * 1_000;
  if (/^(l|lakh)/i.test(unit ?? '')) return n * 100_000;
  return n;
};
const DAYS: Record<string, number> = { day: 1, week: 7, month: 30, year: 365 };
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

const MORE = '(?:over|above|more than|at least|upwards of|greater than|>=?)';
const LESS = '(?:under|below|less than|at most|up to|fewer than|<=?)';
const AMOUNT = '(?:₹|rs\\.?|inr)?\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(k\\b|lakhs?\\b|l\\b)?';

/** "Mumbai shoppers who spent over 5k and went quiet 30+ days" -> segment rules. */
export function readAudience(input: string): SegmentRules {
  const s = ` ${input.toLowerCase().replace(/\s+/g, ' ')} `;
  const out: SegmentCondition[] = [];
  const add = (field: SegmentCondition['field'], op: SegmentCondition['op'], value: string | number) => {
    if (!out.some((c) => c.field === field && c.op === op)) out.push({ field, op, value });
  };

  // Recency first, and cut it out so "45 days" is never read as an amount.
  const window = /(\d+)\s*\+?\s*(day|week|month|year)s?/.exec(s);
  let rest = s;
  if (window) {
    const days = Number(window[1]) * DAYS[window[2]!]!;
    const before = s.slice(0, window.index);
    const recent = /(in|within|during) the (last|past)\s*$|(last|past|within)\s*$/.test(before) &&
      !/(haven'?t|hasn'?t|not|no orders?|without|inactive|quiet|silent|lapsed)/.test(before);
    add('days_since_last_order', recent ? 'lte' : 'gt', days);
    rest = before.replace(new RegExp(`${MORE}\\s*$`), '') + s.slice(window.index + window[0].length);
  }

  let m = new RegExp(`(?:average|avg)[^.\\d]*?(${MORE}|${LESS})\\s*${AMOUNT}`).exec(rest);
  if (m) {
    add('avg_order_value', new RegExp(LESS).test(m[1]!) ? 'lt' : 'gt', money(m[2]!, m[3]));
    rest = rest.replace(m[0], ' ');
  }

  if (/never (ordered|bought|purchased)|no orders|zero orders|prospects?/.test(rest)) add('total_orders', 'eq', 0);
  else if (/first[- ]time|one[- ]time|single order|only once|ordered once/.test(rest)) add('total_orders', 'eq', 1);
  m = /(\d+)\s*(\+|or more)\s*(orders?|purchases?)/.exec(rest);
  if (m) add('total_orders', 'gte', Number(m[1]));
  m ??= new RegExp(`(${MORE}|${LESS})\\s*(\\d+)\\s*(?:orders?|purchases?)`).exec(rest);
  if (m && !m[3]?.startsWith('order') && !m[3]?.startsWith('purchase')) {
    const less = new RegExp(LESS).test(m[1]!);
    const loose = /at least|at most|up to|=/.test(m[1]!);
    add('total_orders', less ? (loose ? 'lte' : 'lt') : loose ? 'gte' : 'gt', Number(m[2]));
  }
  if (m) rest = rest.replace(m[0], ' ');

  m = new RegExp(`(${MORE}|${LESS})\\s*${AMOUNT}`).exec(rest);
  if (m) add('total_spend', new RegExp(LESS).test(m[1]!) ? 'lt' : 'gt', money(m[2]!, m[3]));
  else if (/(big|high|top|heavy)[- ](spend|value)|vips?\b|best (customers|shoppers)/.test(rest)) add('total_spend', 'gte', 25000);
  else if (/low[- ](spend|value)/.test(rest)) add('total_spend', 'lt', 8000);

  if (/\b(loyal|loyalists?|regulars?|repeat)\b/.test(rest) && !out.some((c) => c.field === 'total_orders')) add('total_orders', 'gte', 4);
  if (!window) {
    if (/dormant|lapsed|gone quiet|went quiet|silent|inactive|lost/.test(rest)) add('days_since_last_order', 'gt', 90);
    else if (/cooling|slipping|drifting/.test(rest)) add('lifecycle', 'eq', 'cooling');
    else if (/\b(active|recent)\b/.test(rest)) add('days_since_last_order', 'lte', 45);
  }

  const cities = CITIES.filter((c) => s.includes(c.toLowerCase()) || (c === 'Bengaluru' && s.includes('bangalore')));
  const not = /(?:not|outside|except)\s+(?:in |from )?\w*$/;
  for (const c of cities) {
    const at = s.indexOf(c.toLowerCase());
    out.push({ field: 'city', op: at > 0 && not.test(s.slice(0, at)) ? 'neq' : 'eq', value: c });
  }

  const onlyCities = out.length > 1 && out.every((c) => c.field === 'city' && c.op === 'eq');
  return { match: onlyCities || / or (?!more)/.test(s.replace(/or more/g, '')) && cities.length < 2 ? 'any' : 'all', conditions: out };
}

const VOICE: Record<Channel, (goal: string, brand: string) => string> = {
  whatsapp: (g, b) => `Hi {{name}}, a quick note from ${b}. ${g} Reply here and we'll set your size aside.`,
  sms: (g, b) => `{{name}}, ${g} ${b}. Reply STOP to opt out.`,
  email: (g, b) => `Hi {{name}},\n\n${g}\n\nWe picked you for this one because of what you've bought before. If anything catches your eye, reply and a stylist will help with sizing.\n\n${b}`,
  rcs: (g) => `Hi {{name}}. ${g} Tap to see it, or reply with your size.`,
};

export function writeCopy(goal: string, channel: Channel, brand = 'Wear Theory'): string {
  const g = goal.trim().replace(/[.!\s]+$/, '');
  return VOICE[channel](`${g.charAt(0).toUpperCase()}${g.slice(1)}.`, brand);
}

const SIGNS: Record<string, Omit<Archetype, 'archetype_name'>> = {
  'The Big Spender': { symbol: '▲', description: 'Large baskets, and not shy about it.', messaging_tip: 'Offer first access. Leave price out of it.' },
  'The Loyalist': { symbol: '◆', description: 'Keeps coming back, close to every season.', messaging_tip: 'Write like you know them. You do.' },
  'The Considered Buyer': { symbol: '◈', description: 'Few orders, each one chosen carefully.', messaging_tip: 'Send fabric and fit details, then wait.' },
  'The Occasion Dresser': { symbol: '✦', description: 'One serious purchase, likely for an event.', messaging_tip: 'Reach out ahead of wedding and festive season.' },
  'The Trend Chaser': { symbol: '△', description: 'Small, frequent orders and always recent.', messaging_tip: 'Lead with what landed this week.' },
  'The Quiet Regular': { symbol: '◉', description: 'Steady orders, never makes a fuss.', messaging_tip: 'A short thank-you goes further than an offer.' },
  'The Minimalist': { symbol: '○', description: 'Buys little and keeps the basket small.', messaging_tip: 'One product, one line, no bundle.' },
  'The Dormant Dreamer': { symbol: '◇', description: 'Bought before, then drifted off.', messaging_tip: 'Ask what changed before you pitch.' },
  'The Window Shopper': { symbol: '⬡', description: 'On the list but has never ordered.', messaging_tip: 'Help with sizing. That is usually the blocker.' },
};

export const SIGN_NAMES = Object.keys(SIGNS);

export function readSign(s: Stats): Archetype {
  const days = s.days_since_last_order;
  const name =
    s.total_orders === 0 || days === null ? 'The Window Shopper'
    : s.total_spend >= 45000 ? 'The Big Spender'
    : days > 150 ? 'The Dormant Dreamer'
    : s.total_orders >= 5 ? 'The Loyalist'
    : s.total_orders === 1 && s.avg_order_value >= 9000 ? 'The Occasion Dresser'
    : s.total_orders >= 3 && days <= 45 ? 'The Trend Chaser'
    : s.total_orders >= 3 ? 'The Quiet Regular'
    : s.avg_order_value >= 8000 ? 'The Considered Buyer'
    : 'The Minimalist';
  return { archetype_name: name, ...SIGNS[name]! };
}

export function readSilence(s: Stats, brand = 'Wear Theory'): SilenceInsight {
  const d = s.days_since_last_order;
  if (d === null) {
    return {
      theory: `On the list${s.city ? ` from ${s.city}` : ''} but has never placed an order, so something stopped them before checkout.`,
      break_through: 'Take away the risk: offer sizing help or an easy exchange on a first piece.',
      draft_message: 'Hi {{name}}, not sure which size to start with? Tell us what you usually wear and a stylist will match it.',
    };
  }
  if (s.total_orders === 1) {
    return {
      theory: `One order worth ${inr(s.total_spend)}, then ${d} days of nothing. The first piece may not have given them a reason to return.`,
      break_through: 'Ask how that piece has worn before showing them anything new.',
      draft_message: `Hi {{name}}, how has your first ${brand} piece held up? We read every reply, good or bad.`,
    };
  }
  return d > 90
    ? {
        theory: `${s.total_orders} orders and ${inr(s.total_spend)} spent, then a full stop ${d} days ago. That is a habit breaking, not a slow month.`,
        break_through: 'A personal note from a named person, with no discount in it.',
        draft_message: `Hi {{name}}, we noticed it's been a while. Nothing to sell today. Is there something we could have done better?`,
      }
    : {
        theory: `Still within a normal gap at ${d} days, but none of our messages have landed. It could be the channel rather than the brand.`,
        break_through: 'Try a different channel, and keep it to one line.',
        draft_message: 'Hi {{name}}, a few new pieces in your usual size just came in. Want us to hold one?',
      };
}

const TONE: Record<string, { line: string; hook: string }> = {
  Minimal: { line: 'pared back to the pieces that do the work', hook: 'Fewer pieces, better cut.' },
  Bold: { line: 'built to be seen from across the street', hook: 'Loud on purpose.' },
  Seasonal: { line: 'timed for the weather you actually get', hook: 'Made for the next eight weeks.' },
  Luxe: { line: 'made slowly, in small numbers', hook: 'Cut in small numbers.' },
  Street: { line: 'made for the walk, not the runway', hook: 'Built to be worn hard.' },
  Resort: { line: 'light enough to pack twice', hook: 'Packs small, wears easy.' },
};

export function planDrop(collection: string, vibe: string, brand = 'Wear Theory'): { summary: string; waves: Wave[] } {
  const t = TONE[vibe] ?? TONE.Minimal!;
  return {
    summary: `${collection} is a collection ${t.line}.`,
    waves: [
      {
        label: 'Loyalists first',
        segment: 'Clients with four or more orders',
        rules: { match: 'all', conditions: [{ field: 'total_orders', op: 'gte', value: 4 }] },
        channel: 'whatsapp',
        message: `Hi {{name}}, ${collection} opens to you a day early. ${t.hook} Reply with your size and we'll hold a piece.`,
        rationale: 'They buy without being convinced, and early access rewards them for it.',
      },
      {
        label: 'Win back',
        segment: 'Spent over ₹15,000, quiet for more than 60 days',
        rules: { match: 'all', conditions: [{ field: 'total_spend', op: 'gt', value: 15000 }, { field: 'days_since_last_order', op: 'gt', value: 60 }] },
        channel: 'email',
        message: `Hi {{name}},\n\nIt's been a while. ${collection} just landed, and we think a couple of pieces belong next to what you already own. ${t.hook}\n\n${brand}`,
        rationale: 'They have shown they will spend. A new collection is an honest reason to write.',
      },
      {
        label: 'Everyone else',
        segment: 'Clients with fewer than four orders',
        rules: { match: 'all', conditions: [{ field: 'total_orders', op: 'lt', value: 4 }] },
        channel: 'sms',
        message: `{{name}}, ${collection} is live at ${brand}. ${t.hook} Reply STOP to opt out.`,
        rationale: 'The widest group gets the shortest message, after the best sizes are spoken for.',
      },
    ],
  };
}
