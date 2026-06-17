import { Routes, Route, NavLink } from 'react-router-dom';
import Home from './pages/Home';
import Customers from './pages/Customers';
import Segments from './pages/Segments';
import Campaigns from './pages/Campaigns';
import NewCampaign from './pages/NewCampaign';
import CampaignDetail from './pages/CampaignDetail';
import CollectionDrop from './pages/CollectionDrop';

export default function App() {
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
          <NavLink to="/drop">
            <span className="nav-index">04</span> Drop Planner
          </NavLink>
        </nav>
        <p className="sidebar__footer">Data — Audience — Drop</p>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/segments" element={<Segments />} />
          <Route path="/campaigns" element={<Campaigns />} />
          <Route path="/campaigns/new" element={<NewCampaign />} />
          <Route path="/campaigns/:id" element={<CampaignDetail />} />
          <Route path="/drop" element={<CollectionDrop />} />
        </Routes>
      </main>
    </div>
  );
}