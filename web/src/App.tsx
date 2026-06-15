import { Routes, Route, NavLink, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import Customers from './pages/Customers';
import Segments from './pages/Segments';
import Campaigns from './pages/Campaigns';
import NewCampaign from './pages/NewCampaign';
import CampaignDetail from './pages/CampaignDetail';

export default function App() {
  const location = useLocation();
  const isHome = location.pathname === '/';

  const routes = (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/customers" element={<Customers />} />
      <Route path="/segments" element={<Segments />} />
      <Route path="/campaigns" element={<Campaigns />} />
      <Route path="/campaigns/new" element={<NewCampaign />} />
      <Route path="/campaigns/:id" element={<CampaignDetail />} />
    </Routes>
  );

  return (
    <div className="app">
      <aside className="sidebar">
        <h1 className="sidebar__mark">Wear Theory</h1>
        <p className="sidebar__tagline">Shopper CRM</p>
        <nav>
          <NavLink to="/" end>
            <span className="nav-index">—</span> Home
          </NavLink>
          <NavLink to="/customers">
            <span className="nav-index">01</span> Customers
          </NavLink>
          <NavLink to="/segments">
            <span className="nav-index">02</span> Segments
          </NavLink>
          <NavLink to="/campaigns">
            <span className="nav-index">03</span> Campaigns
          </NavLink>
        </nav>
        <p className="sidebar__footer">Data — Audience — Outreach</p>
      </aside>
      {isHome ? routes : <main className="main">{routes}</main>}
    </div>
  );
}