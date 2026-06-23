import { Routes, Route, NavLink } from 'react-router-dom';
import Home from './pages/Home';
import Customers from './pages/Customers';
import Segments from './pages/Segments';
import Campaigns from './pages/Campaigns';
import NewCampaign from './pages/NewCampaign';
import CampaignDetail from './pages/CampaignDetail';
import CollectionDrop from './pages/CollectionDrop';
import ShopperAstrology from './pages/ShopperAstrology';
import SilenceReport from './pages/SilenceReport';
import CommandPalette from './components/CommandPalette';
import ThemeToggle from './components/ThemeToggle';

const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'navbar__link active' : 'navbar__link';

export default function App() {
  return (
    <div className="app">
      <CommandPalette />

      <header className="navbar">
        <div className="navbar__brand">
          <span className="navbar__mark">Wear Theory</span>
          <span className="navbar__tagline">Shopper CRM</span>
        </div>

        <nav className="navbar__nav">
          <NavLink to="/" end className={navClass}>
            <span className="navbar__index">—</span>Home
          </NavLink>
          <NavLink to="/customers" className={navClass}>
            <span className="navbar__index">01</span>Customers
          </NavLink>
          <NavLink to="/segments" className={navClass}>
            <span className="navbar__index">02</span>Segments
          </NavLink>
          <NavLink to="/campaigns" className={navClass}>
            <span className="navbar__index">03</span>Campaigns
          </NavLink>
          <NavLink to="/drop" className={navClass}>
            <span className="navbar__index">04</span>Drop Planner
          </NavLink>
          <NavLink to="/astrology" className={navClass}>
            <span className="navbar__index">05</span>Astrology
          </NavLink>
          <NavLink to="/silence" className={navClass}>
            <span className="navbar__index">06</span>Silence
          </NavLink>
        </nav>

        <div className="navbar__actions">
          <ThemeToggle />
          <button
            className="navbar__cmd"
            onClick={() =>
              window.dispatchEvent(
                new KeyboardEvent('keydown', {
                  key: 'k',
                  metaKey: true,
                  bubbles: true,
                })
              )
            }
          >
            ⌘K
          </button>
        </div>
      </header>

      <main className="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/segments" element={<Segments />} />
          <Route path="/campaigns" element={<Campaigns />} />
          <Route path="/campaigns/new" element={<NewCampaign />} />
          <Route path="/campaigns/:id" element={<CampaignDetail />} />
          <Route path="/drop" element={<CollectionDrop />} />
          <Route path="/astrology" element={<ShopperAstrology />} />
          <Route path="/silence" element={<SilenceReport />} />
        </Routes>
      </main>
    </div>
  );
}