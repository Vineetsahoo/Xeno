import { Router } from 'express';
import { supabase } from '../db.js';

export const ordersRouter = Router();

// Bulk-create orders. Accepts a single object or an array of
// { customer_id, amount, items?, order_date? }.
ordersRouter.post('/', async (req, res) => {
  const orders = Array.isArray(req.body) ? req.body : [req.body];

  const { data, error } = await supabase.from('orders').insert(orders).select();
  if (error) return res.status(400).json({ error: error.message });

  res.status(201).json(data);
});
