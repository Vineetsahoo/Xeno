import { db } from '../db/index.ts';
import { finishIfDone, sendCampaign } from '../modules/campaigns.ts';
import { HttpError } from './http.ts';

/** One pass: send what is due, close what is stuck, clear what has expired. */
export async function tick() {
  const due = await db.query<{ id: string; workspace_id: string }>(
    `select id, workspace_id from campaigns where status = 'scheduled' and scheduled_at <= now() order by scheduled_at limit 20`);
  for (const c of due) {
    try {
      await sendCampaign(c.workspace_id, c.id);
    } catch (err) {
      console.error(`[scheduler] campaign ${c.id}:`, (err as Error).message);
      // An empty segment won't fix itself in 15 seconds. Hand it back as a draft.
      if (err instanceof HttpError) await db.query(`update campaigns set status = 'draft', scheduled_at = null where id = $1 and status = 'scheduled'`, [c.id]);
    }
  }
  // Messages with no word from the channel for ten minutes, for example after a restart.
  const stuck = await db.query<{ campaign_id: string; workspace_id: string }>(
    `update communications set status = 'failed', failed_at = now(), failure_reason = 'timed_out'
     where status in ('queued', 'sent') and created_at < now() - interval '10 minutes'
       and campaign_id in (select id from campaigns where status = 'sending') returning campaign_id, workspace_id`);
  for (const c of new Map(stuck.map((s) => [s.campaign_id, s])).values()) await finishIfDone(c.workspace_id, c.campaign_id);

  await db.query('delete from sessions where expires_at < now()');
  await db.query('delete from password_resets where expires_at < now()');
  await db.query(`delete from workspaces where is_demo and created_at < now() - interval '1 day'`);
}

export function startScheduler(everyMs = 15_000) {
  let running = false;
  return setInterval(async () => {
    if (running) return;
    running = true;
    await tick().catch((err) => console.error('[scheduler]', err));
    running = false;
  }, everyMs);
}
