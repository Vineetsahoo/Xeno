import type { Shopper } from '#shared';
import { Plus, Scissors, User, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useApi } from '../lib/api.ts';
import { NAV } from './AppRoutes.tsx';

/** Opens instantly, with no animation: people use it dozens of times a day. */
export function Palette({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [at, setAt] = useState(0);
  const navigate = useNavigate();
  const { data, fresh } = useApi<{ rows: Shopper[] }>(search ? `/shoppers?size=6&sort=spend&q=${encodeURIComponent(search)}` : null);

  useEffect(() => { ref.current!.showModal(); }, []);
  useEffect(() => { const t = setTimeout(() => setSearch(q.trim()), 140); return () => clearTimeout(t); }, [q]);

  const places = [...NAV, { to: '/app/campaigns/new', label: 'New campaign', icon: Plus }, { to: '/app/audiences', label: 'Audiences', icon: Users }, { to: '/app/drops', label: 'Plan a drop', icon: Scissors }, { to: '/app/clients?add=1', label: 'Add a client', icon: Plus }, { to: '/app/settings', label: 'Settings', icon: User }];
  const items = [
    ...places.filter((p) => p.label.toLowerCase().includes(q.trim().toLowerCase())).map((p) => ({ key: p.to, to: p.to, label: p.label, note: '', icon: p.icon })),
    ...(q.trim() && fresh ? (data?.rows ?? []) : []).map((s) => ({ key: s.customer_id, to: `/app/clients/${s.customer_id}`, label: s.name, note: [s.city, s.email].filter(Boolean).join(', '), icon: User })),
  ];
  const active = Math.min(at, items.length - 1);
  const go = (to: string) => { close(); navigate(to); };

  return (
    <dialog ref={ref} className="palette" aria-label="Search" onClose={close} onMouseDown={(e) => e.target === ref.current && close()}>
      <input
        value={q} placeholder="Find a client or a page" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={items[active] ? `p-${active}` : undefined} aria-label="Find a client or a page"
        onChange={(e) => { setQ(e.target.value); setAt(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt((active + 1) % items.length); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setAt((active - 1 + items.length) % items.length); }
          if (e.key === 'Enter' && items[active]) { e.preventDefault(); go(items[active].to); }
        }}
      />
      <ul id="palette-list" role="listbox">
        {items.map((it, i) => (
          <li key={it.key} id={`p-${i}`} role="option" aria-selected={i === active} onMouseMove={() => setAt(i)} onClick={() => go(it.to)}><it.icon size={17} /><span>{it.label}</span><small>{it.note}</small></li>
        ))}
        {!items.length && <li className="palette__none">Nothing called "{q}"</li>}
      </ul>
    </dialog>
  );
}
