import { LIFECYCLES, LIFECYCLE_LABEL, type Shopper } from '#shared';
import { ChevronLeft, ChevronRight, LayoutGrid, List, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api, useApi } from '../../lib/api.ts';
import { readShoppers } from '../../lib/csv.ts';
import { inr, plural } from '../../lib/format.ts';
import { Dialog, Empty, Loading, Problem, useAction } from '../../ui/index.tsx';
import { Page, Stage } from '../parts.tsx';
import { fade, Look } from '../../ui/Look.tsx';
import { ClientForm } from '../ClientForm.tsx';

const SIZE = 18;

function Import({ done }: { done: (r: { added: number; skipped: number }) => void }) {
  const [file, setFile] = useState<{ name: string } & ReturnType<typeof readShoppers>>();
  const { busy, run } = useAction();
  const read = async (f?: File) => {
    if (!f) return;
    if (f.size > 900_000) return setFile({ name: f.name, rows: [], bad: [], problem: 'That file is over 900 KB. Split it and import the parts one at a time.' });
    const r = readShoppers(await f.text());
    setFile({ name: f.name, ...r, problem: r.problem ?? (r.rows.length > 1000 ? 'Import at most 1,000 clients at a time.' : undefined) });
  };
  return (
    <div className="stack">
      <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void read(e.dataTransfer.files[0]); }}>
        <input type="file" accept=".csv,text/csv" className="sr" onChange={(e) => void read(e.target.files?.[0])} />
        <b>{file?.name ?? 'Choose a CSV, or drop one here'}</b>
        <span className="hint">Needs name and email columns. Phone, city and tags are optional.</span>
      </label>
      {file?.problem && <p className="error" role="alert">{file.problem}</p>}
      {file && !file.problem && (
        <div role="status"><p>{plural(file.rows.length, 'client')} ready to import.</p>
          {file.bad.length > 0 && <p className="hint">{plural(file.bad.length, 'row')} will be left out. Line {file.bad[0]!.line}: {file.bad[0]!.why.toLowerCase()}.</p>}</div>
      )}
      <div className="dialog__foot"><button className="btn btn--lime" disabled={!file?.rows.length || !!file.problem || !!busy} onClick={() => void run('import', async () => done(await api('/shoppers/import', 'POST', { rows: file!.rows })))}>Import clients</button></div>
    </div>
  );
}

export default function Clients() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const get = (k: string) => params.get(k) ?? '';
  const update = (patch: Record<string, string>) => setParams((p) => {
    const next = new URLSearchParams(p);
    if (!('page' in patch)) next.delete('page');
    for (const [k, v] of Object.entries(patch)) if (v) next.set(k, v); else next.delete(k);
    return next;
  }, { replace: true });
  const [q, setQ] = useState(get('q'));
  useEffect(() => { if (q === get('q')) return; const t = setTimeout(() => update({ q }), 220); return () => clearTimeout(t); });

  const filter = new URLSearchParams([...['q', 'city', 'lifecycle'].flatMap((k) => (get(k) ? [[k, get(k)]] : [])), ['sort', get('sort') || 'spend']]);
  const page = Math.max(1, Number(get('page')) || 1);
  const { data, error, fresh, reload } = useApi<{ total: number; rows: Shopper[] }>(`/shoppers?${filter}&page=${page}&size=${SIZE}`);
  const { data: facets } = useApi<{ cities: { city: string; n: number }[] }>('/shoppers/facets');
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / SIZE));
  const filtered = Boolean(get('q') || get('city') || get('lifecycle'));
  const [note, setNote] = useState('');

  return (
    <Page title="Clients" text={data ? `${plural(data.total, 'person', 'people')}${filtered ? ' match' : ', each shown in the last thing they bought'}.` : ' '}
      actions={<><a className="btn" href={`/api/shoppers/export.csv?${filter}`} download>Export</a><button className="btn" onClick={() => update({ import: '1' })}>Import</button><button className="btn btn--lime" onClick={() => update({ add: '1' })}>Add client</button></>}>
      <div className="filters">
        <label className="search"><Search size={17} aria-hidden="true" /><span className="sr">Search clients</span><input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email, phone or tag" /></label>
        <select className="input" aria-label="Stage" value={get('lifecycle')} onChange={(e) => update({ lifecycle: e.target.value })}><option value="">Any stage</option>{LIFECYCLES.map((l) => <option key={l} value={l}>{LIFECYCLE_LABEL[l]}</option>)}</select>
        <select className="input" aria-label="City" value={get('city')} onChange={(e) => update({ city: e.target.value })}><option value="">Any city</option>{facets?.cities.map((c) => <option key={c.city} value={c.city}>{c.city} ({c.n})</option>)}</select>
        <select className="input" aria-label="Sort by" value={get('sort') || 'spend'} onChange={(e) => update({ sort: e.target.value })}><option value="spend">Highest spend</option><option value="recent">Newest first</option><option value="orders">Most orders</option><option value="quiet">Quiet the longest</option><option value="name">Name</option></select>
        <div className="views" role="group" aria-label="View">{([['', 'Wall', LayoutGrid], ['list', 'List', List]] as const).map(([v, label, Icon]) => <button key={label} className="icon-btn" aria-label={label} aria-pressed={get('view') === v} onClick={() => update({ view: v, page: String(page) })}><Icon size={19} /></button>)}</div>
      </div>
      {note && <p className="hint" role="status">{note}</p>}
      {error && !data ? <Problem text={error} retry={reload} /> : !data ? <Loading /> : !data.total ? (
        <Empty title={filtered ? 'Nobody fits that' : 'No clients yet'}><p>{filtered ? 'Try fewer filters.' : 'Import a CSV or add someone by hand.'}</p>{filtered && <button className="btn" onClick={() => { setQ(''); setParams({}); }}>Clear filters</button>}</Empty>
      ) : (
        <>
          {get('view') !== 'list' ? (
            <ul className="wall" data-stale={!fresh || undefined}>{data.rows.map((s) => (
              <li key={s.customer_id}><Link to={`/app/clients/${s.customer_id}`} className="card"><Look sku={s.last_sku} quiet={fade(s.days_since_last_order)} /><b>{s.name}</b><small className="num">{s.total_orders ? inr(s.total_spend) : 'No orders yet'}{s.days_since_last_order !== null && s.days_since_last_order > 45 ? `, ${s.days_since_last_order} days quiet` : ''}</small></Link></li>
            ))}</ul>
          ) : <div className="scroll" data-stale={!fresh || undefined}>
            <table className="table table--rows">
              <thead><tr><th>Name</th><th>Stage</th><th>City</th><th className="right">Orders</th><th className="right">Lifetime spend</th><th className="right">Last order</th></tr></thead>
              <tbody>{data.rows.map((s) => (
                <tr key={s.customer_id} onClick={() => navigate(`/app/clients/${s.customer_id}`)}>
                  <th scope="row"><Link to={`/app/clients/${s.customer_id}`} onClick={(e) => e.stopPropagation()}>{s.name}</Link><small>{s.email}</small></th>
                  <td><Stage value={s.lifecycle} /></td><td>{s.city}</td><td className="right num">{s.total_orders}</td><td className="right num">{inr(s.total_spend)}</td>
                  <td className="right num">{s.days_since_last_order === null ? 'Never' : s.days_since_last_order === 0 ? 'Today' : plural(s.days_since_last_order, 'day')}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>}
          {pages > 1 && <nav className="pager" aria-label="Pages"><button className="icon-btn" aria-label="Previous page" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}><ChevronLeft size={20} /></button><span className="num">Page {page} of {pages}</span><button className="icon-btn" aria-label="Next page" disabled={page >= pages} onClick={() => update({ page: String(page + 1) })}><ChevronRight size={20} /></button></nav>}
        </>
      )}
      <Dialog open={params.has('add')} onClose={() => update({ add: '', page: String(page) })} title="Add a client"><ClientForm cancel={() => update({ add: '' })} done={(s) => navigate(`/app/clients/${s.customer_id}`)} /></Dialog>
      <Dialog open={params.has('import')} onClose={() => update({ import: '', page: String(page) })} title="Import clients"><Import done={(r) => { update({ import: '' }); setNote(`Added ${plural(r.added, 'client')}.${r.skipped ? ` Skipped ${r.skipped} already on the books.` : ''}`); reload(); }} /></Dialog>
    </Page>
  );
}
