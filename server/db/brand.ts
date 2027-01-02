/**
 * The sample brand: a small label with 60 clients, a year of orders, conversations
 * in progress and a few campaigns behind it. Dates count back from today, and the
 * same people come back every time.
 */
import { CITIES, PRODUCTS, type Channel } from '#shared';
import { randomUUID } from 'node:crypto';
import type { Db } from './index.ts';

const DAY = 86_400_000;
type Sku = (typeof PRODUCTS)[number]['sku'];
type Line = ['in' | 'out', number, string]; // direction, minutes ago, words
interface Person {
  name: string; city: string; size: string; tags?: string[]; orders: [Sku, number][];
  notes?: [string, number, string][]; chat?: Line[]; unread?: number; out?: boolean;
}

const H = 60, D = 24 * 60;
const PEOPLE: Person[] = [
  {
    name: 'Priya Shah', city: 'Mumbai', size: 'M', tags: ['wedding', 'stylist pick'],
    orders: [['scarf', 4], ['knit', 38], ['vest', 97], ['hoodie', 161], ['puffer', 322]],
    notes: [['Asha Menon', 5, 'Sister is getting married on 21 February. Needs three looks, nothing beige.'], ['Kabir Sethi', 97, 'Runs warm. Suggest the gilet over anything with sleeves.']],
    chat: [['in', 2 * D + 40, 'Hi! Did the overcoat come in the longer length after all?'], ['out', 2 * D + 22, 'It did. We kept the 42 inch aside for you, it lands just below the knee.'], ['in', 2 * D + 10, "Perfect. I'll need something for the sangeet too, can you think about it?"], ['out', 1 * D + 300, 'Already on it. I have two ideas with the red scarf coat as the base. Shall I send photos?'], ['in', 46, 'Yes please! And is Saturday at 4 free for a fitting?']], unread: 1,
  },
  {
    name: 'Dev Sharma', city: 'Delhi', size: 'L', tags: ['wedding', 'tall'],
    orders: [['cobalt', 12], ['knit', 12], ['parka', 51], ['crimson', 140]],
    notes: [['Asha Menon', 13, 'Groom party of six, all waistcoats. Chest sizes are in the shared folder. Budget is firm at 90k.']],
    chat: [['out', 3 * D, 'Hi Dev, the waistcoat samples are back from the tailor. Two fabrics to choose from.'], ['in', 3 * D - 50, 'Great, can we see both on Friday?'], ['out', 3 * D - 70, 'Friday at 6 works. Bring one groomsman if you can, it helps with the length.'], ['in', 3 * H, 'One of the guys dropped out, so five now. Does that change the price?']], unread: 1,
  },
  {
    name: 'Sanya Rao', city: 'Bengaluru', size: 'S', tags: ['capsule', 'petite'],
    orders: [['vest', 20], ['hoodie', 74], ['knit', 130]],
    notes: [['Kabir Sethi', 21, 'Wants a ten-piece capsule she can travel with. Hates ironing. Prefers WhatsApp to calls.']],
    chat: [['in', 1 * D + 120, 'I like the direction but ten pieces feels like a lot. Could we start with six?'], ['out', 1 * D + 95, 'Six is a better start. I would drop the second hoodie and both tees.'], ['in', 5 * H, "Agreed. What would six come to, roughly?"]], unread: 1,
  },
  {
    name: 'Ananya Kapoor', city: 'Pune', size: 'M', tags: ['made to measure'], orders: [['scarf', 33], ['puffer', 88], ['knit', 190]],
    notes: [['Asha Menon', 9, 'Left shoulder sits 1 cm lower. Adjusted on the toile.']],
    chat: [['out', 4 * D, 'Your blazer is ready for a second fitting, Ananya. Any evening this week.'], ['in', 4 * D - 90, 'Thursday after 7?'], ['out', 4 * D - 100, 'Booked. See you Thursday at 7:15.'], ['in', 2 * D, 'The sleeves are perfect now. Thank you both!']],
  },
  { name: 'Kavya Nair', city: 'Chennai', size: 'S', tags: ['gifting'], orders: [['crimson', 8], ['hoodie', 8], ['vest', 66], ['knit', 155], ['puffer', 300]], notes: [['Kabir Sethi', 9, 'Buys two of most things, one is for her brother (size L).']], chat: [['in', 9 * D, 'Can you gift wrap the red one?'], ['out', 9 * D - 15, 'Of course. Shall we add a note?'], ['in', 9 * D - 20, 'Just "from K". He knows.']] },
  { name: 'Rohan Bose', city: 'Kolkata', size: 'XL', tags: ['tall'], orders: [['parka', 27], ['cobalt', 118]], chat: [['in', 20 * H, 'The parka runs a bit short in the sleeve for me. Can it be let out?']], unread: 1, notes: [['Kabir Sethi', 28, '6 ft 3. Always check sleeve length before sending.']] },
  { name: 'Meera Lal', city: 'Mumbai', size: 'M', orders: [['knit', 3]], notes: [['Asha Menon', 3, 'First order, came through Priya. Worth a proper thank-you.']] },
  { name: 'Arjun Tiwari', city: 'Hyderabad', size: 'L', orders: [['puffer', 16], ['hoodie', 142], ['vest', 210]], chat: [['in', 16 * D, "Back after a while. Glad you still make this one."], ['out', 16 * D - 30, "Good to have you back, Arjun. It's warmer than your old one, we changed the fill."]] },
  { name: 'Tara Verma', city: 'Delhi', size: 'S', tags: ['wedding'], orders: [['scarf', 71], ['knit', 71], ['parka', 260], ['vest', 330]], notes: [['Asha Menon', 72, 'Said she would be back in the new year for a reception outfit. Has not replied since.']] },
  { name: 'Vikram Pillai', city: 'Bengaluru', size: 'L', orders: [['scarf', 84], ['cobalt', 150], ['parka', 340]] },
  { name: 'Rahul Mehta', city: 'Ahmedabad', size: 'M', orders: [['cobalt', 112], ['vest', 180], ['hoodie', 290]] },
  { name: 'Kiran Joshi', city: 'Pune', size: 'M', orders: [['hoodie', 41]], out: true },
];
const FIRST = 'Aditi Ishaan Nandini Farhan Leela Omkar Ritika Samir Devika Yash Pooja Imran Zoya Karthik Mira Neel Anika Varun Shreya Aarav Lavanya Harsh Diya Rishi Naina Kunal Ira Siddharth Gauri Manav Tanvi Joel Sneha Abhay Ruhi Nikhil Esha Pranav Alia Veer Sara Dhruv Maya Tarun Nisha Rehan Jaya Aryan'.split(' ');
const LAST = 'Iyer Khanna Desai Menon Chopra Bhat Gill Reddy Dutta Kulkarni Malhotra Sen Fernandes Bajaj Rathore Ghosh Naidu Kohli Saxena Pereira Anand Jain Mathew Chawla'.split(' ');
const SIZES = ['XS', 'S', 'M', 'M', 'L', 'L', 'XL'], TAGS = ['petite', 'tall', 'gifting', 'stylist pick', 'capsule'];

/** A small seeded generator (mulberry32), so the brand is the same every time. */
function seeded(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function brand(now = Date.now()) {
  const rand = seeded(1947);
  const pick = <T>(l: readonly T[]) => l[Math.floor(rand() * l.length)]!;
  const ago = (days: number) => new Date(now - days * DAY).toISOString();
  const minutes = (m: number) => new Date(now - m * 60_000).toISOString();

  const people: Person[] = [...PEOPLE];
  for (let i = people.length; i < 60; i++) {
    const n = Math.floor(rand() ** 1.4 * 6);
    people.push({
      name: `${FIRST[i - PEOPLE.length]} ${LAST[(i * 7) % LAST.length]}`, city: pick(CITIES), size: pick(SIZES), tags: rand() < 0.3 ? [pick(TAGS)] : [], out: rand() < 0.05,
      // Raising to a power pulls dates towards today, so the brand looks like it is growing.
      orders: Array.from({ length: n }, () => [pick(PRODUCTS).sku, 1 + 360 * rand() ** 1.35] as [Sku, number]),
    });
  }

  const customers = people.map((p, i) => ({
    id: randomUUID(), name: p.name, email: `${p.name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`, phone: `+91 9${String(Math.floor(rand() * 1e9)).padStart(9, '0')}`,
    city: p.city, size: p.size, tags: p.tags ?? [], opted_out: p.out ?? false, created_at: ago(Math.max(2, ...p.orders.map(([, d]) => d)) + 1 + (i % 5)),
  }));
  const idOf = (name: string) => customers.find((c) => c.name === name)!.id;
  const orders = people.flatMap((p, i) => p.orders.map(([sku, d]) => {
    const product = PRODUCTS.find((x) => x.sku === sku)!;
    return { customer_id: customers[i]!.id, amount: product.price, item: product.name, sku, order_date: ago(d + 0.2) };
  }));
  const notes = people.flatMap((p, i) => (p.notes ?? []).map(([author, d, body]) => ({ customer_id: customers[i]!.id, author, body, created_at: ago(d) })));
  const chats: object[] = people.flatMap((p, i) => (p.chat ?? []).map(([direction, m, body], k, all) => ({
    customer_id: customers[i]!.id, campaign_id: null, direction, body, at: minutes(m), read_at: direction === 'in' && k >= all.length - (p.unread ?? 0) ? null : minutes(m - 2),
  })));

  const rule = (field: string, op: string, value: string | number) => ({ field, op, value });
  const segments = [
    { id: randomUUID(), name: 'Regulars', description: 'Four or more orders', rules: { match: 'all', conditions: [rule('total_orders', 'gte', 4)] }, created_at: ago(90) },
    { id: randomUUID(), name: 'Big spenders going quiet', description: 'Spent over ₹25,000 and no order in 60 days', rules: { match: 'all', conditions: [rule('total_spend', 'gt', 25000), rule('days_since_last_order', 'gt', 60)] }, created_at: ago(52) },
    { id: randomUUID(), name: 'Near the Mumbai studio', description: 'Mumbai or Pune', rules: { match: 'any', conditions: [rule('city', 'eq', 'Mumbai'), rule('city', 'eq', 'Pune')] }, created_at: ago(40) },
  ];

  const past: { name: string; segment: number; channel: Channel; days: number; reach: number; open: number; click: number; text: string }[] = [
    { name: 'Overcoat preview', segment: 0, channel: 'whatsapp', days: 46, reach: 24, open: 0.8, click: 0.46, text: 'Hi {{name}}, the Night overcoat is cut and hanging in the studio. You get first pick until Friday.' },
    { name: 'We kept your size', segment: 1, channel: 'email', days: 25, reach: 19, open: 0.42, click: 0.34, text: "Hi {{name}}, it's been a while. We have one piece left in your size and thought of you." },
    { name: 'Studio open day', segment: 2, channel: 'sms', days: 9, reach: 17, open: 0.6, click: 0.24, text: '{{name}}, the Lower Parel studio is open this Saturday, 11 to 6. Come and try the new down jackets.' },
  ];
  const campaigns: object[] = [], messages: object[] = [];
  for (const c of past) {
    const id = randomUUID(), start = now - c.days * DAY;
    const t = (m: number) => new Date(start + m * 60_000).toISOString();
    campaigns.push({ id, name: c.name, segment_id: segments[c.segment]!.id, channel: c.channel, message_template: c.text, status: 'sent', created_at: ago(c.days + 1), sent_at: ago(c.days) });
    const reachable = customers.filter((x) => !x.opted_out).sort(() => rand() - 0.5).slice(0, c.reach);
    for (const p of reachable) {
      const failed = rand() < 0.06, opened = !failed && rand() < c.open, clicked = opened && rand() < c.click;
      const o = 5 + rand() * 240;
      messages.push({
        campaign_id: id, customer_id: p.id, channel: c.channel, body: c.text.replace('{{name}}', p.name.split(' ')[0]!), created_at: t(0), sent_at: t(1),
        delivered_at: failed ? null : t(2), failed_at: failed ? t(2) : null, failure_reason: failed ? 'invalid_recipient' : null, opened_at: opened ? t(o) : null, clicked_at: clicked ? t(o + 1 + rand() * 30) : null,
      });
    }
  }
  campaigns.push({ id: randomUUID(), name: 'Ember down jacket, first look', segment_id: segments[0]!.id, channel: 'whatsapp', message_template: "Hi {{name}}, the Ember down jacket lands on Friday and we've kept a few back for regulars. Want us to hold your size?", status: 'draft', created_at: ago(1), sent_at: null });

  const deal = (name: string, title: string, value: number, stage: string, days: number, position: number) => ({ customer_id: idOf(name), title, value, stage, position, created_at: ago(days + 4), updated_at: ago(days) });
  const deals = [
    deal('Sanya Rao', 'Six-piece travel capsule', 52000, 'enquiry', 1, 1), deal('Meera Lal', 'Work wardrobe refresh', 34000, 'enquiry', 2, 2),
    deal('Priya Shah', 'Three looks for a wedding', 68500, 'styling', 1, 1), deal('Tara Verma', 'Reception outfit', 41000, 'styling', 30, 2),
    deal('Dev Sharma', 'Groom party waistcoats', 87000, 'fitting', 3, 1), deal('Ananya Kapoor', 'Made-to-measure blazer', 24500, 'fitting', 2, 2),
    deal('Kavya Nair', 'Sibling gift set', 8998, 'won', 8, 1), deal('Arjun Tiwari', 'Winter layers', 17498, 'won', 16, 2), deal('Vikram Pillai', 'Custom lining', 9000, 'lost', 44, 1),
  ];
  const due = (d: number) => new Date(now + d * DAY).toISOString().slice(0, 10);
  const tasks = [
    { customer_id: idOf('Priya Shah'), title: 'Send sangeet photos to Priya', due_on: due(0) },
    { customer_id: idOf('Dev Sharma'), title: 'Confirm five waistcoats with the tailor', due_on: due(0) },
    { customer_id: idOf('Tara Verma'), title: 'Check in with Tara about the reception', due_on: due(-2) },
    { customer_id: idOf('Meera Lal'), title: 'Thank-you note for a first order', due_on: due(1) },
    { customer_id: null, title: 'Choose the Ember lead image', due_on: due(3) },
  ];
  return { customers, orders, notes, chats, segments, campaigns, messages, deals, tasks };
}

/** Column types for each table, used to insert all of its rows in one statement. */
const COLUMNS = {
  customers: 'id uuid, name text, email text, phone text, city text, size text, tags text[], opted_out boolean, created_at timestamptz',
  orders: 'customer_id uuid, amount numeric, item text, sku text, order_date timestamptz',
  notes: 'customer_id uuid, author text, body text, created_at timestamptz',
  segments: 'id uuid, name text, description text, rules jsonb, created_at timestamptz',
  campaigns: 'id uuid, name text, segment_id uuid, channel text, message_template text, status text, created_at timestamptz, sent_at timestamptz',
  messages: 'campaign_id uuid, customer_id uuid, channel text, body text, created_at timestamptz, sent_at timestamptz, delivered_at timestamptz, failed_at timestamptz, failure_reason text, opened_at timestamptz, clicked_at timestamptz',
  chats: 'customer_id uuid, campaign_id uuid, direction text, body text, at timestamptz, read_at timestamptz',
  deals: 'customer_id uuid, title text, value numeric, stage text, position float8, created_at timestamptz, updated_at timestamptz',
  tasks: 'customer_id uuid, title text, due_on date',
} as const;

export async function loadBrand(db: Db, workspaceId: string) {
  const data = brand();
  for (const [table, types] of Object.entries(COLUMNS)) {
    const names = types.split(', ').map((c) => c.split(' ')[0]!);
    await db.query(
      `insert into ${table} (workspace_id, ${names.join(', ')}) select $1, ${names.map((n) => `r.${n}`).join(', ')} from jsonb_to_recordset($2::jsonb) as r(${types})`,
      [workspaceId, JSON.stringify(data[table as keyof typeof COLUMNS])]);
  }
}

/** Empties a workspace without touching its people or their sessions. */
export async function clearWorkspace(db: Db, workspaceId: string) {
  for (const table of ['campaigns', 'segments', 'customers', 'tasks']) await db.query(`delete from ${table} where workspace_id = $1`, [workspaceId]);
}
