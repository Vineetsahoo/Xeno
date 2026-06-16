import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
const PAGE_SIZE = 10;

export default function Customers() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    api
      .getCustomers()
      .then(setCustomers)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading customers...</p>;
  if (error) return <p className="error">{error}</p>;

  const totalSpend = customers.reduce(
    (sum, c) => sum + Number(c.total_spend ?? 0),
    0,
  );
  const totalOrders = customers.reduce(
    (sum, c) => sum + Number(c.total_orders ?? 0),
    0,
  );
  const avgSpend = customers.length
    ? Math.round(totalSpend / customers.length)
    : 0;

  const totalPages = Math.max(1, Math.ceil(customers.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageCustomers = customers.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  return (
    <div>
      <Link
        to="/"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          fontWeight: 900,
          fontSize: "0.75rem",
          letterSpacing: "0.18em",
          textTransform: "uppercase",
          marginBottom: "32px",
          borderBottom: "2px solid var(--fg)",
          paddingBottom: "4px",
        }}
      >
        ← Back to Home
      </Link>
      <header className="page-header">
        <p className="page-header__eyebrow">01 — Data</p>
        <h1>Customers</h1>
        <p>
          Every shopper in the base, with lifetime spend and order activity
          pulled live from orders.
        </p>
      </header>

      <div className="stat-grid">
        <div className="stat">
          <strong>{customers.length}</strong>
          <span>Customers</span>
        </div>
        <div className="stat">
          <strong>{totalOrders}</strong>
          <span>Orders placed</span>
        </div>
        <div className="stat">
          <strong>₹{avgSpend.toLocaleString("en-IN")}</strong>
          <span>Avg. lifetime spend</span>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>City</th>
            <th>Total spend</th>
            <th>Orders</th>
            <th>Last order</th>
          </tr>
        </thead>
        <tbody>
          {pageCustomers.map((c) => (
            <tr key={c.customer_id}>
              <td>{c.name}</td>
              <td>{c.email}</td>
              <td>{c.city}</td>
              <td>₹{Number(c.total_spend).toLocaleString("en-IN")}</td>
              <td>{c.total_orders}</td>
              <td>
                {c.days_since_last_order != null
                  ? `${c.days_since_last_order} days ago`
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {totalPages > 1 && (
        <nav className="pagination" aria-label="Customer pages">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
          >
            Prev
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              onClick={() => setPage(n)}
              aria-current={n === currentPage ? "page" : undefined}
            >
              {n}
            </button>
          ))}

          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
