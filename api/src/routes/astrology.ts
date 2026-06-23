import { Router } from 'express';
import { supabase } from '../db.js';
import { generateArchetypes } from '../ai.js';

export const astrologyRouter = Router();

astrologyRouter.get('/', async (_req, res) => {
  try {
    const { data: customers, error: custError } = await supabase
      .from('customer_stats')
      .select('customer_id, name, total_spend, total_orders, days_since_last_order, city');

    if (custError) throw new Error(custError.message);

    const { data: existing } = await supabase
      .from('archetypes')
      .select('customer_id');

    const existingIds = new Set((existing ?? []).map((a: any) => a.customer_id));
    const missing = (customers ?? []).filter((c: any) => !existingIds.has(c.customer_id));

    if (missing.length > 0) {
      const BATCH = 10;
      for (let i = 0; i < missing.length; i += BATCH) {
        const batch = missing.slice(i, i + BATCH);
        try {
          const generated = await generateArchetypes(batch);
          if (generated.length > 0) {
            const rows = generated
              .filter((a) => a.customer_id && a.archetype_name)
              .map((a) => ({ ...a, generated_at: new Date().toISOString() }));

            if (rows.length > 0) {
              const { error: upsertError } = await supabase
                .from('archetypes')
                .upsert(rows, { onConflict: 'customer_id' });

              if (upsertError) {
                console.error('Upsert error:', upsertError.message);
              }
            }
          }
        } catch (batchErr) {
          console.error(`Batch ${i} failed:`, (batchErr as Error).message);
        }
      }
    }

    const { data: all, error: fetchError } = await supabase
      .from('archetypes')
      .select('*, customers(name, city)');

    if (fetchError) throw new Error(fetchError.message);

    res.json(all ?? []);
  } catch (err) {
    console.error('Astrology GET error:', (err as Error).message);
    res.status(400).json({ error: (err as Error).message });
  }
});

astrologyRouter.post('/:customerId/regenerate', async (req, res) => {
  try {
    const { customerId } = req.params;

    const { data: customer, error: custError } = await supabase
      .from('customer_stats')
      .select('customer_id, name, total_spend, total_orders, days_since_last_order, city')
      .eq('customer_id', customerId)
      .single();

    if (custError || !customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const generated = await generateArchetypes([customer]);

    if (!generated.length || !generated[0]?.customer_id) {
      return res.status(500).json({ error: 'AI returned empty or invalid archetype' });
    }

    const row = { ...generated[0], generated_at: new Date().toISOString() };

    const { error: upsertError } = await supabase
      .from('archetypes')
      .upsert(row, { onConflict: 'customer_id' });

    if (upsertError) throw new Error(upsertError.message);

    res.json(generated[0]);
  } catch (err) {
    console.error('Regenerate error:', (err as Error).message);
    res.status(500).json({ error: (err as Error).message });
  }
});