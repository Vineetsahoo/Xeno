import { z } from 'zod';
import { CHANNELS, COMM_STATUSES, DEAL_STAGES, LIFECYCLES, VIBES } from './domain.ts';

const text = (max: number, what = 'This') =>
  z.string().trim().min(1, `${what} is required`).max(max, `${what} can be at most ${max} characters`);

export const SEGMENT_FIELDS = {
  total_spend: { label: 'Lifetime spend', unit: '₹', kind: 'number' },
  total_orders: { label: 'Orders placed', unit: '', kind: 'number' },
  avg_order_value: { label: 'Average order', unit: '₹', kind: 'number' },
  days_since_last_order: { label: 'Days since last order', unit: '', kind: 'number' },
  city: { label: 'City', unit: '', kind: 'text' },
  lifecycle: { label: 'Stage', unit: '', kind: 'choice' },
} as const;
export type SegmentField = keyof typeof SEGMENT_FIELDS;

export const SEGMENT_OPS = {
  gt: 'more than', gte: 'at least', lt: 'less than', lte: 'at most', eq: 'is', neq: 'is not', contains: 'contains',
} as const;
export type SegmentOp = keyof typeof SEGMENT_OPS;

export const OPS_FOR: Record<'number' | 'text' | 'choice', SegmentOp[]> = {
  number: ['gt', 'gte', 'lt', 'lte', 'eq', 'neq'],
  text: ['eq', 'neq', 'contains'],
  choice: ['eq', 'neq'],
};

export const conditionSchema = z
  .object({
    field: z.enum(Object.keys(SEGMENT_FIELDS) as [SegmentField, ...SegmentField[]]),
    op: z.enum(Object.keys(SEGMENT_OPS) as [SegmentOp, ...SegmentOp[]]),
    value: z.union([z.number(), z.string().trim().min(1, 'Enter a value').max(80)]),
  })
  .superRefine((c, ctx) => {
    const { kind, label } = SEGMENT_FIELDS[c.field];
    if (!OPS_FOR[kind].includes(c.op)) ctx.addIssue({ code: 'custom', message: `${label} can't use "${SEGMENT_OPS[c.op]}"` });
    if (kind === 'number' && typeof c.value !== 'number') ctx.addIssue({ code: 'custom', message: `${label} needs a number` });
    if (kind !== 'number' && typeof c.value !== 'string') ctx.addIssue({ code: 'custom', message: `${label} needs text` });
    if (kind === 'choice' && !LIFECYCLES.includes(c.value as never)) ctx.addIssue({ code: 'custom', message: `Unknown stage` });
  });
export type SegmentCondition = z.infer<typeof conditionSchema>;

export const rulesSchema = z.object({
  match: z.enum(['all', 'any']),
  conditions: z.array(conditionSchema).max(12, 'A segment can have at most 12 conditions'),
});
export type SegmentRules = z.infer<typeof rulesSchema>;

const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address'));
const password = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(200, 'Use at most 200 characters');

export const signUpSchema = z.object({
  name: text(80, 'Your name'),
  workspace: text(60, 'Brand name'),
  email,
  password,
  sampleData: z.boolean().default(true),
});
export const signInSchema = z.object({ email, password: z.string().min(1, 'Enter your password').max(200) });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: z.string().min(20).max(200), password });
export const changePasswordSchema = z.object({ current: z.string().min(1, 'Enter your current password').max(200), password });
export const profileSchema = z.object({ name: text(80, 'Your name'), workspace: text(60, 'Brand name') });

const tags = z.array(z.string().trim().toLowerCase().min(1).max(24)).max(12);
export const shopperSchema = z.object({
  name: text(120, 'Name'),
  email,
  phone: z.string().trim().max(24).nullish().transform((v) => v || null),
  city: z.string().trim().max(60).nullish().transform((v) => v || null),
  tags: tags.default([]),
  opted_out: z.boolean().default(false),
});
export const shopperPatchSchema = z
  .object({ name: text(120, 'Name'), email, phone: shopperSchema.shape.phone, city: shopperSchema.shape.city, tags, opted_out: z.boolean() })
  .partial();
export const importSchema = z.object({ rows: z.array(shopperSchema).min(1).max(1000, 'Import at most 1,000 shoppers at a time') });

export const SHOPPER_SORTS = ['recent', 'spend', 'orders', 'quiet', 'name'] as const;
export const shopperQuerySchema = z.object({
  q: z.string().trim().max(80).default(''),
  city: z.string().trim().max(60).default(''),
  lifecycle: z.enum(LIFECYCLES).or(z.literal('')).default(''),
  sort: z.enum(SHOPPER_SORTS).default('recent'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  size: z.coerce.number().int().min(1).max(100).default(12),
});

export const orderSchema = z.object({
  amount: z.number().positive('Enter an amount').max(10_000_000),
  item: text(120, 'Item'),
});
export const noteSchema = z.object({ body: text(2000, 'Note') });

export const taskSchema = z.object({
  title: text(160, 'Task'),
  customer_id: z.uuid().nullish().transform((v) => v ?? null),
  due_on: z.iso.date().nullish().transform((v) => v ?? null),
});
export const taskPatchSchema = z.object({ done: z.boolean() });

export const dealSchema = z.object({
  title: text(120, 'Title'),
  customer_id: z.uuid('Choose a shopper'),
  value: z.number().min(0).max(100_000_000),
  stage: z.enum(DEAL_STAGES).default('enquiry'),
});
export const dealPatchSchema = z
  .object({ title: text(120, 'Title'), value: z.number().min(0).max(100_000_000), stage: z.enum(DEAL_STAGES), position: z.number() })
  .partial();

export const segmentSchema = z.object({
  name: text(80, 'Segment name'),
  description: z.string().trim().max(300).nullish().transform((v) => v || null),
  rules: rulesSchema,
});
export const promptSchema = z.object({ prompt: text(400, 'A description') });

export const campaignSchema = z.object({
  name: text(100, 'Campaign name'),
  segment_id: z.uuid('Choose a segment'),
  channel: z.enum(CHANNELS),
  message_template: text(1000, 'Message'),
});
export const scheduleSchema = z.object({ at: z.iso.datetime({ offset: true }) });
export const copySchema = z.object({ goal: text(300, 'A goal'), channel: z.enum(CHANNELS) });

export const planSchema = z.object({ collection: text(60, 'Collection name'), vibe: z.enum(VIBES) });
export const waveSchema = z.object({
  label: text(60, 'Wave name'),
  segment: text(200, 'Audience'),
  rules: rulesSchema,
  channel: z.enum(CHANNELS),
  message: text(1000, 'Message'),
  rationale: z.string().trim().max(300).default(''),
});
export type Wave = z.infer<typeof waveSchema>;
export const launchSchema = z.object({ collection: text(60, 'Collection name'), waves: z.array(waveSchema).min(1).max(5) });

export const receiptSchema = z.object({
  communicationId: z.uuid(),
  event: z.enum(COMM_STATUSES).exclude(['queued']),
  timestamp: z.iso.datetime(),
  reason: z.string().max(120).optional(),
});
export type Receipt = z.infer<typeof receiptSchema>;

export const dispatchSchema = z.object({
  communicationId: z.uuid(),
  channel: z.enum(CHANNELS),
  message: z.string().max(1200),
});
