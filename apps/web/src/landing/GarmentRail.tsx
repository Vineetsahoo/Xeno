import gsap from 'gsap';
import { useEffect, useRef } from 'react';
import { Finished, GARMENTS, PatternPiece } from './garments.tsx';

const ITEMS = [...GARMENTS, ...GARMENTS.slice(0, 4)];

/**
 * Paper patterns travel along a curved rail and leave the scan line as finished
 * garments with someone wearing them. Scrolling speeds the rail up; dragging moves it.
 */
export function GarmentRail({ velocity }: { velocity: () => number }) {
  const root = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Held here because React clears refs before this effect is cleaned up.
    const el = root.current!;
    const scan = line.current!;
    const cards = [...el.querySelectorAll<HTMLElement>('.rail__card')];
    const fabrics = cards.map((c) => c.querySelector<HTMLElement>('.rail__finished')!);
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0, card = 0, gap = 0, offset = 0, push = 0, visible = true, dragging = false;

    const layout = () => {
      const span = cards.length * gap;
      const mid = width / 2;
      cards.forEach((c, i) => {
        const x = ((((i * gap + offset) % span) + span) % span) - gap * 1.5;
        const u = (x + card / 2 - mid) / mid;
        c.style.transform = `translate3d(${x}px,0,${u * u * 190 - 60}px) rotateY(${-u * 40}deg)`;
        c.style.visibility = Math.abs(u) < 2 ? 'visible' : 'hidden';
        const cut = Math.min(1, Math.max(0, (mid - x) / card));
        fabrics[i]!.style.clipPath = `inset(0 0 0 ${cut * 100}%)`;
      });
    };
    const measure = () => {
      width = el.clientWidth;
      card = cards[0]!.offsetWidth;
      gap = card * 1.1;
      // The first frame always catches a garment halfway through the scan.
      if (!offset) offset = width / 2 - card / 2 - gap * 2 + gap * 1.5;
      layout();
    };
    const tick = (_t: number, ms: number) => {
      if (!visible || still.matches || dragging) return;
      const dt = Math.min(ms, 50) / 1000;
      push *= Math.exp(-dt * 3);
      const v = velocity();
      offset += (34 + Math.abs(v) * 26 + push) * dt;
      scan.style.setProperty('--hot', String(Math.min(1, Math.abs(v) / 30)));
      layout();
    };

    let last = { x: 0, t: 0 };
    const down = (e: PointerEvent) => { dragging = true; push = 0; last = { x: e.clientX, t: e.timeStamp }; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - last.x;
      push = (dx / Math.max(1, e.timeStamp - last.t)) * 1000;
      offset += dx;
      last = { x: e.clientX, t: e.timeStamp };
      layout();
    };
    const up = () => { dragging = false; push = Math.max(-2500, Math.min(2500, push)); };

    const size = new ResizeObserver(measure);
    size.observe(el);
    const seen = new IntersectionObserver(([e]) => (visible = e!.isIntersecting));
    seen.observe(el);
    gsap.ticker.add(tick);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      size.disconnect();
      seen.disconnect();
      gsap.ticker.remove(tick);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, [velocity]);

  return (
    <div className="rail" ref={root} role="img" aria-label="Sewing patterns passing through a scan line and coming out as finished garments, each with the shopper who wears it">
      <div className="rail__stage" aria-hidden="true">
        {ITEMS.map((g, i) => (
          <div className="rail__card" key={i}>
            <div className="rail__pattern"><PatternPiece g={g} /><p>{g.name}</p></div>
            <div className="rail__finished"><Finished g={g} id={`g${i}`} /><p>{g.wearer}</p></div>
          </div>
        ))}
      </div>
      <div className="rail__line" ref={line} aria-hidden="true" />
    </div>
  );
}
