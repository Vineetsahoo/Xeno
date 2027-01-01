import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { api, useApi, type Task } from '../../lib/api.ts';
import { due, plural, today } from '../../lib/format.ts';
import { Empty, Loading, Problem, useAction } from '../../ui/index.tsx';
import { Page } from '../parts.tsx';

export default function Tasks() {
  const { data, error, reload, set } = useApi<Task[]>('/tasks');
  const { busy, run } = useAction();
  const [v, setV] = useState({ title: '', due: today() });
  if (error && !data) return <Problem text={error} retry={reload} />;
  if (!data) return <Loading />;
  const open = data.filter((t) => !t.done_at);
  const groups: [string, Task[]][] = [
    ['Late', open.filter((t) => due(t.due_on).late)], ['Today', open.filter((t) => t.due_on === today())],
    ['Coming up', open.filter((t) => t.due_on && t.due_on > today())], ['No date', open.filter((t) => !t.due_on)], ['Done lately', data.filter((t) => t.done_at)],
  ];
  const tick = (t: Task, done: boolean) => {
    set((l) => l.map((x) => (x.id === t.id ? { ...x, done_at: done ? new Date().toISOString() : null } : x)));
    void run(t.id, () => api(`/tasks/${t.id}`, 'PATCH', { done })).then((ok) => { if (!ok) void reload(); });
  };
  return (
    <Page title="Follow-ups" text={open.length ? `${plural(open.length, 'thing')} to do.` : 'All caught up.'}>
      <form className="quick" onSubmit={(e) => { e.preventDefault(); if (v.title.trim()) void run('add', async () => { await api('/tasks', 'POST', { title: v.title, due_on: v.due || null }); setV({ ...v, title: '' }); await reload(); }); }}>
        <input className="input" aria-label="New follow-up" placeholder="What needs doing?" maxLength={160} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />
        <input className="input" type="date" aria-label="Due date" value={v.due} onChange={(e) => setV({ ...v, due: e.target.value })} />
        <button className="btn btn--lime" disabled={!v.title.trim() || busy === 'add'}>Add</button>
      </form>
      {data.length ? groups.filter(([, l]) => l.length).map(([name, list]) => (
        <section key={name}><h2>{name}</h2>
          <ul className="tasks tasks--big">{list.map((t) => (
            <li key={t.id} data-done={!!t.done_at || undefined}><label><input type="checkbox" checked={!!t.done_at} onChange={(e) => tick(t, e.target.checked)} /><span>{t.title}</span></label>
              {t.shopper && <Link className="link" to={`/app/shoppers/${t.customer_id}`}>{t.shopper}</Link>}
              <small data-late={(!t.done_at && due(t.due_on).late) || undefined}>{t.done_at ? 'Done' : due(t.due_on).text}</small>
              <button className="icon-btn" aria-label={`Delete ${t.title}`} onClick={() => void run(t.id, async () => { await api(`/tasks/${t.id}`, 'DELETE'); set((l) => l.filter((x) => x.id !== t.id)); })}><Trash2 size={15} /></button></li>
          ))}</ul></section>
      )) : <Empty title="Nothing to follow up"><p>Add a reminder above, or from any shopper's page.</p></Empty>}
    </Page>
  );
}
