import { Router } from 'express';
import { supabase } from '../db.js';
import { getMatchingCustomers } from '../segmentQuery.js';
import { generateCampaignCopy } from '../ai.js';

export const campaignsRouter = Router();

campaignsRouter.get('/', async (_req, res) => {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*, segments(name)')
    .order('created_at', { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

campaignsRouter.get('/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*, segments(name, rules)')
    .eq('id', req.params.id)
    .single();

  if (error) return res.status(404).json({ error: error.message });
  res.json(data);
});

campaignsRouter.post('/', async (req, res) => {
  const { name, segmentId, channel, messageTemplate } = req.body;

  const { data, error } = await supabase
    .from('campaigns')
    .insert({ name, segment_id: segmentId, channel, message_template: messageTemplate })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(data);
});

// AI: draft message copy for a goal + channel.
campaignsRouter.post('/generate-copy', async (req, res) => {
  try {
    const { goal, channel } = req.body as { goal: string; channel: string };
    if (!goal?.trim()) return res.status(400).json({ error: 'goal is required' });

    const message = await generateCampaignCopy(goal, channel);
    res.json({ message });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Aggregated delivery/engagement stats for a campaign.
campaignsRouter.get('/:id/stats', async (req, res) => {
  const { data, error } = await supabase
    .from('communications')
    .select('status')
    .eq('campaign_id', req.params.id);

  if (error) return res.status(400).json({ error: error.message });

  const stats: Record<string, number> = { queued: 0, sent: 0, delivered: 0, opened: 0, clicked: 0, failed: 0 };
  for (const row of data) stats[row.status] = (stats[row.status] ?? 0) + 1;

  res.json({ total: data.length, ...stats });
});

// Per-recipient communication rows, for the detail table.
campaignsRouter.get('/:id/communications', async (req, res) => {
  const { data, error } = await supabase
    .from('communications')
    .select('*, customers(name, email)')
    .eq('campaign_id', req.params.id)
    .order('created_at', { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

/**
 * The core send loop:
 *  1. Resolve the segment's matching customers via customer_stats.
 *  2. Create one `communications` row per recipient (status: queued),
 *     with {{name}} personalised into the message.
 *  3. Hand each communication off to the channel service, which will
 *     asynchronously call back into POST /api/receipts as the message
 *     moves through sent -> delivered -> opened -> clicked / failed.
 */
campaignsRouter.post('/:id/send', async (req, res) => {
  const campaignId = req.params.id;

  const { data: campaign, error: campaignError } = await supabase
    .from('campaigns')
    .select('*, segments(rules)')
    .eq('id', campaignId)
    .single();

  if (campaignError || !campaign) return res.status(404).json({ error: 'Campaign not found' });

  const customers = await getMatchingCustomers(campaign.segments.rules);
  if (customers.length === 0) {
    return res.status(400).json({ error: 'Segment has no matching customers' });
  }

  const rows = customers.map((c) => ({
    campaign_id: campaignId,
    customer_id: c.customer_id,
    channel: campaign.channel,
    message: campaign.message_template.replace(/{{\s*name\s*}}/gi, c.name?.split(' ')[0] ?? 'there'),
    status: 'queued' as const,
  }));

  const { data: comms, error: commsError } = await supabase.from('communications').insert(rows).select();
  if (commsError) return res.status(400).json({ error: commsError.message });

  await supabase
    .from('campaigns')
    .update({ status: 'sending', sent_at: new Date().toISOString() })
    .eq('id', campaignId);

  const channelUrl = process.env.CHANNEL_SERVICE_URL ?? 'http://localhost:4001';
  const callbackUrl = `${process.env.CRM_PUBLIC_URL ?? 'http://localhost:4000'}/api/receipts`;

  // Fire-and-forget dispatch to the channel service. At real volume this
  // would go through a queue so a slow/down channel service can't block
  // this request or drop sends — see ARCHITECTURE.md.
  for (const comm of comms) {
    fetch(`${channelUrl}/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        communicationId: comm.id,
        channel: comm.channel,
        message: comm.message,
        callbackUrl,
      }),
    }).catch((err) => console.error('channel-service send failed', comm.id, err.message));
  }

  res.json({ campaignId, recipients: comms.length });
});
