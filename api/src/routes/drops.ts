import { Router } from 'express';
import { supabase } from '../db.js';
import { planCollectionDrop } from '../ai.js';
import { getMatchingCustomers } from '../segmentQuery.js';

export const dropsRouter = Router();

// Plan a collection drop — returns 3 waves with segment previews.
dropsRouter.post('/plan', async (req, res) => {
  try {
    const { collectionName, vibe } = req.body as { collectionName: string; vibe: string };
    if (!collectionName?.trim()) return res.status(400).json({ error: 'collectionName is required' });

    const plan = await planCollectionDrop(collectionName, vibe ?? 'minimal');

    // Attach a customer count preview to each wave so the UI
    // can show "this wave will reach N shoppers" without a separate call.
    const wavesWithCounts = await Promise.all(
      plan.waves.map(async (wave) => {
        try {
          const customers = await getMatchingCustomers(wave.segmentRules);
          return { ...wave, audienceCount: customers.length };
        } catch {
          return { ...wave, audienceCount: 0 };
        }
      })
    );

    res.json({ ...plan, waves: wavesWithCounts });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Launch all three waves as real campaigns in one click.
dropsRouter.post('/launch', async (req, res) => {
  try {
    const { collectionName, waves } = req.body as {
      collectionName: string;
      waves: Array<{
        label: string;
        segmentRules: any;
        channel: string;
        message: string;
      }>;
    };

    const created = [];

    for (const [i, wave] of waves.entries()) {
      // Save the segment first.
      const { data: segment, error: segErr } = await supabase
        .from('segments')
        .insert({
          name: `${collectionName} — ${wave.label}`,
          rules: wave.segmentRules,
        })
        .select()
        .single();

      if (segErr) throw new Error(segErr.message);

      // Create the campaign.
      const { data: campaign, error: campErr } = await supabase
        .from('campaigns')
        .insert({
          name: `${collectionName} — Wave ${i + 1}: ${wave.label}`,
          segment_id: segment.id,
          channel: wave.channel,
          message_template: wave.message,
          status: 'draft',
        })
        .select()
        .single();

      if (campErr) throw new Error(campErr.message);
      created.push(campaign);
    }

    res.status(201).json({ campaigns: created });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});