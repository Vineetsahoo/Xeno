import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

const ARCHETYPE_COLORS: Record<string, string> = {
  'The Considered Buyer':  '#4a9eff',
  'The Occasion Dresser':  '#bf5fff',
  'The Loyalist':          '#2ecc71',
  'The Impulse Romantic':  '#ff6b9d',
  'The Minimalist':        '#a09a90',
  'The Gift Giver':        '#f5a623',
  'The Trend Chaser':      '#ff3000',
  'The Quiet Regular':     '#5a9e8f',
  'The Big Spender':       '#ffd700',
  'The Dormant Dreamer':   '#8888aa',
};

export default function ShopperAstrology() {
  const [archetypes, setArchetypes]       = useState<any[]>([]);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState<string | null>(null);
  const [selected, setSelected]           = useState<string | null>(null);
  const [regenerating, setRegenerating]   = useState<string | null>(null);
  const canvasRef                         = useRef<HTMLCanvasElement>(null);
  const animRef                           = useRef<number>(0);
  const nodesRef                          = useRef<any[]>([]);

  useEffect(() => {
    api.getArchetypes()
      .then(setArchetypes)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  // Build constellation after data loads
  useEffect(() => {
    if (archetypes.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const W = canvas.offsetWidth;
    const H = 480;
    canvas.width  = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    // Group by archetype
    const groups: Record<string, any[]> = {};
    archetypes.forEach((a) => {
      if (!groups[a.archetype_name]) groups[a.archetype_name] = [];
      groups[a.archetype_name].push(a);
    });

    const archetypeNames = Object.keys(groups);
    const cx = W / 2;
    const cy = H / 2;
    const orbitR = Math.min(W, H) * 0.35;

    // Place archetype hubs in a circle
    const hubs = archetypeNames.map((name, i) => {
      const angle = (i / archetypeNames.length) * Math.PI * 2 - Math.PI / 2;
      return {
        x: cx + Math.cos(angle) * orbitR,
        y: cy + Math.sin(angle) * orbitR,
        name,
        color: ARCHETYPE_COLORS[name] ?? '#f5a623',
        count: groups[name].length,
        customers: groups[name],
        pulse: 0,
        hovered: false,
      };
    });

    // Customer satellites orbit their hub
    const satellites: any[] = [];
    hubs.forEach((hub) => {
      hub.customers.forEach((c: any, i: number) => {
        const angle = (i / hub.customers.length) * Math.PI * 2;
        const r = 28 + Math.random() * 18;
        satellites.push({
          hubName: hub.name,
          name: c.customers?.name ?? '?',
          angle,
          r,
          color: hub.color,
          customer: c,
        });
      });
    });

    nodesRef.current = hubs;

    let frame = 0;

    const draw = () => {
      ctx.clearRect(0, 0, W, H);

      frame++;

      // Draw constellation lines
      ctx.strokeStyle = 'rgba(240,237,232,0.04)';
      ctx.lineWidth = 1;
      hubs.forEach((hub) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(hub.x, hub.y);
        ctx.stroke();
      });

      // Draw satellites
      satellites.forEach((sat) => {
        const hub = hubs.find((h) => h.name === sat.hubName)!;
        sat.angle += 0.004;
        const sx = hub.x + Math.cos(sat.angle) * sat.r;
        const sy = hub.y + Math.sin(sat.angle) * sat.r;
        sat.sx = sx;
        sat.sy = sy;

        ctx.beginPath();
        ctx.arc(sx, sy, 3, 0, Math.PI * 2);
        ctx.fillStyle = hub.hovered ? sat.color : 'rgba(240,237,232,0.25)';
        ctx.fill();

        if (hub.hovered) {
          ctx.font = '10px Inter, sans-serif';
          ctx.fillStyle = sat.color;
          ctx.fillText(sat.name.split(' ')[0], sx + 6, sy + 4);
        }
      });

      // Draw hub nodes
      hubs.forEach((hub) => {
        hub.pulse = (hub.pulse + 0.03) % (Math.PI * 2);
        const baseR = 10 + Math.sqrt(hub.count) * 4;
        const pulseR = baseR + Math.sin(hub.pulse) * 2.5;

        // Outer glow ring
        ctx.beginPath();
        ctx.arc(hub.x, hub.y, pulseR + 8, 0, Math.PI * 2);
        ctx.strokeStyle = hub.color + '33';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Main circle
        ctx.beginPath();
        ctx.arc(hub.x, hub.y, pulseR, 0, Math.PI * 2);
        ctx.fillStyle = hub.hovered ? hub.color : hub.color + '55';
        ctx.fill();
        ctx.strokeStyle = hub.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Count badge
        ctx.font = `bold ${Math.min(12, 8 + hub.count)}px Inter, sans-serif`;
        ctx.fillStyle = hub.hovered ? '#000' : hub.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(hub.count), hub.x, hub.y);

        // Name label
        ctx.font = '10px Inter, sans-serif';
        ctx.fillStyle = hub.hovered ? hub.color : 'rgba(240,237,232,0.55)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const labelY = hub.y + pulseR + 10;
        // Wrap long names
        const words = hub.name.replace('The ', '').split(' ');
        ctx.fillText(words.join(' '), hub.x, labelY);
      });

      // Center dot
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245,166,35,0.6)';
      ctx.fill();

      animRef.current = requestAnimationFrame(draw);
    };

    draw();

    // Mouse interaction
    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      let found = false;
      hubs.forEach((hub) => {
        const dist = Math.hypot(mx - hub.x, my - hub.y);
        hub.hovered = dist < 28;
        if (hub.hovered) found = true;
      });
      canvas.style.cursor = found ? 'pointer' : 'default';
    };

    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      hubs.forEach((hub) => {
        const dist = Math.hypot(mx - hub.x, my - hub.y);
        if (dist < 28) setSelected((s) => s === hub.name ? null : hub.name);
      });
    };

    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('click', onClick);

    return () => {
      cancelAnimationFrame(animRef.current);
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('click', onClick);
    };
  }, [archetypes]);

  const selectedGroup = selected
    ? archetypes.filter((a) => a.archetype_name === selected)
    : [];

  const regenerate = async (customerId: string) => {
    setRegenerating(customerId);
    try {
      const updated = await api.regenerateArchetype(customerId);
      setArchetypes((prev) =>
        prev.map((a) => (a.customer_id === customerId ? { ...a, ...updated } : a))
      );
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRegenerating(null);
    }
  };

  return (
    <div>
      <Link to="/" className="back-link anim-fade-in">← Back to Home</Link>

      <header className="page-header">
        <span className="page-header__bg-num">✦</span>
        <p className="page-header__eyebrow">05 — Intelligence</p>
        <h1>Shopper Astrology</h1>
        <p>
          Every customer assigned a fashion archetype from their real purchase behaviour.
          {!loading && ` ${archetypes.length} shoppers mapped across ${new Set(archetypes.map(a => a.archetype_name)).size} archetypes.`}
        </p>
      </header>

      {loading ? (
        <div className="loading-state anim-fade-in">
          <p>Mapping your shoppers to the stars
            <span className="thinking-dots"><span /><span /><span /></span>
          </p>
          <p className="hint" style={{ marginTop: '8px' }}>
            Generating archetypes for the first time — one moment.
          </p>
        </div>
      ) : error ? (
        <p className="error">{error}</p>
      ) : (
        <>
          {/* Constellation canvas */}
          <div className="constellation-wrap">
            <canvas ref={canvasRef} className="constellation-canvas" />
            <p className="constellation-hint">
              Hover nodes to see members · Click to inspect
            </p>
          </div>

          {/* Selected archetype detail */}
          {selected && (
            <section className="astro-detail anim-fade-up">
              <div className="astro-detail__header">
                <div>
                  <p className="page-header__eyebrow" style={{ color: ARCHETYPE_COLORS[selected] ?? 'var(--amber)' }}>
                    {selected}
                  </p>
                  <p className="hint" style={{ margin: 0 }}>
                    {selectedGroup[0]?.description}
                  </p>
                </div>
                <button className="btn-ghost" onClick={() => setSelected(null)}>✕ Close</button>
              </div>

              <div className="astro-member-grid">
                {selectedGroup.map((a) => (
                  <div key={a.customer_id} className="astro-member">
                    <div className="astro-member__symbol"
                      style={{ color: ARCHETYPE_COLORS[a.archetype_name] ?? 'var(--amber)' }}>
                      {a.symbol}
                    </div>
                    <div className="astro-member__info">
                      <p className="astro-member__name">{a.customers?.name}</p>
                      <p className="astro-member__tip">{a.messaging_tip}</p>
                    </div>
                    <button
                      className="btn-ghost"
                      style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                      onClick={() => regenerate(a.customer_id)}
                      disabled={regenerating === a.customer_id}
                    >
                      {regenerating === a.customer_id ? '...' : '↻'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Archetype legend */}
          <section className="astro-legend">
            <p className="section-label">All archetypes</p>
            <div className="astro-legend-grid">
              {Array.from(new Set(archetypes.map((a) => a.archetype_name))).map((name) => {
                const group = archetypes.filter((a) => a.archetype_name === name);
                const color = ARCHETYPE_COLORS[name] ?? 'var(--amber)';
                return (
                  <div
                    key={name}
                    className={`astro-legend-item${selected === name ? ' astro-legend-item--active' : ''}`}
                    onClick={() => setSelected((s) => s === name ? null : name)}
                    style={{ borderColor: selected === name ? color : undefined }}
                  >
                    <span className="astro-legend-item__symbol" style={{ color }}>{group[0]?.symbol}</span>
                    <span className="astro-legend-item__name">{name}</span>
                    <span className="astro-legend-item__count" style={{ color }}>{group.length}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}