import '../styles/app.css';
import { CalendarCheck, Flag, LayoutGrid, LogOut, Menu, Moon, Orbit, PanelsTopLeft, Scissors, Search, Send, Settings as Cog, SquareDashedMousePointer, Sun, Users, Volume1, X, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router';
import { api } from '../lib/api.ts';
import { useSession } from '../lib/session.tsx';
import { Loading, Logo } from '../ui/index.tsx';
import { LiveProvider } from './live.tsx';
import { Palette } from './Palette.tsx';
import Overview from './pages/Overview.tsx';

const Shoppers = lazy(() => import('./pages/Shoppers.tsx'));
const ShopperPage = lazy(() => import('./pages/Shopper.tsx'));
const Segments = lazy(() => import('./pages/Segments.tsx'));
const Campaigns = lazy(() => import('./pages/Campaigns.tsx'));
const CampaignPage = lazy(() => import('./pages/Campaign.tsx'));
const Composer = lazy(() => import('./pages/Composer.tsx'));
const Drops = lazy(() => import('./pages/Drops.tsx'));
const Board = lazy(() => import('./pages/Board.tsx'));
const Tasks = lazy(() => import('./pages/Tasks.tsx'));
const Astrology = lazy(() => import('./pages/Astrology.tsx'));
const Silence = lazy(() => import('./pages/Silence.tsx'));
const Settings = lazy(() => import('./pages/Settings.tsx'));

export const NAV: { to: string; label: string; icon: LucideIcon; group: number }[] = [
  { to: '/app', label: 'Today', icon: LayoutGrid, group: 0 },
  { to: '/app/shoppers', label: 'Shoppers', icon: Users, group: 0 },
  { to: '/app/board', label: 'Board', icon: PanelsTopLeft, group: 0 },
  { to: '/app/tasks', label: 'Follow-ups', icon: CalendarCheck, group: 0 },
  { to: '/app/segments', label: 'Segments', icon: SquareDashedMousePointer, group: 1 },
  { to: '/app/campaigns', label: 'Campaigns', icon: Send, group: 1 },
  { to: '/app/drops', label: 'Drop planner', icon: Scissors, group: 1 },
  { to: '/app/astrology', label: 'Astrology', icon: Orbit, group: 2 },
  { to: '/app/silence', label: 'Silence report', icon: Volume1, group: 2 },
];

function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'dark');
  const flip = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    const apply = () => {
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('wt-theme', next); } catch { /* private mode: lasts for this visit */ }
      setTheme(next);
    };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(apply);
    else apply();
  };
  return { theme, flip };
}

export default function AppRoutes() {
  const { me, setMe } = useSession();
  const { theme, flip } = useTheme();
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const side = useRef<HTMLElement>(null);

  useEffect(() => setMenu(false), [pathname]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); }
      if (e.key === 'Escape') setMenu(false);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const signOut = async () => { await api('/auth/signout', 'POST').catch(() => {}); navigate('/'); setMe(null); };

  if (!me) return null;
  return (
    <LiveProvider>
      <div className="shell" data-menu={menu || undefined}>
        <a className="skip" href="#content">Skip to content</a>
        <aside className="side" ref={side}>
          <div className="side__top">
            <Link to="/app" className="side__brand" aria-label={`${me.workspace}, today`}><Logo size={28} /><span>{me.workspace}</span></Link>
            <button className="icon-btn side__toggle" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label={menu ? 'Close menu' : 'Open menu'}>{menu ? <X size={20} /> : <Menu size={20} />}</button>
          </div>
          <div className="side__body">
            <button className="side__search" onClick={() => setPalette(true)}><Search size={17} />Search<kbd>{/Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K'}</kbd></button>
            <nav aria-label="App">
              {[0, 1, 2].map((g) => (
                <ul key={g}>{NAV.filter((n) => n.group === g).map((n) => <li key={n.to}><NavLink to={n.to} end={n.to === '/app'}><n.icon size={18} strokeWidth={1.75} />{n.label}</NavLink></li>)}</ul>
              ))}
            </nav>
            <div className="side__foot">
              {me.is_demo && <p className="side__demo"><Flag size={15} />This is a demo copy. It is deleted after a day. <Link to="/" onClick={(e) => { e.preventDefault(); void signOut().then(() => navigate('/signup')); }}>Create your own</Link></p>}
              <div className="row">
                <NavLink to="/app/settings" className="side__me"><Cog size={18} strokeWidth={1.75} /><span>{me.name}</span></NavLink>
                <button className="icon-btn" onClick={flip} aria-label={theme === 'dark' ? 'Turn the lights on' : 'Turn the lights off'}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
                <button className="icon-btn" onClick={signOut} aria-label="Sign out"><LogOut size={18} /></button>
              </div>
            </div>
          </div>
        </aside>
        <main className="main" id="content" tabIndex={-1}>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route index element={<Overview />} />
              <Route path="shoppers" element={<Shoppers />} />
              <Route path="shoppers/:id" element={<ShopperPage key={pathname} />} />
              <Route path="board" element={<Board />} />
              <Route path="tasks" element={<Tasks />} />
              <Route path="segments" element={<Segments />} />
              <Route path="campaigns" element={<Campaigns />} />
              <Route path="campaigns/new" element={<Composer key="new" />} />
              <Route path="campaigns/:id" element={<CampaignPage key={pathname} />} />
              <Route path="campaigns/:id/edit" element={<Composer key={pathname} />} />
              <Route path="drops" element={<Drops />} />
              <Route path="astrology" element={<Astrology />} />
              <Route path="silence" element={<Silence />} />
              <Route path="settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/app" replace />} />
            </Routes>
          </Suspense>
        </main>
        {palette && <Palette close={() => setPalette(false)} />}
      </div>
    </LiveProvider>
  );
}
