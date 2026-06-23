import { Router } from 'express';
import { supabase } from '../db.js';
import { generateSilenceInsight } from '../ai.js';

export const silenceRouter = Router();

// GET — returns all silent customers (zero campaign engagement)
silenceRouter.get('/', async (_req, res) => {
  try {
    // Customers who have at least one communication but status is still queued
    // OR customers who have never appeared in communications at all
    const { data: allCustomers } = await supabase
      .from('customer_stats')
      .select('customer_id, name, total_spend, total_orders, days_since_last_order, city');

    const { data: engagedIds } = await supabase
      .from('communications')
      .select('customer_id')
      .in('status', ['opened', 'clicked', 'delivered', 'sent']);

    const engagedSet = new Set((engagedIds ?? []).map((c: any) => c.customer_id));
    const silent = (allCustomers ?? []).filter((c: any) => !engagedSet.has(c.customer_id));

    res.json(silent);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// POST /:customerId/insight — generate AI insight for one silent customer
silenceRouter.post('/:customerId/insight', async (req, res) => {
  try {
    const { customerId } = req.params;

    const { data: customer } = await supabase
      .from('customer_stats')
      .select('name, total_spend, total_orders, days_since_last_order, city')
      .eq('customer_id', customerId)
      .single();

    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const insight = await generateSilenceInsight(customer);
    res.json(insight);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});