import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, useApi, usePoll, type Campaign, type Message } from '../../lib/api.ts';
import { ago, dateTime, pct, plural } from '../../lib/format.ts';
import { useSession } from '../../lib/session.tsx';
import { Dialog, Field, Loading, Problem, useAction, useToast } from '../../ui/index.tsx';
import HoldButton from '../../ui/react-bits/HoldButton/HoldButton.tsx';
import { Look } from '../../ui/Look.tsx';
import { did } from '../guide.tsx';
import { CampaignState, CHANNEL_LABEL, CommState, FAILURE, OutreachTabs, Page, Phone } from '../parts.tsx';

interface Data { campaign: Campaign; messages: Message[]; audience: { n: number; reachable: number } | null }
const FUNNEL = [['sent', 'Sent'], ['delivered', 'Delivered'], ['opened', 'Opened'], ['clicked', 'Clicked']] as const;
/** The value a datetime-local input expects, in the person's own time zone. */
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export default function CampaignPage() {
  const { id } = useParams();
  const { me } = useSession();
  const navigate = useNavigate();
  const say = useToast();
  const { busy, run } = useAction();
  const { data, error, reload } = useApi<Data>(`/campaigns/${id}`);
  const [dialog, setDialog] = useState<'schedule' | 'delete' | null>(null);
  const [at, setAt] = useState('');

  // Results unfold over a minute or so. Once they have settled, look less often.
  const sentAgo = data?.campaign.sent_at ? Date.now() - Date.parse(data.campaign.sent_at) : Infinity;
  usePoll(reload, data?.campaign.status === 'sending' ? 1000 : 3000, data?.campaign.status === 'scheduled' || data?.campaign.status === 'sending' || sentAgo < 300_000);

  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data) return <Loading />;
  const { campaign: c, messages, audience } = data;
  const open = c.status === 'draft' || c.status === 'scheduled';
  const reach = audience?.reachable ?? 0;
  const act = (path: string, done: string, body?: unknown) => run(path, async () => { await api(`/campaigns/${id}/${path}`, 'POST', body); setDialog(null); await reload(); }, done);

  return (
    <Page title={c.name} tabs={<OutreachTabs />} text={<><CampaignState status={c.status} /> {CHANNEL_LABEL[c.channel]} to {c.segment ?? 'no audience'}{c.status === 'scheduled' && `, ${dateTime(c.scheduled_at!)}`}{c.sent_at && `, ${ago(c.sent_at)}`}</>}
      actions={<>{open && <Link className="btn" to={`/app/campaigns/${id}/edit`}>Edit</Link>}{c.status !== 'sending' && <button className="btn btn--bare btn--bad" onClick={() => setDialog('delete')}>Delete</button>}</>}>
      <div className="campaign">
        <div>
          {open ? (
            <section className="launch marks">
              <p className="launch__n num">{reach}</p>
              <h2>{!c.segment_id ? 'Choose who this goes to' : reach ? `${reach === 1 ? 'person' : 'people'} will get this` : 'Nobody to send to yet'}</h2>
              <p className="hint">{!c.segment_id ? 'The audience for this campaign was deleted. Edit the campaign to pick another.' : audience && audience.n > reach ? `${plural(audience.n - reach, 'person', 'people')} in this audience opted out and will be skipped.` : reach ? 'Everyone in this audience is happy to hear from you.' : 'This audience is empty right now.'}</p>
              {reach > 0 && (
                <div className="row row--wrap">
                  <HoldButton size="lg" radius={99} holdTime={1200} resetAfter={4000} disabled={busy === 'send'} backgroundColor="var(--raise)" textColor="var(--ink)" fillColor="#a8ff00" fillTextColor="#0b0e05" doneLabel="On its way"
                    onHold={() => void act('send', `Sending to ${plural(reach, 'client')}`).then(() => did('send'))} onTap={() => say('Hold the button down to send')}>Hold to send now</HoldButton>
                  {c.status === 'scheduled' ? <button className="btn btn--lg" onClick={() => void act('unschedule', 'Back to draft')}>Cancel the schedule</button>
                    : <button className="btn btn--lg btn--bare" onClick={() => { setAt(localInput(new Date(Date.now() + 3_600_000))); setDialog('schedule'); }}>Schedule for later</button>}
                </div>
              )}
            </section>
          ) : (
            <section className="funnel" aria-label="Results">
              {FUNNEL.map(([k, label]) => <div key={k}><p className="num">{c[k]}</p><i style={{ height: `${c.total ? Math.max(1.5, (c[k] / c.total) * 100) : 1.5}%` }} /><span>{label}<small className="num">{pct(c[k], c.total)}</small></span></div>)}
            </section>
          )}
          {messages.length > 0 && (
            <section>
              <h2>Who came back</h2>
              <p className="hint">Everyone starts as text. Opening it brings them half way, and a click or a reply brings them all the way back.{c.failed > 0 && ` ${plural(c.failed, 'message')} didn't get through.`}</p>
              <ul className="wall wall--small">{[...messages].sort((a, b) => a.shopper.localeCompare(b.shopper)).map((m) => (
                <li key={m.id}><Link to={m.reply ? `/app/inbox/${m.customer_id}` : `/app/clients/${m.customer_id}`} className="card" data-status={m.reply ? 'replied' : m.status}>
                  <Look live sku={m.last_sku} quiet={m.reply || m.status === 'clicked' ? 0 : m.status === 'opened' ? 0.5 : 1} />
                  <b>{m.shopper}</b>{m.reply ? <small className="card__reply">“{m.reply}”</small> : m.status === 'failed' ? <small className="error">{FAILURE[m.failure_reason ?? ''] ?? 'Failed'}</small> : <small><CommState status={m.status} /></small>}
                </Link></li>
              ))}</ul>
            </section>
          )}
        </div>
        <aside><Phone channel={c.channel} brand={me!.workspace} text={c.message_template} /></aside>
      </div>
      <Dialog open={dialog === 'schedule'} onClose={() => setDialog(null)} title="Schedule this campaign">
        <form onSubmit={(e) => { e.preventDefault(); if (at) void act('schedule', 'Scheduled', { at: new Date(at).toISOString() }); }}>
          <Field label="Send at" type="datetime-local" required value={at} min={localInput(new Date())} onChange={(e) => setAt(e.target.value)} hint="Your local time. The audience is checked again at that moment, so new matches are included." />
          <div className="dialog__foot"><button className="btn btn--lime" disabled={busy === 'schedule'}>Schedule</button></div>
        </form>
      </Dialog>
      <Dialog open={dialog === 'delete'} onClose={() => setDialog(null)} title={`Delete "${c.name}"?`}>
        <div className="stack"><p>{c.total ? 'Its results go too, and it disappears from the history of everyone who got it.' : 'The draft will be gone for good.'}</p>
          <div className="dialog__foot"><button className="btn btn--bare" onClick={() => setDialog(null)}>Keep it</button><button className="btn btn--bad" onClick={() => void run('delete', async () => { await api(`/campaigns/${id}`, 'DELETE'); navigate('/app/campaigns', { replace: true }); }, 'Campaign deleted')}>Delete campaign</button></div></div>
      </Dialog>
    </Page>
  );
}
