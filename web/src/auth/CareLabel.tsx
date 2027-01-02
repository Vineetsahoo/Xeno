import { useEffect, useRef } from 'react';
import { LOGO_PATH } from '../ui/Logo.tsx';

interface Props { brand: string; name: string; email: string; /** 0 to 1: how much of the border is stitched. */ stitched: number; nudge: number }

/**
 * A woven label on a thread. The form writes on it as you type, and a longer
 * password sews more of the way round. It hangs from a simple damped pendulum.
 */
export function CareLabel({ brand, name, email, stitched, nudge }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const body = useRef({ a: 0, v: 0, tilt: 0, aim: 0, wake: () => {} });

  useEffect(() => {
    const el = root.current!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const s = body.current;
    let raf = 0, last = 0;
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
      last = now;
      s.v += (-28 * s.a - 1.5 * s.v) * dt;
      s.a += s.v * dt;
      s.tilt += (s.aim - s.tilt) * Math.min(1, dt * 6);
      el.style.transform = `rotate(${s.a}deg) rotateY(${s.tilt}deg)`;
      const resting = Math.abs(s.a) < 0.02 && Math.abs(s.v) < 0.05 && Math.abs(s.aim - s.tilt) < 0.05;
      raf = resting ? 0 : requestAnimationFrame(step);
    };
    s.wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
    s.a = -13;
    s.wake();
    let px = 0, pt = 0;
    const move = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      s.aim = Math.max(-16, Math.min(16, ((e.clientX - b.left - b.width / 2) / innerWidth) * 46));
      const over = e.clientX > b.left - 20 && e.clientX < b.right + 20 && e.clientY > b.top && e.clientY < b.bottom;
      if (over && pt) s.v += Math.max(-10, Math.min(10, ((e.clientX - px) / Math.max(8, e.timeStamp - pt)) * 7));
      px = e.clientX; pt = e.timeStamp;
      s.wake();
    };
    addEventListener('pointermove', move, { passive: true });
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', move); };
  }, []);
  useEffect(() => { if (nudge) { body.current.v += nudge % 2 ? 26 : -26; body.current.wake(); } }, [nudge]);

  const size = brand.length > 18 ? 27 : brand.length > 11 ? 36 : 48;
  return (
    <div className="label" aria-hidden="true">
      <div className="label__swing" ref={root}>
        <i className="label__thread" />
        <svg viewBox="0 0 340 480">
          <defs>
            <pattern id="weave" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 1h4M0 3h4" stroke="#0b0e05" strokeOpacity="0.09" /><path d="M1 0v4" stroke="#fff" strokeOpacity="0.16" /></pattern>
            <linearGradient id="fold" x2="0" y2="1"><stop stopColor="#fff" stopOpacity="0.35" /><stop offset="0.12" stopColor="#fff" stopOpacity="0" /><stop offset="0.8" stopColor="#0b0e05" stopOpacity="0" /><stop offset="1" stopColor="#0b0e05" stopOpacity="0.3" /></linearGradient>
          </defs>
          <path fillRule="evenodd" d="M0 0H340V480H0ZM170 22a11 11 0 1 0 0.1 0Z" fill="#a8ff00" />
          <path fillRule="evenodd" d="M0 0H340V480H0ZM170 22a11 11 0 1 0 0.1 0Z" fill="url(#weave)" />
          <path fillRule="evenodd" d="M0 0H340V480H0ZM170 22a11 11 0 1 0 0.1 0Z" fill="url(#fold)" />
          <rect x="14" y="14" width="312" height="452" fill="none" stroke="#0b0e05" strokeOpacity="0.18" strokeWidth="1.5" strokeDasharray="7 5" />
          <rect className="label__stitch" x="14" y="14" width="312" height="452" fill="none" stroke="#0b0e05" strokeWidth="2.5" strokeDasharray="7 5"
            style={{ clipPath: `polygon(50% 50%, 50% 0%, ${sweep(stitched)})` }} />
          <g transform="translate(118 62) scale(0.27) translate(-176 -176)" fill="#0b0e05"><path fillRule="evenodd" d={LOGO_PATH} /></g>
          <g fill="#0b0e05" textAnchor="middle" fontFamily="Funnel Display Variable, Arial, sans-serif">
            <text x="170" y="238" fontSize={size} fontWeight="600" letterSpacing="-0.045em" textLength={brand.length > 22 ? 290 : undefined} lengthAdjust="spacingAndGlyphs">{brand || 'Your brand'}</text>
            <text x="170" y="270" fontSize="17" fontFamily="Funnel Sans Variable, Arial, sans-serif">{name ? `Made by ${name.slice(0, 28)}` : 'Made by you'}</text>
            <path d="M40 300H300" stroke="#0b0e05" strokeOpacity="0.3" />
            <g fontFamily="Funnel Sans Variable, Arial, sans-serif" fontSize="14.5">
              <text x="170" y="376">Keep close to your regulars.</text>
              <text x="170" y="396">Do not leave to go quiet.</text>
              <text x="170" y="434" opacity="0.7">{email.slice(0, 36) || '100% first-party data'}</text>
            </g>
          </g>
          {/* Care symbols */}
          <g transform="translate(74 318)" fill="none" stroke="#0b0e05" strokeWidth="2" strokeLinejoin="round">
            <path d="M0 6L4 26H28L32 6M0 8c5-4 6 3 11 0s6 3 11 0 6 3 10 0" /><path d="M56 26L71 4L86 26Z" /><path d="M112 4H136V28H112ZM124 9.500a6.500 6.500 0 1 0 0.100 0Z" /><path d="M162 26H192L188 12H174M166 26C166 18 172 16 190 17" />
          </g>
        </svg>
      </div>
    </div>
  );
}

/** Points for a clip that sweeps clockwise round the label from the top centre. */
function sweep(p: number) {
  const corners: [number, string][] = [[0.125, '100% 0%'], [0.375, '100% 100%'], [0.625, '0% 100%'], [0.875, '0% 0%']];
  const t = Math.min(1, Math.max(0, p));
  const at = t < 0.125 ? `${50 + t * 400}% 0%` : t < 0.375 ? `100% ${(t - 0.125) * 400}%` : t < 0.625 ? `${100 - (t - 0.375) * 400}% 100%` : t < 0.875 ? `0% ${100 - (t - 0.625) * 400}%` : `${(t - 0.875) * 400}% 0%`;
  const passed = corners.filter(([c]) => t > c).map(([, v]) => v);
  // Always six points, so the browser can animate from one shape to the next.
  while (passed.length < 4) passed.push(at);
  return [...passed, at].join(', ');
}
