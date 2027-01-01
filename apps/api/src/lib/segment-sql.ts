import type { SegmentRules, SegmentField, SegmentOp } from '@wear-theory/shared';

// Column and operator names come only from these maps. Values are always bound.
const COLUMN: Record<SegmentField, string> = {
  total_spend: 'total_spend', total_orders: 'total_orders', avg_order_value: 'avg_order_value',
  days_since_last_order: 'days_since_last_order', city: 'city', lifecycle: 'lifecycle',
};
const OP: Record<SegmentOp, string> = { gt: '>', gte: '>=', lt: '<', lte: '<=', eq: '=', neq: 'is distinct from', contains: 'ilike' };

/** Compiles validated rules to a WHERE fragment. Appends its values to `params`. */
export function segmentSql(rules: SegmentRules, params: unknown[]): string {
  if (!rules.conditions.length) return 'true';
  const parts = rules.conditions.map((c) => {
    const text = c.field === 'city';
    params.push(c.op === 'contains' ? `%${String(c.value).replace(/[\\%_]/g, '\\$&')}%` : text ? String(c.value).toLowerCase() : c.value);
    const column = text && c.op !== 'contains' ? 'lower(city)' : COLUMN[c.field];
    const cast = typeof c.value === 'number' ? '::float8' : '::text';
    return `${column} ${OP[c.op]} $${params.length}${cast}`;
  });
  return `(${parts.join(rules.match === 'all' ? ' and ' : ' or ')})`;
}
