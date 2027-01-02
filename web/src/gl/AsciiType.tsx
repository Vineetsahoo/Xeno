import { useEffect, useRef } from 'react';

const RAMP = '.:-=+*oeahtTRWE#@';

/**
 * Big type set in small characters. Each letter is a field of glyphs that drifts
 * like cloth and scatters under the pointer. The real text stays in the page for
 * screen readers and search.
 */
export function AsciiType({ text, size = 11, className = '', weight = 700, centre }: { text: string; size?: number; className?: string; weight?: number; centre?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let mask = new Uint8ClampedArray(), cols = 0, rows = 0, cw = 0, w = 0, h = 0, raf = 0, seen = false, last = 0, mx = -999, my = -999, heat = 0;
    const colors = ['#2b4706', '#47700a', '#6fa812', '#94e21a', '#c9ff6b'];

    const measure = () => {
      w = el.clientWidth; h = el.clientHeight;
      if (!w || !h) return;
      const k = Math.min(2, devicePixelRatio);
      el.width = w * k; el.height = h * k;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      const px = Math.max(6, Math.min(size, w / 70));
      cw = px * 0.62;
      cols = Math.ceil(w / cw); rows = Math.ceil(h / px);
      ctx.font = `600 ${px}px ui-monospace, Menlo, Consolas, monospace`; ctx.textBaseline = 'top';
      const m = document.createElement('canvas');
      m.width = cols * 3; m.height = rows * 3;
      const x = m.getContext('2d', { willReadFrequently: true })!;
      x.scale(m.width / w, m.height / h);
      const lines = text.split('\n');
      let f = h / lines.length / 0.84;
      const font = (s: number) => `${weight} ${s}px "Funnel Display Variable", Arial, sans-serif`;
      x.font = font(f); x.letterSpacing = `${-0.05 * f}px`;
      const widest = Math.max(...lines.map((l) => x.measureText(l).width));
      f *= Math.min(1, (w * 0.985) / widest);
      x.font = font(f); x.letterSpacing = `${-0.05 * f}px`; x.textBaseline = 'alphabetic'; x.textAlign = centre ? 'center' : 'left'; x.fillStyle = '#fff';
      lines.forEach((l, i) => x.fillText(l, centre ? w / 2 : -f * 0.035, (h - lines.length * f * 0.82) / 2 + f * 0.755 + i * f * 0.84));
      const d = x.getImageData(0, 0, m.width, m.height).data;
      mask = new Uint8ClampedArray(cols * rows);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { let s = 0; for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) s += d[((r * 3 + b) * m.width + c * 3 + a) * 4 + 3]!; mask[r * cols + c] = s / 9; }
      draw(performance.now());
    };
    const draw = (now: number) => {
      const t = now / 1000, px = h / rows;
      ctx.clearRect(0, 0, w, h);
      // One pass per colour, so the canvas changes fill style five times and not thousands.
      const layers: [string, number, number][][] = colors.map(() => []);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const m = mask[r * cols + c]! / 255;
        if (m < 0.2) continue;
        const x = c * cw, y = r * px;
        const wave = 0.5 + 0.5 * Math.sin(c * 0.085 + t * 0.9 + Math.sin(r * 0.21 - t * 0.55) * 1.7) * Math.cos(r * 0.13 - t * 0.4);
        const dx = x - mx, dy = y - my, near = Math.exp(-(dx * dx + dy * dy) / 9000) * heat;
        const v = Math.max(0, Math.min(0.999, m * (0.28 + wave * 0.62) + near * 0.5));
        const push = near * 26, len = Math.hypot(dx, dy) || 1;
        layers[Math.floor(v * colors.length)]!.push([RAMP[Math.floor(v * RAMP.length)]!, x + (dx / len) * push, y + (dy / len) * push]);
      }
      layers.forEach((l, i) => { ctx.fillStyle = colors[i]!; for (const [g, x, y] of l) ctx.fillText(g, x, y); });
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 33) return;
      last = now; heat *= 0.965; draw(now);
    };
    const move = (e: PointerEvent) => { const b = el.getBoundingClientRect(); mx = e.clientX - b.left; my = e.clientY - b.top; heat = 1; };
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    void document.fonts.load(`${weight} 80px "Funnel Display Variable"`).then(measure);
    const view = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; cancelAnimationFrame(raf); if (seen && !still) raf = requestAnimationFrame(loop); });
    view.observe(el);
    el.addEventListener('pointermove', move);
    return () => { cancelAnimationFrame(raf); resize.disconnect(); view.disconnect(); el.removeEventListener('pointermove', move); };
  }, [text, size, weight, centre]);
  return <><canvas ref={canvas} className={`ascii ${className}`} aria-hidden="true" /><span className="sr">{text}</span></>;
}
