import test from 'node:test';
import assert from 'node:assert/strict';
import { readAudience, readSign, planDrop } from './reader.ts';
import { rulesSchema, launchSchema } from './schemas.ts';

const c = (field: string, op: string, value: unknown) => ({ field, op, value });
const cases: [string, 'all' | 'any', unknown[]][] = [
  ['High spenders inactive 30+ days', 'all', [c('days_since_last_order', 'gt', 30), c('total_spend', 'gte', 25000)]],
  ['Mumbai customers, 3+ orders', 'all', [c('total_orders', 'gte', 3), c('city', 'eq', 'Mumbai')]],
  ['Shoppers who spent under ₹2000', 'all', [c('total_spend', 'lt', 2000)]],
  ['Loyalists inactive 45 days', 'all', [c('days_since_last_order', 'gt', 45), c('total_orders', 'gte', 4)]],
  ['spent over 5k and quiet for 2 months in Bangalore', 'all', [c('days_since_last_order', 'gt', 60), c('total_spend', 'gt', 5000), c('city', 'eq', 'Bengaluru')]],
  ['ordered in the last 30 days', 'all', [c('days_since_last_order', 'lte', 30)]],
  ["haven't ordered in the last 30 days", 'all', [c('days_since_last_order', 'gt', 30)]],
  ['more than 2 orders', 'all', [c('total_orders', 'gt', 2)]],
  ['Delhi or Pune', 'any', [c('city', 'eq', 'Delhi'), c('city', 'eq', 'Pune')]],
  ['never ordered', 'all', [c('total_orders', 'eq', 0)]],
  ['average order above 4,000', 'all', [c('avg_order_value', 'gt', 4000)]],
];
for (const [prompt, match, conditions] of cases) {
  test(`reads: ${prompt}`, () => {
    const rules = readAudience(prompt);
    assert.deepEqual(rules, { match, conditions });
    rulesSchema.parse(rules);
  });
}

test('every shopper gets a sign', () => {
  assert.equal(readSign({ total_spend: 0, total_orders: 0, avg_order_value: 0, days_since_last_order: null, city: null }).archetype_name, 'The Window Shopper');
  assert.equal(readSign({ total_spend: 60000, total_orders: 6, avg_order_value: 10000, days_since_last_order: 4, city: 'Pune' }).archetype_name, 'The Big Spender');
});

test('a planned drop can be launched as it is', () => {
  launchSchema.parse({ collection: 'Winter Noir', waves: planDrop('Winter Noir', 'Luxe').waves });
});
