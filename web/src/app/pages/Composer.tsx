import { campaignSchema, CHANNELS, type Channel, type Source } from '#shared';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { api, useApi, type Campaign, type Segment } from '../../lib/api.ts';
import { plural } from '../../lib/format.ts';
import { useSession } from '../../lib/session.tsx';
import { Field, Loading, Problem, useAction } from '../../ui/index.tsx';
import LatticeLoader from '../../ui/react-bits/LatticeLoader/LatticeLoader.tsx';
import RubberSegment from '../../ui/react-bits/RubberSegment/RubberSegment.tsx';
import { CHANNEL_LABEL, OutreachTabs, Page, Phone } from '../parts.tsx';

/** SMS is billed per part: 160 plain characters, or 70 once a ₹ or emoji appears. */
function smsParts(text: string) {
  const plain = /^[\x20-\x7e\n\r£¥èéùìòÇØøÅåÆæßÉ¤¡ÄÖÑÜ§¿äöñüà]*$/.test(text);
  const [one, many] = plain ? [160, 153] : [70, 67];
  return text.length <= one ? 1 : Math.ceil(text.length / many);
}

export default function Composer() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { me } = useSession();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const { data: segments, error, reload } = useApi<Segment[]>('/segments');
  const { data: existing, error: missing } = useApi<{ campaign: Campaign }>(id ? `/campaigns/${id}` : null);
  const [v, setV] = useState({ name: '', segment_id: params.get('segment') ?? '', channel: 'whatsapp' as Channel, message_template: params.get('message') ?? '' });
  const [goal, setGoal] = useState('');
  const [source, setSource] = useState<Source | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => { if (existing) { const c = existing.campaign; setV({ name: c.name, segment_id: c.segment_id ?? '', channel: c.channel, message_template: c.message_template }); } }, [existing]);

  const put = (patch: Partial<typeof v>) => { setV((x) => ({ ...x, ...patch })); setErrors({}); };
  const segment = segments?.find((s) => s.id === v.segment_id);
  const draft = () => void run('draft', async () => {
    const r = await api<{ message: string; source: Source }>('/campaigns/copy', 'POST', { goal, channel: v.channel });
    put({ message_template: r.message });
    setSource(r.source);
  });
  const save = (e: FormEvent) => {
    e.preventDefault();
    const r = campaignSchema.safeParse(v);
    if (!r.success) {
      const found = Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]).reverse());
      setErrors(found);
      document.querySelector<HTMLElement>(`[name="${['name', 'segment_id', 'message_template'].find((k) => found[k])}"]`)?.focus();
      return;
    }
    void run('save', async () => { const c = await api<Campaign>(id ? `/campaigns/${id}` : '/campaigns', id ? 'PUT' : 'POST', r.data); navigate(`/app/campaigns/${c.id}`, { replace: !!id }); });
  };

  if (error && !segments) return <Problem text={error} retry={reload} />;
  if (missing) return <Problem text={missing} />;
  if (!segments || (id && !existing)) return <Loading />;
  const n = v.message_template.length;
  return (
    <Page title={id ? 'Edit campaign' : 'New campaign'} tabs={<OutreachTabs />} text="Nothing goes out from this page. You review it and send on the next one.">
      <form className="campaign composer" onSubmit={save} noValidate>
        <div className="stack">
          <Field label="Campaign name" name="name" autoFocus={!id} maxLength={100} value={v.name} error={errors.name} onChange={(e) => put({ name: e.target.value })} placeholder="Monsoon edit preview" />
          <Field label="Who is it for" error={errors.segment_id} hint={segment ? `${plural(segment.size ?? 0, 'client')} right now` : segments.length ? undefined : <>You need an audience first. <Link className="link" to="/app/audiences">Make one</Link></>}>
            {(fid) => <select id={fid} name="segment_id" className="input" aria-invalid={errors.segment_id ? true : undefined} value={v.segment_id} onChange={(e) => put({ segment_id: e.target.value })}><option value="">Choose an audience</option>{segments.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
          </Field>
          <div className="field"><label>Channel</label><RubberSegment aria-label="Channel" value={v.channel} onChange={(x) => put({ channel: x as Channel })} items={CHANNELS.map((c) => ({ value: c, label: CHANNEL_LABEL[c] }))} trackColor="var(--panel)" thumbColor="#a8ff00" textColor="var(--dim)" activeTextColor="#0b0e05" radius={99} className="rubber" /></div>
          <div className="assist">
            <Field label="Want a first draft?" value={goal} maxLength={300} onChange={(e) => setGoal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (goal.trim() && !busy) draft(); } }} placeholder="The linen shirts are back in every size" />
            <button type="button" className="btn" disabled={!goal.trim() || busy === 'draft'} onClick={draft}>Draft it</button>
          </div>
          {busy === 'draft' && <LatticeLoader label="Writing" pattern="snake" color="var(--accent)" />}
          <Field label="Message" error={errors.message_template} hint={<>{'{{name}}'} becomes each client's first name. {v.channel === 'sms' ? `${n} characters, ${plural(smsParts(v.message_template), 'part')} per SMS.` : `${n} characters.`}{source && busy !== 'draft' && (source === 'ai' ? ' Drafted by the language model.' : ' Drafted from a built-in template.')}</>}>
            {(fid) => <textarea id={fid} name="message_template" className="input" rows={7} maxLength={1000} aria-invalid={errors.message_template ? true : undefined} aria-describedby={`${fid}-note`} value={v.message_template} onChange={(e) => { put({ message_template: e.target.value }); setSource(null); }} placeholder="Hi {{name}}, ..." />}
          </Field>
          <div className="row"><button className="btn btn--lime btn--lg" disabled={busy === 'save'}>{id ? 'Save changes' : 'Save and review'}</button><button type="button" className="btn btn--bare btn--lg" onClick={() => navigate(-1)}>Cancel</button></div>
        </div>
        <aside><Phone channel={v.channel} brand={me!.workspace} text={v.message_template} /></aside>
      </form>
    </Page>
  );
}
