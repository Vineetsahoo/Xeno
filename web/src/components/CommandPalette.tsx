import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const ACTIONS = [
  { label: 'Home',          sub: 'Dashboard overview',         icon: '⌂', path: '/',              shortcut: 'H' },
  { label: 'Customers',     sub: '01 — Data layer',            icon: '○', path: '/customers',     shortcut: '1' },
  { label: 'Segments',      sub: '02 — Audience builder',      icon: '◈', path: '/segments',      shortcut: '2' },
  { label: 'Campaigns',     sub: '03 — Outreach',              icon: '◆', path: '/campaigns',     shortcut: '3' },
  { label: 'Drop Planner',  sub: '04 — AI collection planning',icon: '◇', path: '/drop',          shortcut: '4' },
  { label: 'New Campaign',  sub: 'Create and send a campaign', icon: '+', path: '/campaigns/new', shortcut: 'N' },
];

export default function CommandPalette() {
  const [open, setOpen]         = useState(false);
  const [query, setQuery]       = useState('');
  const [selected, setSelected] = useState(0);
  const navigate                = useNavigate();

  const filtered = ACTIONS.filter(
    (a) =>
      a.label.toLowerCase().includes(query.toLowerCase()) ||
      a.sub.toLowerCase().includes(query.toLowerCase())
  );

  const go = useCallback(
    (path: string) => {
      navigate(path);
      setOpen(false);
      setQuery('');
      setSelected(0);
    },
    [navigate]
  );

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
        setQuery('');
        setSelected(0);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);

  useEffect(() => { setSelected(0); }, [query]);

  useEffect(() => {
    if (!open) return;
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected((s) => Math.min(s + 1, filtered.length - 1));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected((s) => Math.max(s - 1, 0));
      }
      if (e.key === 'Enter' && filtered[selected]) {
        go(filtered[selected].path);
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [open, filtered, selected, go]);

  if (!open) return null;

  return (
    <div className="cmd-overlay" onClick={() => setOpen(false)}>
      <div className="cmd-palette" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-search">
          <span className="cmd-search__icon">⌘</span>
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages and actions..."
            className="cmd-search__input"
          />
          <span className="cmd-search__esc" onClick={() => setOpen(false)}>ESC</span>
        </div>

        <div className="cmd-results">
          {filtered.length === 0 ? (
            <p className="cmd-empty">No results for "{query}"</p>
          ) : (
            filtered.map((a, i) => (
              <button
                key={a.path}
                className={`cmd-item${i === selected ? ' cmd-item--active' : ''}`}
                onClick={() => go(a.path)}
                onMouseEnter={() => setSelected(i)}
              >
                <span className="cmd-item__icon">{a.icon}</span>
                <span className="cmd-item__body">
                  <span className="cmd-item__label">{a.label}</span>
                  <span className="cmd-item__sub">{a.sub}</span>
                </span>
                <span className="cmd-item__shortcut">{a.shortcut}</span>
              </button>
            ))
          )}
        </div>

        <div className="cmd-footer">
          <span>↑↓ navigate</span>
          <span>↵ open</span>
          <span>ESC dismiss</span>
        </div>
      </div>
    </div>
  );
}