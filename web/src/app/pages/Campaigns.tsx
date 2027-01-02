import { useState } from 'react';
import { Link } from 'react-router';
import { useApi, usePoll, type Campaign } from '../../lib/api.ts';
import { date, dateTime, pct } from '../../lib/format.ts';
import { Empty, Loading, Problem } from '../../ui/index.tsx';
import RubberSegment from '../../ui/react-bits/RubberSegment/RubberSegment.tsx';
import { CampaignState, CHANNEL_LABEL, OutreachTabs, Page } from '../parts.tsx';

const SHOW = { all: 'All', draft: 'Drafts', scheduled: 'Scheduled', sent: 'Sent' } as const;
const fits = (c: Campaign, show: string) => show === 'all' || (show === 'sent' ? c.status === 'sending' || c.status === 'sent' : c.status === show);

export default function Campaigns() {
  const { data, error, reload } = useApi<Campaign[]>('/campaigns');
  const [show, setShow] = useState('all');
  usePoll(reload, 2000, !!data?.some((c) => c.status === 'sending' || c.status === 'scheduled'));
  const list = data?.filter((c) => fits(c, show));
  return (
    <Page title="Campaigns" tabs={<OutreachTabs />} text="Write to many at once, then watch who comes back." actions={<Link className="btn btn--lime" to="/app/campaigns/new">New campaign</Link>}>
      <RubberSegment aria-label="Show" value={show} onChange={setShow} items={Object.entries(SHOW).map(([value, label]) => ({ value, label }))} trackColor="var(--panel)" thumbColor="var(--raise)" textColor="var(--dim)" activeTextColor="var(--ink)" radius={99} className="rubber" />
      {error && !data ? <Problem text={error} retry={reload} /> : !list ? <Loading /> : list.length ? (
        <ul className="campaigns">{list.map((c) => (
          <li key={c.id}><Link to={`/app/campaigns/${c.id}`}>
            <div><h2>{c.name}</h2><p className="hint">{CHANNEL_LABEL[c.channel]} to {c.segment ?? 'no audience yet'}</p></div>
            <div className="campaigns__state"><CampaignState status={c.status} /><small>{c.status === 'scheduled' ? dateTime(c.scheduled_at!) : date(c.sent_at ?? c.created_at)}</small></div>
            {c.total ? (
              <dl><div><dt>Sent to</dt><dd className="num">{c.total}</dd></div><div><dt>Opened</dt><dd className="num">{pct(c.opened, c.delivered)}</dd></div><div><dt>Replied</dt><dd className="num">{c.replies}</dd></div></dl>
            ) : <p className="hint campaigns__none">Not sent yet</p>}
            <i className="campaigns__bar" aria-hidden="true"><b style={{ width: pct(c.delivered, c.total) }} /><b style={{ width: pct(c.opened, c.total) }} /><b style={{ width: pct(c.clicked, c.total) }} /></i>
          </Link></li>
        ))}</ul>
      ) : <Empty title={show === 'all' ? 'No campaigns yet' : `Nothing under ${SHOW[show as keyof typeof SHOW].toLowerCase()}`}><p>{show === 'all' ? 'Pick an audience, write a message and hold to send.' : 'Try another filter.'}</p>{show === 'all' && <Link className="btn btn--lime" to="/app/campaigns/new">New campaign</Link>}</Empty>}
    </Page>
  );
}
