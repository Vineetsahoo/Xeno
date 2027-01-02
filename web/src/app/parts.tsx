import { CHANNEL_LABEL, LIFECYCLE_LABEL, SEGMENT_FIELDS, SEGMENT_OPS, type CampaignStatus, type CommStatus, type Lifecycle, type SegmentRules } from '#shared';
import { useEffect, type ReactNode } from 'react';
import { NavLink } from 'react-router';
import StatusMark, { type StatusMarkStatus } from '../ui/react-bits/StatusMark/StatusMark.tsx';

export { CHANNEL_LABEL };

export function Page({ title, heading, text, actions, tabs, children }: { tabs?: ReactNode; title: string; heading?: ReactNode; text?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  useEffect(() => { document.title = `${title} | Wear Theory`; }, [title]);
  return (
    <div className="page">
      {tabs}
      <header className="page__head">
        <div><h1>{heading ?? title}</h1>{text && <p>{text}</p>}</div>
        {actions && <div className="row row--wrap">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

/** Everything about reaching many people at once lives under one roof. */
export const OutreachTabs = () => (
  <nav className="tabs" aria-label="Campaigns">{[['campaigns', 'Campaigns'], ['audiences', 'Audiences'], ['drops', 'Plan a drop']].map(([to, label]) => <NavLink key={to} to={`/app/${to}`}>{label}</NavLink>)}</nav>
);

export const Stage = ({ value }: { value: Lifecycle }) => <span className="stage" data-stage={value}>{LIFECYCLE_LABEL[value]}</span>;

const CAMPAIGN: Record<CampaignStatus, [string, StatusMarkStatus]> = {
  draft: ['Draft', 'pending'], scheduled: ['Scheduled', 'pending'], sending: ['Sending', 'running'], sent: ['Sent', 'done'],
};
export const CampaignState = ({ status }: { status: CampaignStatus }) => (
  <StatusMark status={CAMPAIGN[status][1]} label={CAMPAIGN[status][0]} size={17} fontSize={15} strike={false} color="var(--dim)" doneColor="var(--accent)" />
);

export const COMM_LABEL: Record<CommStatus, string> = { queued: 'Waiting', sent: 'Sent', delivered: 'Delivered', opened: 'Opened', clicked: 'Clicked', failed: 'Failed' };
export const CommState = ({ status }: { status: CommStatus }) => <span className="comm" data-status={status}>{COMM_LABEL[status]}</span>;
export const FAILURE: Record<string, string> = {
  invalid_recipient: 'The number or address is not valid', delivery_failed: "It couldn't be delivered",
};

export function rulesText(rules: SegmentRules) {
  if (!rules.conditions?.length) return 'Everyone';
  return rules.conditions.map((c) => {
    const f = SEGMENT_FIELDS[c.field];
    const value = c.field === 'lifecycle' ? LIFECYCLE_LABEL[c.value as Lifecycle] : typeof c.value === 'number' ? c.value.toLocaleString('en-IN') : c.value;
    return `${f.label} ${SEGMENT_OPS[c.op]} ${f.unit}${value}`;
  }).join(rules.match === 'all' ? ', and ' : ', or ');
}

/** How a message looks when it lands. The layout follows the channel. */
export function Phone({ channel, brand, text, name = 'Priya' }: { channel: string; brand: string; text: string; name?: string }) {
  const shown = text.replace(/{{\s*name\s*}}/gi, name);
  return (
    <figure className="phone" data-channel={channel}>
      <div className="phone__screen">
        <div className="phone__top"><i>{brand.charAt(0).toUpperCase()}</i><div><b>{brand}</b><span>{channel === 'email' ? `to ${name.toLowerCase()}@example.com` : channel === 'whatsapp' ? 'Business account' : channel === 'rcs' ? 'Verified sender' : 'Text message'}</span></div></div>
        <div className="phone__body">{shown ? <p>{shown}</p> : <p className="phone__blank">Your message shows up here as you write it.</p>}{channel === 'rcs' && shown && <span className="phone__action">See the piece</span>}</div>
      </div>
      <figcaption>Preview for {name}</figcaption>
    </figure>
  );
}
