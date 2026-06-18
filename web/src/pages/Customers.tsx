import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

const PAGE_SIZE = 10;

function SpendBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
      <div style={{ width: '72px', height: '6px', background: '#eee', position: 'relative' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, height: '100%', width: `${pct}%`, background: 'var(--fg)', transition: 'width 0.2s' }} />
      </div>
      <span style={{ fontFamily: 'Inter', fontSize: '0.85rem', fontWeight: 600 }}>
        ₹{Number(value).toLocaleString('en-IN')}
      </span>
    </div>
  );
}

export default function Customers() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    api.getCustomers()
      .then(setCustomers)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="loading-state">
      <p className="page-header__eyebrow">01 — Data</p>
      <p>Loading customers...</p>
    </div>
  );
  if (error) return <p className="error">{error}</p>;

  const totalSpend = customers.reduce((sum, c) => sum + Number(c.total_spend ?? 0), 0);
  const totalOrders = customers.reduce((sum, c) => sum + Number(c.total_orders ?? 0), 0);
  const avgSpend = customers.length ? Math.round(totalSpend / customers.length) : 0;
  const maxSpend = Math.max(...customers.map((c) => Number(c.total_spend ?? 0)));

  const totalPages = Math.max(1, Math.ceil(customers.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageCustomers = customers.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Top 3 cities
  const cityCount: Record<string, number> = {};
  customers.forEach((c) => { if (c.city) cityCount[c.city] = (cityCount[c.city] ?? 0) + 1; });
  const topCities = Object.entries(cityCount).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const maxCityCount = topCities[0]?.[1] ?? 1;

  return (
    <div>
      <Link to="/" className="back-link">← Back to Home</Link>

      <header className="page-header">
        <span className="page-header__bg-num">01</span>
        <p className="page-header__eyebrow">01 — Data</p>
        <h1>Customers</h1>
        <p>Every shopper in the base, with lifetime spend and order activity pulled live from orders.</p>
      </header>

      {/* Stats + City breakdown side by side */}
      <div className="customers-top">
        <div className="stat-grid" style={{ flex: 1 }}>
          <div className="stat">
            <strong>{customers.length}</strong>
            <span>Customers</span>
          </div>
          <div className="stat">
            <strong>{totalOrders}</strong>
            <span>Orders placed</span>
          </div>
          <div className="stat">
            <strong>₹{avgSpend.toLocaleString('en-IN')}</strong>
            <span>Avg. spend</span>
          </div>
        </div>

        <div className="city-breakdown">
          <p className="section-label" style={{ marginBottom: '14px' }}>Top cities</p>
          {topCities.map(([city, count]) => (
            <div key={city} className="city-row">
              <span className="city-row__name">{city}</span>
              <div className="city-row__bar-wrap">
                <div
                  className="city-row__bar"
                  style={{ width: `${Math.round((count / maxCityCount) * 100)}%` }}
                />
              </div>
              <span className="city-row__count">{count}</span>
            </div>
          ))}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th style={{ width: '40px' }}>#</th>
            <th>Name</th>
            <th>City</th>
            <th>Lifetime spend</th>
            <th>Orders</th>
            <th>Last order</th>
          </tr>
        </thead>
        <tbody>
          {pageCustomers.map((c, i) => (
            <tr key={c.customer_id}>
              <td style={{ color: '#999', fontWeight: 700, fontSize: '0.75rem' }}>
                {(currentPage - 1) * PAGE_SIZE + i + 1}
              </td>
              <td>
                <div style={{ fontWeight: 700 }}>{c.name}</div>
                <div style={{ fontSize: '0.78rem', color: '#888', marginTop: '2px' }}>{c.email}</div>
              </td>
              <td>{c.city}</td>
              <td><SpendBar value={Number(c.total_spend)} max={maxSpend} /></td>
              <td>{c.total_orders}</td>
              <td style={{ color: Number(c.days_since_last_order) > 30 ? 'var(--accent)' : 'inherit' }}>
                {c.days_since_last_order != null ? `${c.days_since_last_order}d ago` : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {totalPages > 1 && (
        <nav className="pagination" aria-label="Customer pages">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1}>Prev</button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
            <button key={n} onClick={() => setPage(n)} aria-current={n === currentPage ? 'page' : undefined}>{n}</button>
          ))}
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>Next</button>
        </nav>
      )}
    </div>
  );
}