import { useEffect, useRef } from 'react';

interface Grain { x: number; y: number; depth: number; size: number; life: number; phase: number; sway: number }

/**
 * A word that crumbles from the bottom. The letters are real text with holes worn
 * through them, more the lower you go, and a canvas lets the missing pieces fall.
 * Without script it is plain solid text. With reduced motion the grains hang still.
 */
export function Dissolve({ children }: { children: string }) {
  const word = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = word.current!, out = canvas.current!, ctx = out.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let grains: Grain[] = [], w = 0, h = 0, fall = 0, pad = 0, raf = 0, seen = false, gone = false, last = 0;

    const build = () => {
      if (gone) return;
      const css = getComputedStyle(el), f = parseFloat(css.fontSize), dpr = Math.min(2, devicePixelRatio);
      const tw = el.offsetWidth, th = el.offsetHeight;
      if (!tw) return;
      pad = f * 0.2; fall = f * 0.62; w = tw + pad * 2; h = th + fall;
      out.style.cssText = `left:${-pad}px;width:${w}px;height:${h}px`;
      out.width = w * dpr; out.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = css.color;

      // Where the ink is, so grains only leave from inside a letter.
      const ink = document.createElement('canvas');
      ink.width = Math.ceil(tw); ink.height = Math.ceil(th);
      const ix = ink.getContext('2d', { willReadFrequently: true })!;
      ix.font = `${css.fontWeight} ${f}px ${css.fontFamily}`; ix.letterSpacing = css.letterSpacing;
      const m = ix.measureText(children), asc = m.fontBoundingBoxAscent, base = (th - asc - m.fontBoundingBoxDescent) / 2 + asc;
      ix.fillText(children, 0, base);
      const px = ix.getImageData(0, 0, ink.width, ink.height).data;

      // The top of the small letters stays whole. Wear starts below it and grows to the baseline.
      const top = base - f * 0.33, cell = Math.max(1.5, f / 62);
      const mask = document.createElement('canvas');
      const cols = Math.ceil(tw / cell), rows = Math.ceil(th / cell);
      mask.width = Math.ceil(cols * cell * dpr); mask.height = Math.ceil(rows * cell * dpr);
      const mx = mask.getContext('2d')!;
      mx.scale(dpr, dpr); mx.fillRect(0, 0, tw + cell, th + cell);
      grains = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = c * cell, y = r * cell, depth = (y - top) / (base - top);
        if (depth <= 0) continue;
        // Clumped noise, so it breaks in flakes and not in an even screen of dots.
        const clump = 0.5 + 0.5 * Math.sin(x / cell * 0.55 + Math.sin(y / cell * 0.4) * 2) * Math.cos(y / cell * 0.5 + x / cell * 0.13);
        if (Math.random() * 0.7 + clump * 0.3 > Math.min(0.78, depth ** 1.25 * 0.82)) continue;
        mx.clearRect(x, y, cell + 0.3, cell + 0.3);
        if (px[(Math.min(ink.height - 1, y | 0) * ink.width + Math.min(ink.width - 1, x | 0)) * 4 + 3]! > 120)
          grains.push({ x: x + pad, y, depth, size: cell * (0.7 + Math.random() * 0.6), life: 2.4 + Math.random() * 3.2, phase: Math.random(), sway: Math.random() * 6.28 });
      }
      if (grains.length > 1500) grains = grains.filter(() => Math.random() < 1500 / grains.length);
      const url = `url(${mask.toDataURL()})`;
      el.style.maskImage = url; el.style.maskSize = `${mask.width / dpr}px ${mask.height / dpr}px`; el.style.maskRepeat = 'no-repeat';
      draw(0);
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const g of grains) {
        const p = (g.phase + t / g.life) % 1, go = p * p * 0.75 + p * 0.25;
        // It lets go slowly, then falls, shrinks and fades.
        ctx.globalAlpha = Math.min(1, p * 9) * (1 - p) ** 1.3;
        const s = g.size * (1 - p * 0.45);
        ctx.fillRect(g.x + Math.sin(g.sway + p * 4) * pad * 0.5 * p, g.y + go * fall * (0.55 + g.depth * 0.45), s, s);
      }
    };
    const loop = (now: number) => { raf = requestAnimationFrame(loop); if (now - last > 30) { last = now; draw(now / 1000); } };
    const size = new ResizeObserver(build);
    void document.fonts.ready.then(() => { if (!gone) size.observe(el); });
    const view = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; cancelAnimationFrame(raf); if (seen && !still) raf = requestAnimationFrame(loop); });
    view.observe(out);
    return () => { gone = true; cancelAnimationFrame(raf); size.disconnect(); view.disconnect(); };
  }, [children]);
  return <span className="dissolve"><span ref={word}>{children}</span><canvas ref={canvas} aria-hidden="true" /></span>;
}
