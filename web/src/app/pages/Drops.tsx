import { CHANNELS, VIBES, type Channel, type Source, type Wave } from '#shared';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api.ts';
import { Field, useAction } from '../../ui/index.tsx';
import LatticeLoader from '../../ui/react-bits/LatticeLoader/LatticeLoader.tsx';
import RubberSegment from '../../ui/react-bits/RubberSegment/RubberSegment.tsx';
import { CHANNEL_LABEL, OutreachTabs, Page } from '../parts.tsx';

interface Plan { summary: string; source: Source; waves: (Wave & { audience: number })[] }

export default function Drops() {
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [name, setName] = useState('');
  const [vibe, setVibe] = useState<string>('Minimal');
  const [plan, setPlan] = useState<(Plan & { collection: string }) | null>(null);
  const make = () => void run('plan', async () => setPlan({ ...(await api<Plan>('/drops/plan', 'POST', { collection: name, vibe })), collection: name.trim() }));
  const edit = (i: number, patch: Partial<Wave>) => setPlan((p) => p && { ...p, waves: p.waves.map((w, j) => (j === i ? { ...w, ...patch } : w)) });
  const launch = () => void run('launch', async () => {
    await api('/drops', 'POST', { collection: plan!.collection, waves: plan!.waves.map(({ audience: _, ...w }) => w) });
    navigate('/app/campaigns');
  }, 'Three drafts are ready to review');
  const most = Math.max(1, ...(plan?.waves.map((w) => w.audience) ?? []));

  return (
    <Page title="Plan a drop" tabs={<OutreachTabs />} text="Launch a collection in three waves, starting with the people who'll care the most.">
      <form className="planner" onSubmit={(e) => { e.preventDefault(); if (name.trim()) make(); }}>
        <Field label="Collection name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Winter Noir" />
        <div className="field"><label>Mood</label><RubberSegment aria-label="Mood" value={vibe} onChange={setVibe} items={[...VIBES]} trackColor="var(--panel)" thumbColor="#a8ff00" textColor="var(--dim)" activeTextColor="#0b0e05" radius={99} className="rubber" /></div>
        <button className="btn btn--lime" disabled={!name.trim() || !!busy}>{plan ? 'Plan it again' : 'Plan the drop'}</button>
      </form>
      {busy === 'plan' ? <div className="loading"><LatticeLoader label="Cutting three waves" pattern="spiral" color="var(--accent)" /></div> : plan && (
        <>
          <p className="planner__brief">{plan.summary}</p>
          <ol className="steps3">{plan.waves.map((w, i) => (
            <li key={`${plan.collection}${i}`} style={{ '--i': i } as React.CSSProperties}>
              <i className="steps3__bar" style={{ height: `${24 + (w.audience / most) * 130}px` }} aria-hidden="true" />
              <div className="steps3__head"><p className="num">{w.audience}</p><div><h2>{w.label}</h2><p className="hint">{w.segment}</p></div></div>
              <Field label="Channel">{(id) => <select id={id} className="input" value={w.channel} onChange={(e) => edit(i, { channel: e.target.value as Channel })}>{CHANNELS.map((c) => <option key={c} value={c}>{CHANNEL_LABEL[c]}</option>)}</select>}</Field>
              <Field label="Message">{(id) => <textarea id={id} className="input" rows={7} maxLength={1000} value={w.message} onChange={(e) => edit(i, { message: e.target.value })} />}</Field>
              <p className="hint">{w.rationale}</p>
            </li>
          ))}</ol>
          <div className="row row--wrap planner__go"><button className="btn btn--lime btn--lg" disabled={!!busy || plan.waves.some((w) => !w.message.trim())} onClick={launch}>Create three drafts</button><p className="hint">Saves each audience for later. Nothing is sent until you hold to send. {plan.source === 'ai' ? 'Planned by the language model.' : 'Planned from built-in templates.'}</p></div>
        </>
      )}
    </Page>
  );
}
