/**
 * The sample brand: 60 shoppers in eight cities with up to six orders each, plus
 * enough campaign history for every screen to have something real to show.
 * The same seed gives the same people every time; dates are relative to today.
 */
import { Faker, en, en_IN } from '@faker-js/faker';
import { CHANNELS, CITIES, type Channel } from '@wear-theory/shared';
import { randomUUID } from 'node:crypto';
import type { Db } from './index.ts';

const GARMENTS = [
  'Indigo chore jacket', 'Box-pleat trousers', 'Raw silk camp shirt', 'Bias-cut slip dress', 'Handloom overshirt',
  'Quilted field vest', 'Wide-leg denim', 'Mulmul wrap dress', 'Cropped wool blazer', 'Linen co-ord set',
  'Ribbed knit polo', 'Pleated midi skirt', 'Bandhgala waistcoat', 'Cotton trench', 'Khadi kurta shirt',
];
const TAGS = ['petite', 'tall', 'wedding', 'linen', 'denim', 'gifting', 'stylist pick'];
// The people from the original live ticker.
const REGULARS = [
  'Priya Shah', 'Rahul Mehta', 'Ananya Kapoor', 'Vikram Pillai', 'Sanya Rao', 'Arjun Tiwari',
  'Kavya Nair', 'Dev Sharma', 'Meera Lal', 'Rohan Bose', 'Tara Verma', 'Kiran Joshi',
];
const DAY = 86_400_000;

export async function loadSampleData(db: Db, workspaceId: string) {
  const faker = new Faker({ locale: [en_IN, en] });
  faker.seed(1947);
  const now = Date.now();
  const ago = (days: number) => new Date(now - days * DAY).toISOString();
  const chance = (p: number) => faker.number.float() < p;

  const customers = Array.from({ length: 60 }, (_, i) => {
    const name = REGULARS[i] ?? `${faker.person.firstName()} ${faker.person.lastName()}`;
    return {
      id: randomUUID(),
      name,
      email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}${i + 1}@example.com`,
      phone: `+91 9${faker.string.numeric(9)}`,
      city: faker.helpers.arrayElement([...CITIES]),
      tags: chance(0.35) ? faker.helpers.arrayElements(TAGS, { min: 1, max: 2 }) : [],
      opted_out: i > 12 && chance(0.06),
      created_at: ago(faker.number.int({ min: 5, max: 365 })),
    };
  });

  const orders = customers.flatMap((c, i) =>
    Array.from({ length: i < 12 ? faker.number.int({ min: 2, max: 6 }) : faker.number.int({ min: 0, max: 6 }) }, () => {
      const amount = faker.number.int({ min: 10, max: 160 }) * 50 - 1;
      return {
        customer_id: c.id,
        amount,
        items: [{ name: faker.helpers.arrayElement(GARMENTS), qty: 1, price: amount }],
        // Squaring pulls dates towards today, so the brand looks like it is growing.
        order_date: ago(1 + 363 * faker.number.float() ** 1.6),
      };
    }),
  );

  const segments = [
    { id: randomUUID(), name: 'Loyalists', description: 'Four or more orders', rules: { match: 'all', conditions: [{ field: 'total_orders', op: 'gte', value: 4 }] }, created_at: ago(70) },
    { id: randomUUID(), name: 'High value, going quiet', description: 'Spent over ₹8,000 and no order in 45 days', rules: { match: 'all', conditions: [{ field: 'total_spend', op: 'gt', value: 8000 }, { field: 'days_since_last_order', op: 'gt', value: 45 }] }, created_at: ago(52) },
    { id: randomUUID(), name: 'Mumbai and Pune', description: 'Within reach of the studio', rules: { match: 'any', conditions: [{ field: 'city', op: 'eq', value: 'Mumbai' }, { field: 'city', op: 'eq', value: 'Pune' }] }, created_at: ago(40) },
  ];

  const history: { name: string; segment: number; channel: Channel; days: number; text: string; reach: number; open: number; click: number }[] = [
    { name: 'Monsoon edit preview', segment: 0, channel: 'whatsapp', days: 61, reach: 22, open: 0.78, click: 0.42, text: "Hi {{name}}, the Monsoon Edit opens to you a day early. Reply with your size and we'll hold a piece." },
    { name: 'We kept your size', segment: 1, channel: 'email', days: 33, reach: 18, open: 0.41, click: 0.3, text: "Hi {{name}}, it's been a while. Your usual size is back in the box-pleat trousers." },
    { name: 'Studio open day', segment: 2, channel: 'sms', days: 12, reach: 15, open: 0.55, click: 0.18, text: '{{name}}, the Lower Parel studio is open this Saturday, 11 to 6. Come try the new cuts.' },
  ];
  const campaigns: object[] = [];
  const comms: object[] = [];
  for (const h of history) {
    const id = randomUUID();
    campaigns.push({ id, name: h.name, segment_id: segments[h.segment]!.id, channel: h.channel, message_template: h.text, status: 'completed', created_at: ago(h.days + 1), sent_at: ago(h.days), scheduled_at: null });
    for (const c of faker.helpers.arrayElements(customers.filter((x) => !x.opted_out), h.reach)) {
      const t = (minutes: number) => new Date(now - h.days * DAY + minutes * 60_000).toISOString();
      const failed = chance(0.07), opened = !failed && chance(h.open), clicked = opened && chance(h.click);
      comms.push({
        campaign_id: id, customer_id: c.id, channel: h.channel, message: h.text.replace('{{name}}', c.name.split(' ')[0]!),
        status: failed ? 'failed' : clicked ? 'clicked' : opened ? 'opened' : 'delivered',
        failure_reason: failed ? 'invalid_recipient' : null,
        created_at: t(0), sent_at: t(1), failed_at: failed ? t(2) : null, delivered_at: failed ? null : t(2),
        opened_at: opened ? t(faker.number.int({ min: 5, max: 300 })) : null, clicked_at: clicked ? t(faker.number.int({ min: 301, max: 600 })) : null,
      });
    }
  }
  campaigns.push({ id: randomUUID(), name: 'Winter Noir, wave one', segment_id: segments[0]!.id, channel: CHANNELS[0], message_template: "Hi {{name}}, Winter Noir is cut and ready. Want first pick before it goes up on Friday?", status: 'draft', created_at: ago(1), sent_at: null, scheduled_at: null });

  const deal = (i: number, title: string, value: number, stage: string, days: number) => ({ customer_id: customers[i]!.id, title, value, stage, position: i, created_at: ago(days), updated_at: ago(days) });
  const deals = [
    deal(0, 'Wedding guest looks for three', 48000, 'styling', 6), deal(4, 'Capsule wardrobe', 62000, 'enquiry', 2),
    deal(2, 'Made-to-measure blazer', 21500, 'fitting', 9), deal(7, 'Groom party waistcoats', 87000, 'fitting', 14),
    deal(9, 'Studio uniform trial', 35000, 'enquiry', 1), deal(6, 'Festive co-ord set', 12500, 'won', 20), deal(10, 'Trench alteration', 6500, 'lost', 25),
  ];
  const due = (days: number) => new Date(now + days * DAY).toISOString().slice(0, 10);
  const tasks = [
    { customer_id: customers[0]!.id, title: 'Send Priya the drape options', due_on: due(0) },
    { customer_id: customers[7]!.id, title: "Confirm Dev's waistcoat measurements", due_on: due(-1) },
    { customer_id: customers[4]!.id, title: 'Call Sanya about the capsule budget', due_on: due(2) },
    { customer_id: null, title: 'Pick the Winter Noir lead image', due_on: due(5) },
  ];

  await db.query(
    `insert into customers (id, workspace_id, name, email, phone, city, tags, opted_out, created_at)
     select r.id, $1, r.name, r.email, r.phone, r.city, r.tags, r.opted_out, r.created_at
     from jsonb_to_recordset($2::jsonb) as r(id uuid, name text, email text, phone text, city text, tags text[], opted_out boolean, created_at timestamptz)`,
    [workspaceId, JSON.stringify(customers)],
  );
  await db.query(
    `insert into orders (workspace_id, customer_id, amount, items, order_date)
     select $1, r.customer_id, r.amount, r.items, r.order_date
     from jsonb_to_recordset($2::jsonb) as r(customer_id uuid, amount numeric, items jsonb, order_date timestamptz)`,
    [workspaceId, JSON.stringify(orders)],
  );
  await db.query(
    `insert into segments (id, workspace_id, name, description, rules, created_at)
     select r.id, $1, r.name, r.description, r.rules, r.created_at
     from jsonb_to_recordset($2::jsonb) as r(id uuid, name text, description text, rules jsonb, created_at timestamptz)`,
    [workspaceId, JSON.stringify(segments)],
  );
  await db.query(
    `insert into campaigns (id, workspace_id, name, segment_id, channel, message_template, status, created_at, sent_at)
     select r.id, $1, r.name, r.segment_id, r.channel, r.message_template, r.status, r.created_at, r.sent_at
     from jsonb_to_recordset($2::jsonb) as r(id uuid, name text, segment_id uuid, channel text, message_template text, status text, created_at timestamptz, sent_at timestamptz)`,
    [workspaceId, JSON.stringify(campaigns)],
  );
  await db.query(
    `insert into communications (workspace_id, campaign_id, customer_id, channel, message, status, failure_reason, created_at, sent_at, delivered_at, opened_at, clicked_at, failed_at)
     select $1, r.campaign_id, r.customer_id, r.channel, r.message, r.status, r.failure_reason, r.created_at, r.sent_at, r.delivered_at, r.opened_at, r.clicked_at, r.failed_at
     from jsonb_to_recordset($2::jsonb) as r(campaign_id uuid, customer_id uuid, channel text, message text, status text, failure_reason text, created_at timestamptz, sent_at timestamptz, delivered_at timestamptz, opened_at timestamptz, clicked_at timestamptz, failed_at timestamptz)`,
    [workspaceId, JSON.stringify(comms)],
  );
  await db.query(
    `insert into deals (workspace_id, customer_id, title, value, stage, position, created_at, updated_at)
     select $1, r.customer_id, r.title, r.value, r.stage, r.position, r.created_at, r.updated_at
     from jsonb_to_recordset($2::jsonb) as r(customer_id uuid, title text, value numeric, stage text, position float8, created_at timestamptz, updated_at timestamptz)`,
    [workspaceId, JSON.stringify(deals)],
  );
  await db.query(
    `insert into tasks (workspace_id, customer_id, title, due_on)
     select $1, r.customer_id, r.title, r.due_on from jsonb_to_recordset($2::jsonb) as r(customer_id uuid, title text, due_on date)`,
    [workspaceId, JSON.stringify(tasks)],
  );
}

/** Empties a workspace without touching its people or their sessions. */
export async function clearWorkspace(db: Db, workspaceId: string) {
  for (const table of ['campaigns', 'segments', 'customers', 'tasks']) {
    await db.query(`delete from ${table} where workspace_id = $1`, [workspaceId]);
  }
}
