import '../styles/app.css';
import { ChartNoAxesColumn, LogOut, MessageSquare, PanelsTopLeft, Search, Send, Sun, Users, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router';
import { api, useApi, usePoll } from '../lib/api.ts';
import { initials } from '../lib/format.ts';
import { useSession } from '../lib/session.tsx';
import { Loading, Logo } from '../ui/index.tsx';
import { Guide } from './guide.tsx';
import { Palette } from './Palette.tsx';
import Today from './pages/Today.tsx';

const Inbox = lazy(() => import('./pages/Inbox.tsx'));
const Clients = lazy(() => import('./pages/Clients.tsx'));
const Client = lazy(() => import('./pages/Client.tsx'));
const Pipeline = lazy(() => import('./pages/Pipeline.tsx'));
const Campaigns = lazy(() => import('./pages/Campaigns.tsx'));
const Campaign = lazy(() => import('./pages/Campaign.tsx'));
const Composer = lazy(() => import('./pages/Composer.tsx'));
const Audiences = lazy(() => import('./pages/Audiences.tsx'));
const Drops = lazy(() => import('./pages/Drops.tsx'));
const Insights = lazy(() => import('./pages/Insights.tsx'));
const Settings = lazy(() => import('./pages/Settings.tsx'));

export const NAV: { to: string; label: string; icon: LucideIcon; also?: string[] }[] = [
  { to: '/app', label: 'Today', icon: Sun },
  { to: '/app/inbox', label: 'Inbox', icon: MessageSquare },
  { to: '/app/clients', label: 'Clients', icon: Users },
  { to: '/app/pipeline', label: 'Pipeline', icon: PanelsTopLeft },
  { to: '/app/campaigns', label: 'Campaigns', icon: Send, also: ['/app/audiences', '/app/drops'] },
  { to: '/app/insights', label: 'Insights', icon: ChartNoAxesColumn },
];

const Keyed = ({ page: Page }: { page: React.ComponentType }) => <Page key={useParams().id} />;

export default function AppRoutes() {
  const { me, setMe } = useSession();
  const [palette, setPalette] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { data: pulse, reload } = useApi<{ unread: number }>('/overview/pulse');
  usePoll(reload, 5000);
  useEffect(() => { void reload(); }, [pathname, reload]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); } };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const leave = async (to: string) => { await api('/auth/signout', 'POST').catch(() => {}); navigate(to); setMe(null); };

  if (!me) return null;
  return (
    <div className="shell">
      <a className="skip" href="#content">Skip to content</a>
      <header className="rail">
        <Link to="/app" className="rail__brand" aria-label={`${me.workspace}, today`}><Logo size={34} /></Link>
        <nav aria-label="App">
          <ul>{NAV.map((n) => (
            <li key={n.to}><NavLink to={n.to} end={n.to === '/app'} className={({ isActive }) => (isActive || n.also?.some((a) => pathname.startsWith(a)) ? 'active' : '')}>
              <n.icon size={21} strokeWidth={1.6} /><span>{n.label}</span>
              {n.to === '/app/inbox' && !!pulse?.unread && <b className="rail__badge num"><span className="sr">, </span>{pulse.unread}<span className="sr"> waiting</span></b>}
            </NavLink></li>
          ))}</ul>
        </nav>
        <div className="rail__foot">
          <button className="icon-btn" onClick={() => setPalette(true)} aria-label={`Search (${/Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K'})`}><Search size={20} /></button>
          <NavLink to="/app/settings" className="rail__me" aria-label={`${me.name}, settings`}>{initials(me.name)}</NavLink>
          <button className="icon-btn" onClick={() => void leave('/')} aria-label="Sign out"><LogOut size={19} /></button>
        </div>
      </header>
      <main className="main" id="content" tabIndex={-1}>
        {me.is_demo && <p className="demo">This is your own copy of a made-up label. Change anything. It is deleted after a day. <button className="link" onClick={() => void leave('/signup')}>Start a real one</button></p>}
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route index element={<Today />} />
            <Route path="inbox" element={<Inbox />} />
            <Route path="inbox/:id" element={<Inbox />} />
            <Route path="clients" element={<Clients />} />
            <Route path="clients/:id" element={<Keyed page={Client} />} />
            <Route path="pipeline" element={<Pipeline />} />
            <Route path="campaigns" element={<Campaigns />} />
            <Route path="campaigns/new" element={<Composer key="new" />} />
            <Route path="campaigns/:id" element={<Keyed page={Campaign} />} />
            <Route path="campaigns/:id/edit" element={<Keyed page={Composer} />} />
            <Route path="audiences" element={<Audiences />} />
            <Route path="drops" element={<Drops />} />
            <Route path="insights" element={<Insights />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/app" replace />} />
          </Routes>
        </Suspense>
      </main>
      <Guide />
      {palette && <Palette close={() => setPalette(false)} />}
    </div>
  );
}
