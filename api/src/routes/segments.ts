import { Router } from 'express';
import { supabase } from '../db.js';
import { getMatchingCustomers } from '../segmentQuery.js';
import { nlToSegmentRules } from '../ai.js';
import type { SegmentRules } from '../types.js';

export const segmentsRouter = Router();

segmentsRouter.get('/', async (_req, res) => {
  const { data, error } = await supabase
    .from('segments')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

segmentsRouter.post('/', async (req, res) => {
  const { name, description, rules } = req.body as { name: string; description?: string; rules: SegmentRules };

  const { data, error } = await supabase
    .from('segments')
    .insert({ name, description, rules })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(data);
});

// Preview how many / which customers a rule set matches, without saving it.
segmentsRouter.post('/preview', async (req, res) => {
  try {
    const rules = req.body.rules as SegmentRules;
    const customers = await getMatchingCustomers(rules);
    res.json({ count: customers.length, customers: customers.slice(0, 20) });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Plain-English -> segment rules (via Claude), with a preview attached.
segmentsRouter.post('/nl', async (req, res) => {
  try {
    const { prompt } = req.body as { prompt: string };
    if (!prompt?.trim()) return res.status(400).json({ error: 'prompt is required' });

    const rules = await nlToSegmentRules(prompt);
    const customers = await getMatchingCustomers(rules);

    res.json({ rules, count: customers.length, customers: customers.slice(0, 20) });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});
