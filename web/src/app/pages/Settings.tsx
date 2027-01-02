import { useState } from 'react';
import { api, useApi, type Me } from '../../lib/api.ts';
import { ago, date } from '../../lib/format.ts';
import { useSession } from '../../lib/session.tsx';
import { Dialog, Field, useAction } from '../../ui/index.tsx';
import { Page } from '../parts.tsx';

interface Device { id: string; user_agent: string | null; created_at: string; last_seen_at: string; current: boolean }
function device(ua: string | null) {
  if (!ua) return 'Unknown device';
  const app = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'A browser';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${app} on ${os}` : app;
}

export default function Settings() {
  const { me, setMe } = useSession();
  const { busy, run } = useAction();
  const { data: devices, reload } = useApi<Device[]>('/account/sessions');
  const [profile, setProfile] = useState({ name: me!.name, workspace: me!.workspace });
  const [pass, setPass] = useState({ current: '', password: '' });
  const [confirm, setConfirm] = useState<'sample' | 'clear' | null>(null);
  const wipe = () => void run('data', async () => { await (confirm === 'sample' ? api('/account/sample-data', 'POST') : api('/account/data', 'DELETE')); setConfirm(null); }, confirm === 'sample' ? 'The sample brand is loaded' : 'Everything is cleared');

  return (
    <Page title="Settings">
      <div className="settings">
        <section><h2>You and your brand</h2>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); void run('profile', async () => setMe(await api<Me>('/account', 'PATCH', profile)), 'Changes saved'); }}>
            <Field label="Your name" autoComplete="name" maxLength={80} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
            <Field label="Brand name" autoComplete="organization" maxLength={60} value={profile.workspace} onChange={(e) => setProfile({ ...profile, workspace: e.target.value })} hint="Shown as the sender in message previews." />
            <div><button className="btn btn--lime" disabled={busy === 'profile'}>Save changes</button></div>
          </form></section>
        {!me!.is_demo && <section><h2>Password</h2>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); void run('password', async () => { await api('/account/password', 'POST', pass); setPass({ current: '', password: '' }); await reload(); }, 'Password changed. Other devices are signed out.'); }}>
            <input type="email" autoComplete="username" value={me!.email} readOnly hidden />
            <Field label="Current password" type="password" autoComplete="current-password" value={pass.current} onChange={(e) => setPass({ ...pass, current: e.target.value })} />
            <Field label="New password" type="password" autoComplete="new-password" value={pass.password} onChange={(e) => setPass({ ...pass, password: e.target.value })} hint="At least 10 characters." />
            <div><button className="btn btn--lime" disabled={busy === 'password' || !pass.current || !pass.password}>Change password</button></div>
          </form></section>}
        <section><h2>Where you're signed in</h2>
          <ul className="devices">{devices?.map((d) => <li key={d.id}><div><p>{device(d.user_agent)}</p><p className="hint">{d.current ? 'This device' : `Last used ${ago(d.last_seen_at)}`}, since {date(d.created_at)}</p></div>{!d.current && <button className="btn btn--sm" onClick={() => void run(d.id, async () => { await api(`/account/sessions/${d.id}`, 'DELETE'); await reload(); }, 'Signed out')}>Sign out</button>}</li>)}</ul></section>
        <section><h2>Drafts</h2><p>{me!.ai ? 'A language model writes drafts and reads audiences. Client names and contact details are never sent to it.' : 'Drafts come from built-in rules, so nothing leaves your server. Add a Groq key to the API to use a language model.'}</p></section>
        <section><h2>Data</h2><p>Replace everything here with the sample brand, or clear it and start with your own clients.</p>
          <div className="row row--wrap"><button className="btn" onClick={() => setConfirm('sample')}>Load the sample brand</button><button className="btn btn--bare btn--bad" onClick={() => setConfirm('clear')}>Clear all data</button></div></section>
      </div>
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} title={confirm === 'sample' ? 'Load the sample brand?' : 'Clear all data?'}>
        <div className="stack"><p>This deletes every client, order, conversation, audience, campaign, deal and follow-up in {me!.workspace}{confirm === 'sample' && ', then adds 60 sample clients'}. It can't be undone.</p>
          <div className="dialog__foot"><button className="btn btn--bare" onClick={() => setConfirm(null)}>Keep my data</button><button className="btn btn--bad" disabled={busy === 'data'} onClick={wipe}>{confirm === 'sample' ? 'Replace my data' : 'Clear everything'}</button></div></div>
      </Dialog>
    </Page>
  );
}
