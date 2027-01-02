import gsap from 'gsap';

/**
 * The passage between the public site and the app: lime columns rise in steps,
 * the route changes behind them, and they leave upwards.
 */
export async function curtain(change: () => unknown) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return void (await change());
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;inset:0;z-index:200;display:flex;pointer-events:none';
  const columns = Array.from({ length: 8 }, () => {
    const c = document.createElement('i');
    c.style.cssText = 'flex:1;margin-right:-1px;background:linear-gradient(#a8ff00,#5a9100);transform:scaleY(0);transform-origin:50% 100%';
    return el.appendChild(c);
  });
  document.body.append(el);
  try {
    await gsap.to(columns, { scaleY: 1, duration: 0.5, ease: 'power4.inOut', stagger: 0.04 });
    await change();
    await new Promise((r) => setTimeout(r, 60));
    gsap.set(columns, { transformOrigin: '50% 0%' });
    await gsap.to(columns, { scaleY: 0, duration: 0.55, ease: 'power4.inOut', stagger: 0.04 });
  } finally {
    el.remove();
  }
}
