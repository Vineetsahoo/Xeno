import { Router } from 'express';
import { supabase } from '../db.js';
import { generateArchetypes } from '../ai.js';

export const astrologyRouter = Router();

// GET — returns saved archetypes, generates for any missing customers
astrologyRouter.get('/', async (_req, res) => {
  try {
    const { data: customers } = await supabase
      .from('customer_stats')
      .select('customer_id, name, total_spend, total_orders, days_since_last_order, city');

    const { data: existing } = await supabase
      .from('archetypes')
      .select('*');

    const existingIds = new Set((existing ?? []).map((a: any) => a.customer_id));
    const missing = (customers ?? []).filter((c: any) => !existingIds.has(c.customer_id));

    if (missing.length > 0) {
      // Batch in groups of 15 to stay within token limits
      const BATCH = 15;
      for (let i = 0; i < missing.length; i += BATCH) {
        const batch = missing.slice(i, i + BATCH);
        const generated = await generateArchetypes(batch);
        if (generated.length > 0) {
          await supabase.from('archetypes').upsert(
            generated.map((a) => ({ ...a, generated_at: new Date().toISOString() })),
            { onConflict: 'customer_id' }
          );
        }
      }
    }

    const { data: all } = await supabase
      .from('archetypes')
      .select('*, customers(name, city)');

    res.json(all ?? []);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// POST /:customerId/regenerate — force fresh archetype for one customer
astrologyRouter.post('/:customerId/regenerate', async (req, res) => {
  try {
    const { customerId } = req.params;

    const { data: customer } = await supabase
      .from('customer_stats')
      .select('customer_id, name, total_spend, total_orders, days_since_last_order, city')
      .eq('customer_id', customerId)
      .single();

    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const [generated] = await generateArchetypes([customer]);
    if (!generated) return res.status(500).json({ error: 'Generation failed' });

    await supabase.from('archetypes').upsert(
      { ...generated, generated_at: new Date().toISOString() },
      { onConflict: 'customer_id' }
    );

    res.json(generated);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});