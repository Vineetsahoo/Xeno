import { supabase } from './db.js';
import type { SegmentCondition, SegmentRules } from './types.js';

const NUMERIC_FIELDS = new Set(['total_spend', 'total_orders', 'days_since_last_order']);
const ALLOWED_FIELDS = new Set(['total_spend', 'total_orders', 'days_since_last_order', 'city']);

// Maps our op names to the PostgREST filter names used by supabase-js.
const OP_MAP: Record<string, string> = {
  gt: 'gt',
  gte: 'gte',
  lt: 'lt',
  lte: 'lte',
  eq: 'eq',
  neq: 'neq',
  contains: 'ilike',
};

function validateCondition(c: SegmentCondition) {
  if (!ALLOWED_FIELDS.has(c.field)) {
    throw new Error(`Unsupported field: ${c.field}`);
  }
  if (!(c.op in OP_MAP)) {
    throw new Error(`Unsupported operator: ${c.op}`);
  }
  if (NUMERIC_FIELDS.has(c.field) && typeof c.value !== 'number') {
    throw new Error(`Field "${c.field}" requires a numeric value, got "${c.value}"`);
  }
}

/**
 * Runs a SegmentRules filter against the customer_stats view.
 * Fields and operators are validated against an allowlist before being
 * turned into a query, so AI-generated rules can't escape into arbitrary SQL.
 */
export async function getMatchingCustomers(rules: SegmentRules) {
  if (!rules.conditions?.length) {
    const { data, error } = await supabase.from('customer_stats').select('*');
    if (error) throw error;
    return data ?? [];
  }

  rules.conditions.forEach(validateCondition);

  let query = supabase.from('customer_stats').select('*');

  if (rules.match === 'any' && rules.conditions.length > 1) {
    const orString = rules.conditions
      .map((c) => {
        const value = c.op === 'contains' ? `*${c.value}*` : c.value;
        return `${c.field}.${OP_MAP[c.op]}.${value}`;
      })
      .join(',');
    query = query.or(orString);
  } else {
    for (const c of rules.conditions) {
      const value = c.op === 'contains' ? `%${c.value}%` : c.value;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      query = (query as any)[OP_MAP[c.op]](c.field, value);
    }
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}
