import Groq from 'groq-sdk';
import dotenv from 'dotenv';
import type { SegmentRules } from './types.js';

dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Free, fast Groq-hosted model. Swap for another model from
// console.groq.com/docs/models if this one is retired.
const MODEL = 'llama-3.3-70b-versatile';

const RULES_SYSTEM_PROMPT = `You convert a marketer's plain-English audience description into a JSON filter for a fashion D2C CRM.

Return ONLY valid JSON, nothing else, matching this exact shape:
{
  "match": "all" | "any",
  "conditions": [
    { "field": "total_spend" | "total_orders" | "days_since_last_order" | "city", "op": "gt" | "gte" | "lt" | "lte" | "eq" | "neq" | "contains", "value": number | string }
  ]
}

Field meanings:
- total_spend: lifetime amount spent in INR (number)
- total_orders: number of orders placed (number)
- days_since_last_order: days since the customer's most recent order; higher = less recent (number)
- city: customer's city (string; use "contains" for fuzzy matches)

"match": "all" means every condition must hold (AND). "any" means at least one must hold (OR).
If the description doesn't map cleanly to these fields, do your best with the closest available field.`;

/**
 * Turns a plain-English audience description into structured segment rules.
 * The returned rules are still validated/whitelisted by segmentQuery before
 * being used in a real query.
 */
export async function nlToSegmentRules(prompt: string): Promise<SegmentRules> {
  const res = await groq.chat.completions.create({
    model: MODEL,
    max_tokens: 500,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: RULES_SYSTEM_PROMPT },
      { role: 'user', content: prompt },
    ],
  });

  const text = res.choices[0]?.message?.content ?? '{}';
  const parsed = JSON.parse(text);

  if (parsed?.match !== 'all' && parsed?.match !== 'any') {
    parsed.match = 'all';
  }
  if (!Array.isArray(parsed?.conditions)) {
    parsed.conditions = [];
  }

  return parsed as SegmentRules;
}

const COPY_SYSTEM_PROMPT = `You write short, friendly marketing messages for "Wear Theory", a fashion D2C brand.

Rules:
- Keep it under 300 characters — suitable for WhatsApp / SMS / RCS.
- Always include the placeholder {{name}} where the customer's first name should go.
- No emojis or links unless explicitly asked for.
- Return ONLY the message text, nothing else (no quotes, no preamble).`;

/**
 * Drafts a campaign message for a given goal and channel.
 */
export async function generateCampaignCopy(goal: string, channel: string): Promise<string> {
  const res = await groq.chat.completions.create({
    model: MODEL,
    max_tokens: 300,
    messages: [
      { role: 'system', content: COPY_SYSTEM_PROMPT },
      { role: 'user', content: `Channel: ${channel}\nCampaign goal: ${goal}` },
    ],
  });

  return (res.choices[0]?.message?.content ?? '').trim();
}

export interface CampaignWave {
  wave: number;
  label: string;
  segment: string;
  segmentRules: import('./types.js').SegmentRules;
  channel: string;
  message: string;
  rationale: string;
}

const PLANNER_SYSTEM_PROMPT = `You are a campaign strategist for "Wear Theory", a fashion D2C brand.

Given a collection name and vibe, you plan a 3-wave outreach sequence for a collection drop.
Each wave targets a different audience segment, in order from most loyal to broadest.

Return ONLY valid JSON, nothing else, matching this exact shape:
{
  "collectionSummary": "one sentence about this collection's identity",
  "waves": [
    {
      "wave": 1,
      "label": "short wave name e.g. Loyalists First",
      "segment": "plain English description of the audience",
      "segmentRules": { "match": "all"|"any", "conditions": [ { "field": "total_spend"|"total_orders"|"days_since_last_order"|"city", "op": "gt"|"gte"|"lt"|"lte"|"eq"|"neq"|"contains", "value": number|string } ] },
      "channel": "whatsapp"|"sms"|"email"|"rcs",
      "message": "the actual message copy, under 300 chars, with {{name}} placeholder",
      "rationale": "one sentence explaining why this wave targets this audience"
    }
  ]
}

Wave 1: loyalists (high spend, frequent buyers) — most personal channel (whatsapp).
Wave 2: lapsed high-value customers — re-engagement tone (rcs or email).
Wave 3: broader base — wider channel (sms).

Keep messages on-brand: understated, confident, fashion-forward. Never pushy.`;

export async function planCollectionDrop(
  collectionName: string,
  vibe: string
): Promise<{ collectionSummary: string; waves: CampaignWave[] }> {
  const res = await groq.chat.completions.create({
    model: MODEL,
    max_tokens: 1200,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: PLANNER_SYSTEM_PROMPT },
      { role: 'user', content: `Collection name: ${collectionName}\nVibe: ${vibe}` },
    ],
  });

  const text = res.choices[0]?.message?.content ?? '{}';
  return JSON.parse(text);
}

// ─── Shopper Astrology ───────────────────────────────────────────────────────

const ASTROLOGY_SYSTEM = `You are a fashion brand analyst who assigns poetic customer archetypes.

Given a list of customers with their purchase history, assign each one a fashion archetype.
Use archetypes like: "The Considered Buyer", "The Occasion Dresser", "The Loyalist",
"The Impulse Romantic", "The Minimalist", "The Gift Giver", "The Trend Chaser",
"The Quiet Regular", "The Big Spender", "The Dormant Dreamer".

Return ONLY valid JSON array, nothing else:
[
  {
    "customer_id": "uuid",
    "archetype_name": "The Considered Buyer",
    "symbol": "◈",
    "description": "Shops twice a year, always evening wear, never discounts.",
    "messaging_tip": "Reach with editorial copy in October. Never promotional."
  }
]

Symbols to use (pick the most fitting per archetype):
◈ ◆ ○ △ ◇ ✦ ⬡ ⟡ ◉ ▲

Keep description under 12 words. Keep messaging_tip under 15 words.
Base everything on their actual spend, order count, and recency.`;

export async function generateArchetypes(
  customers: Array<{
    customer_id: string;
    name: string;
    total_spend: number;
    total_orders: number;
    days_since_last_order: number | null;
    city: string;
  }>
): Promise<Array<{
  customer_id: string;
  archetype_name: string;
  symbol: string;
  description: string;
  messaging_tip: string;
}>> {
  const res = await groq.chat.completions.create({
    model: MODEL,
    max_tokens: 4000,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: ASTROLOGY_SYSTEM },
      {
        role: 'user',
        content: `Return a JSON object with a single key "archetypes" containing the array.\n\n${JSON.stringify({ customers })}`,
      },
    ],
  });

  const text = res.choices[0]?.message?.content ?? '{}';
  const parsed = JSON.parse(text);

  const arr = parsed.archetypes ?? parsed.customers ?? parsed.data ?? [];
  return Array.isArray(arr) ? arr : [];
}

// ─── Silence Report ──────────────────────────────────────────────────────────

const SILENCE_SYSTEM = `You are a customer insights analyst for a fashion D2C brand called Wear Theory.

Given a silent customer (one who has never engaged with any campaign), analyse their
order history and write a short theory about why they went quiet and what might
break through.

Return ONLY valid JSON, nothing else:
{
  "theory": "One sentence theory about why they went silent.",
  "break_through": "One sentence about what kind of message might work.",
  "draft_message": "A short WhatsApp message under 200 chars with {{name}} placeholder."
}

Be specific to their actual data. No generic responses.`;

export async function generateSilenceInsight(customer: {
  name: string;
  total_spend: number;
  total_orders: number;
  days_since_last_order: number | null;
  city: string;
}): Promise<{
  theory: string;
  break_through: string;
  draft_message: string;
}> {
  const res = await groq.chat.completions.create({
    model: MODEL,
    max_tokens: 400,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: SILENCE_SYSTEM },
      { role: 'user', content: JSON.stringify(customer) },
    ],
  });

  const text = res.choices[0]?.message?.content ?? '{}';
  return JSON.parse(text);
}