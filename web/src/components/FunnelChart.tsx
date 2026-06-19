import { useEffect, useState } from 'react';

interface FunnelStats {
  total: number;
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  failed: number;
}

const STAGES = [
  { key: 'sent',      label: 'Sent',      color: '#4a9eff' },
  { key: 'delivered', label: 'Delivered', color: '#2ecc71' },
  { key: 'opened',    label: 'Opened',    color: '#f5a623' },
  { key: 'clicked',   label: 'Clicked',   color: '#bf5fff' },
  { key: 'failed',    label: 'Failed',    color: '#ff3000' },
];

export default function FunnelChart({ stats }: { stats: FunnelStats }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(false);
    const t = setTimeout(() => setReady(true), 80);
    return () => clearTimeout(t);
  }, [stats.total, stats.clicked]);

  const base = stats.total || 1;

  return (
    <div className="funnel">
      <p className="section-label">Delivery funnel</p>
      {STAGES.map((stage, i) => {
        const value = (stats as any)[stage.key] ?? 0;
        const pct = base > 0 ? (value / base) * 100 : 0;
        const prevVal = i === 0
          ? base
          : (stats as any)[STAGES[i - 1].key] ?? 0;
        const conv = prevVal > 0 ? Math.round((value / prevVal) * 100) : 0;

        return (
          <div key={stage.key} className="funnel__row">
            {i > 0 && (
              <div className="funnel__conv">
                <span style={{ color: conv > 70 ? '#2ecc71' : conv > 40 ? '#f5a623' : '#ff3000' }}>
                  ↓ {conv}%
                </span>
              </div>
            )}
            <div className="funnel__stage">
              <span className="funnel__label">{stage.label}</span>
              <div className="funnel__track">
                <div
                  className="funnel__bar"
                  style={{
                    width: ready ? `${Math.max(pct, 0.5)}%` : '0%',
                    background: stage.color,
                    transitionDelay: `${i * 0.15}s`,
                  }}
                />
              </div>
              <div className="funnel__right">
                <strong>{value.toLocaleString('en-IN')}</strong>
                <span>{Math.round(pct)}%</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}