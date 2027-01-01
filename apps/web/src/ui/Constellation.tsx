import { useEffect, useRef } from 'react';

export interface Star { id: string; name: string; sign: string }
interface Props { stars: Star[]; selected?: string | null; onSelect?: (sign: string) => void; height?: number }

/** Every shopper orbits the archetype they belong to. Bigger hubs have more people. */
export function Constellation({ stars, selected, onSelect, height = 460 }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ selected, onSelect });
  live.current = { selected, onSelect };

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const groups = new Map<string, Star[]>();
    for (const s of stars) groups.set(s.sign, [...(groups.get(s.sign) ?? []), s]);
    const names = [...groups.keys()].sort((a, b) => groups.get(b)!.length - groups.get(a)!.length);
    let w = 0, h = 0, raf = 0, visible = false, hover: string | null = null, last = 0, t = 0;
    let hubs: { name: string; x: number; y: number; r: number; people: Star[] }[] = [];

    const place = () => {
      const dpr = Math.min(2, devicePixelRatio);
      w = el.clientWidth; h = el.clientHeight;
      el.width = w * dpr; el.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const narrow = w < 560;
      const cols = narrow ? 2 : Math.ceil(names.length / 2), rows = Math.ceil(names.length / cols);
      hubs = names.map((name, i) => {
        const people = groups.get(name)!;
        const row = Math.floor(i / cols), col = i % cols;
        const inRow = Math.min(cols, names.length - row * cols);
        return {
          name, people, r: 5 + Math.sqrt(people.length) * 2.6,
          x: ((col + 0.5) / inRow) * w, y: ((row + 0.5) / rows) * h + (narrow ? 0 : (col % 2 ? 1 : -1) * h * 0.06) - 6,
        };
      });
      draw();
    };
    const draw = () => {
      const css = getComputedStyle(el);
      const ink = css.getPropertyValue('--ink').trim(), accent = css.getPropertyValue('--bar').trim(), ground = css.getPropertyValue('--ground').trim();
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = ink; ctx.globalAlpha = 0.14; ctx.lineWidth = 1;
      ctx.beginPath();
      hubs.forEach((a, i) => { const b = hubs[i + 1]; if (b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); } });
      ctx.stroke();
      for (const hub of hubs) {
        const on = hover === hub.name || live.current.selected === hub.name;
        const room = Math.min(58, (h / (w < 560 ? Math.ceil(names.length / 2) : 2)) * 0.36, w / 5);
        hub.people.forEach((_, i) => {
          const ring = i % 3, angle = i * 2.4 + t * (0.12 + ring * 0.05) * (ring === 1 ? -1 : 1);
          const d = hub.r + 9 + ring * Math.max(5, (room - hub.r - 12) / 3);
          ctx.globalAlpha = on ? 1 : 0.55;
          ctx.fillStyle = on ? accent : ink;
          ctx.beginPath(); ctx.arc(hub.x + Math.cos(angle) * d, hub.y + Math.sin(angle) * d, on ? 2.6 : 1.8, 0, 7); ctx.fill();
        });
        ctx.globalAlpha = 1;
        ctx.fillStyle = ground; ctx.beginPath(); ctx.arc(hub.x, hub.y, hub.r + 3, 0, 7); ctx.fill();
        ctx.fillStyle = accent; ctx.globalAlpha = on ? 1 : 0.8; ctx.beginPath(); ctx.arc(hub.x, hub.y, hub.r, 0, 7); ctx.fill();
        ctx.globalAlpha = on ? 1 : 0.72; ctx.fillStyle = ink;
        ctx.font = '500 13px "Funnel Sans Variable", Arial, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`${hub.name.replace('The ', '')}  ${hub.people.length}`, hub.x, hub.y + room + 16);
      }
      ctx.globalAlpha = 1;
    };
    const frame = (now: number) => {
      if (!visible) return;
      t += Math.min(50, now - last) / 1000; last = now;
      draw();
      if (!still.matches) raf = requestAnimationFrame(frame);
    };
    const at = (e: MouseEvent) => {
      const b = el.getBoundingClientRect();
      return hubs.find((s) => Math.hypot(e.clientX - b.left - s.x, e.clientY - b.top - s.y) < 56)?.name ?? null;
    };
    const move = (e: MouseEvent) => { hover = at(e); el.style.cursor = hover && live.current.onSelect ? 'pointer' : ''; if (still.matches) draw(); };
    const leave = () => { hover = null; if (still.matches) draw(); };
    const click = (e: MouseEvent) => { const s = at(e); if (s) live.current.onSelect?.(s); };

    const size = new ResizeObserver(place);
    size.observe(el);
    const seen = new IntersectionObserver(([e]) => { visible = e!.isIntersecting; cancelAnimationFrame(raf); if (visible) { last = performance.now(); raf = requestAnimationFrame(frame); } });
    seen.observe(el);
    el.addEventListener('mousemove', move); el.addEventListener('mouseleave', leave); el.addEventListener('click', click);
    return () => {
      cancelAnimationFrame(raf); size.disconnect(); seen.disconnect();
      el.removeEventListener('mousemove', move); el.removeEventListener('mouseleave', leave); el.removeEventListener('click', click);
    };
  }, [stars]);

  return <canvas ref={canvas} className="constellation" style={{ height }} aria-hidden="true" />;
}
