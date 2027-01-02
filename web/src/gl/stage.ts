import { useEffect, useRef, type RefObject } from 'react';
import { WebGLRenderer } from 'three';

export interface Scene { resize?(w: number, h: number): void; frame(time: number, dt: number): void; dispose(): void }

/**
 * Runs a WebGL scene on a canvas: only while it is on screen and the tab is visible,
 * at a capped pixel ratio, with everything released on the way out. With reduced
 * motion it draws when asked instead of every frame.
 */
export function useStage(canvas: RefObject<HTMLCanvasElement | null>, make: (r: WebGLRenderer, el: HTMLCanvasElement, redraw: () => void) => Scene, onFail?: () => void) {
  const build = useRef(make);
  build.current = make;
  useEffect(() => {
    const el = canvas.current!;
    let r: WebGLRenderer;
    try {
      r = new WebGLRenderer({ canvas: el, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      onFail?.();
      return;
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, seen = false, last = 0;
    const draw = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; scene.frame(now / 1000, dt); };
    const loop = (now: number) => { draw(now); raf = requestAnimationFrame(loop); };
    const sync = () => { cancelAnimationFrame(raf); if (seen && !document.hidden) { if (still) draw(performance.now()); else raf = requestAnimationFrame(loop); } };
    const redraw = () => { if (still && seen) requestAnimationFrame(draw); };
    const scene = build.current(r, el, redraw);
    const size = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      r.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 1.75 : 1.5));
      r.setSize(w, h, false);
      scene.resize?.(w, h);
      redraw();
    });
    size.observe(el);
    const view = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; sync(); }, { rootMargin: '80px' });
    view.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelAnimationFrame(raf); size.disconnect(); view.disconnect(); document.removeEventListener('visibilitychange', sync);
      scene.dispose(); r.dispose();
    };
  }, [canvas]); // eslint-disable-line react-hooks/exhaustive-deps
}
