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
