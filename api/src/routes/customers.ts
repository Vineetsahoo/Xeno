import { Router } from 'express';
import { supabase } from '../db.js';

export const customersRouter = Router();

// Bulk-create customers. Accepts a single object or an array.
customersRouter.post('/', async (req, res) => {
  const customers = Array.isArray(req.body) ? req.body : [req.body];

  const { data, error } = await supabase.from('customers').insert(customers).select();
  if (error) return res.status(400).json({ error: error.message });

  res.status(201).json(data);
});

// List customers along with their computed spend/order stats.
customersRouter.get('/', async (_req, res) => {
  const { data, error } = await supabase
    .from('customer_stats')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});
