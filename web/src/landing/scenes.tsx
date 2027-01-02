import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useRef, useState } from 'react';
import { Look } from '../ui/Look.tsx';

gsap.registerPlugin(useGSAP, ScrollTrigger);
const MOVE = '(prefers-reduced-motion: no-preference)';

/* One real screenshot, cut into the parts it is made of. They lie flat once you arrive. */
const PARTS = [
  { name: 'Who wrote', at: 'inset(0 70.7% 0 6.3%)', z: 50 },
  { name: 'What you said', at: 'inset(0 18.7% 0 29.3%)', z: 130 },
  { name: 'Who they are', at: 'inset(0 0 0 81.3%)', z: 210 },
];
export function Parts() {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOVE, () => {
      const t = gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top 55%', end: 'bottom bottom', scrub: 0.6 }, defaults: { ease: 'power2.inOut' } });
      t.fromTo('.parts__stack', { rotateX: 50, rotateZ: -24, scale: 0.72, y: 110 }, { y: 0, rotateX: 0, rotateZ: 0, scale: 1, duration: 1 }, 0.25);
      gsap.utils.toArray<HTMLElement>('.parts__layer').forEach((l, i) => t.fromTo(l, { z: PARTS[i]!.z }, { z: 0, duration: 1 }, 0.25 + i * 0.06));
      t.to('.parts__tag', { opacity: 0, duration: 0.25 }, 0.55).to({}, { duration: 0.25 });
      const tilt = (e: PointerEvent) => gsap.to('.parts__scene', { rotateY: (e.clientX / innerWidth - 0.5) * 10, rotateX: (0.5 - e.clientY / innerHeight) * 6, duration: 0.8, ease: 'power3.out', overwrite: 'auto' });
      const el = root.current!;
      el.addEventListener('pointermove', tilt);
      return () => el.removeEventListener('pointermove', tilt);
    });
    return () => mm.revert();
  }, { scope: root });
  return (
    <section className="parts" ref={root} id="rooms">
      <div className="parts__pin">
        <h2>The message, the person and the history, in one place</h2>
        <div className="parts__view"><div className="parts__scene"><div className="parts__stack">
          <img src="/screens/inbox.webp" width={1440} height={900} alt="The inbox: a list of conversations, a chat with Priya Shah about a fitting, and her picture, spend and last order beside it." />
          {PARTS.map((p) => <div key={p.name} className="parts__layer" aria-hidden="true"><img src="/screens/inbox.webp" alt="" style={{ clipPath: p.at }} /><span className="parts__tag" style={{ left: p.at.split(' ')[3]!.replace(')', '') }}>{p.name}</span></div>)}
        </div></div></div>
      </div>
    </section>
  );
}

const SCREENS = [
  ['today', 'Today', 'Who is waiting, what you promised, and who is starting to fade.'],
  ['clients', 'Clients', 'Everyone, in the last thing they bought. Quiet ones turn to text.'],
  ['client', 'One client', 'Their wardrobe, their words and every note your team left.'],
  ['pipeline', 'Pipeline', 'Fittings and made-to-measure, from first ask to collected.'],
  ['campaign', 'Campaigns', 'Hold to send, then watch people come back into colour.'],
  ['insights', 'Insights', 'Who went silent, a likely reason, and a first line to try.'],
] as const;
export function Screens() {
  const root = useRef<HTMLElement>(null);
  const [on, setOn] = useState(0);
  useGSAP(() => {
    const cards = gsap.utils.toArray<HTMLElement>('.screens__card');
    const place = (at: number, v = 0) => cards.forEach((c, i) => {
      const d = i - at, side = Math.max(-1, Math.min(1, d)), far = Math.abs(d);
      gsap.set(c, { xPercent: -50 + side * 46 + d * 15, z: -Math.min(1, far) * 330 - Math.max(0, far - 1) * 120, rotateY: -side * 52, rotateZ: v * side * 2, opacity: far > 3 ? 0 : 1 - far * 0.16, zIndex: 20 - Math.round(far * 2) });
    });
    place(0);
    const mm = gsap.matchMedia();
    mm.add(MOVE, () => {
      ScrollTrigger.create({
        trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.5,
        onUpdate: (s) => {
          // Rest on each screen for a moment, then turn to the next.
          const raw = s.progress * (cards.length - 1), step = Math.min(cards.length - 2, Math.floor(raw)), f = raw - step;
          const eased = f < 0.25 ? 0 : f > 0.75 ? 1 : gsap.parseEase('power2.inOut')((f - 0.25) * 2);
          place(step + eased, Math.max(-1, Math.min(1, s.getVelocity() / 3000)));
          setOn(Math.round(step + eased));
        },
      });
    });
    return () => mm.revert();
  }, { scope: root });
  return (
    <section className="screens" ref={root} aria-label="The six rooms">
      <div className="screens__pin">
        <div className="screens__stage">{SCREENS.map(([id, t]) => <picture key={id} className="screens__card"><source media="(max-width: 860px)" srcSet={`/screens/${id}-phone.webp`} /><img src={`/screens/${id}.webp`} alt={`The ${t} screen`} loading="lazy" /></picture>)}</div>
        <div className="screens__text">{SCREENS.map(([id, t, d], i) => <div key={id} data-on={i === on || undefined}><h3>{t}</h3><p>{d}</p></div>)}</div>
      </div>
    </section>
  );
}

const STEPS = [
  ['Notice', 'The down jacket is back. Ten regulars would want to know first.'],
  ['Ask', '“Spent over ₹25,000, quiet for 60 days.” The list builds itself.'],
  ['Write', 'Start from a draft in your voice, then make it yours.'],
  ['Hold', 'Keep the button down for a second. That is the only way it sends.'],
  ['Answer', 'Replies land in the inbox, next to the person who wrote them.'],
] as const;
const PATH = 'M-40 90 C 380 90 560 40 760 150 C 980 270 900 430 600 440 C 330 450 180 520 210 660 C 240 800 520 800 760 790 C 1060 780 1180 860 1260 1000';
export function Drop() {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(`${MOVE} and (min-width: 861px)`, () => {
      const line = root.current!.querySelector<SVGPathElement>('.drop2__line')!, len = line.getTotalLength();
      gsap.set(line, { strokeDasharray: len, strokeDashoffset: len });
      const pins = gsap.utils.toArray<HTMLElement>('.drop2__step');
      const t = gsap.timeline({ scrollTrigger: { trigger: '.drop2__map', start: 'top 70%', end: 'bottom 75%', scrub: 0.5 } });
      t.to(line, { strokeDashoffset: 0, duration: 10, ease: 'none' }, 0);
      pins.forEach((p, i) => t.fromTo(p, { opacity: 0.18, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.8, ease: 'power2.out' }, [0.9, 3.0, 5.0, 6.9, 8.8][i]!));
    });
    return () => mm.revert();
  }, { scope: root });
  return (
    <section className="drop2" ref={root}>
      <h2>From an idea to an answer</h2>
      <div className="drop2__map">
        <svg viewBox="0 0 1200 1000" preserveAspectRatio="none" aria-hidden="true"><path d={PATH} className="drop2__bed" /><path d={PATH} className="drop2__line" /></svg>
        <ol>{STEPS.map(([t, d]) => <li key={t} className="drop2__step"><h3>{t}</h3><p>{d}</p></li>)}</ol>
      </div>
    </section>
  );
}

/** Ninety days of saying nothing, played back by scrolling. */
export function Days() {
  const root = useRef<HTMLElement>(null);
  const [day, setDay] = useState(90);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MOVE, () => {
      setDay(0);
      ScrollTrigger.create({ trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: (s) => setDay(Math.round(Math.min(1, s.progress * 1.12) * 90)) });
      gsap.fromTo('.days__bars', { yPercent: 12 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'top top', scrub: true } });
    });
    return () => mm.revert();
  }, { scope: root });
  const q = Math.max(0, (day - 12) / 78);
  return (
    <section className="days" ref={root} aria-label="What ninety quiet days look like">
      <div className="days__pin">
        <div className="days__bars" aria-hidden="true">{[1, 0.84, 0.67, 0.5, 0.33, 0.16].map((h, i) => <i key={i} style={{ height: `${h * 100}%`, opacity: day >= (i + 1) * 15 ? 0.16 : 1 }} />)}</div>
        <div className="days__look"><Look live sku="cobalt" quiet={q} /></div>
        <p className="days__n" aria-hidden="true"><span>{String(day).padStart(2, '0')}</span></p>
        <div className="days__text"><h2>{day < 45 ? 'Dev bought a jacket.' : day < 90 ? 'Nobody has written since.' : 'Ninety days. Dev is text now.'}</h2><p>{day < 45 ? 'He loved it. He told you so.' : day < 90 ? 'Wear Theory has started to let you know.' : 'One message is usually enough to bring someone back.'}</p></div>
      </div>
    </section>
  );
}
