import { Routes, Route, NavLink } from 'react-router-dom';
import Customers from './pages/Customers';
import Segments from './pages/Segments';
import Campaigns from './pages/Campaigns';
import NewCampaign from './pages/NewCampaign';
import CampaignDetail from './pages/CampaignDetail';

export default function App() {
  return (
    <div className="app">
      <aside className="sidebar">
        <h1 className="sidebar__mark">Wear Theory</h1>
        <p className="sidebar__tagline">Shopper CRM</p>
        <nav>
          <NavLink to="/" end>
            <span className="nav-index">01</span> Customers
          </NavLink>
          <NavLink to="/segments">
            <span className="nav-index">02</span> Segments
          </NavLink>
          <NavLink to="/campaigns">
            <span className="nav-index">03</span> Campaigns
          </NavLink>
        </nav>
        <p className="sidebar__footer">Data → Audience → Outreach</p>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Customers />} />
          <Route path="/segments" element={<Segments />} />
          <Route path="/campaigns" element={<Campaigns />} />
          <Route path="/campaigns/new" element={<NewCampaign />} />
          <Route path="/campaigns/:id" element={<CampaignDetail />} />
        </Routes>
      </main>
    </div>
  );
}
