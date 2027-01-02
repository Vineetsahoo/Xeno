import '../styles/landing.css';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AsciiType } from '../gl/AsciiType.tsx';
import { Figure } from '../gl/Figure.tsx';
import { Runway } from '../gl/Runway.tsx';
import { api } from '../lib/api.ts';
import { curtain } from '../lib/curtain.ts';
import { useSession } from '../lib/session.tsx';
import { Dissolve, Logo, useToast } from '../ui/index.tsx';
import ScrollVelocity from '../ui/react-bits/ScrollVelocity/ScrollVelocity.tsx';
import { Days, Drop, Parts, Screens } from './scenes.tsx';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const FACTS = [
  ['Your own copy', 'The demo makes a fresh label for you: 60 clients, a year of orders, conversations half finished. Break anything. It is gone in a day.'],
  ['Clients who answer', 'Write to someone and they start typing. Ask about sleeves and they tell you about sleeves. All of it is simulated, and it says so.'],
  ['Nothing sends by accident', 'A campaign goes out when you hold the button down, once, to people who said yes to hearing from you.'],
  ['Plain reasons', 'Every audience shows its rules and every sign shows its arithmetic. You can always see why someone is on a list.'],
] as const;

/** Signs in to a fresh demo workspace, or goes straight in if someone already is. */
function useLookAround() {
  const { me, refresh } = useSession();
  const navigate = useNavigate();
  const say = useToast();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (!me) await api('/auth/demo', 'POST');
      await curtain(async () => { if (!me) await refresh(); navigate('/app'); });
    } catch (err) {
      say((err as Error).message, 'bad');
      setBusy(false);
    }
  };
  return { go, busy, label: me ? 'Open your workspace' : busy ? 'Setting up your label' : 'Try the demo' };
}

function TextSection() {
  const root = useRef<HTMLElement>(null);
  const state = useRef({ fade: 0, turn: 0 });
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const lines = gsap.utils.toArray<HTMLElement>('.person__line');
      gsap.set(lines.slice(1), { autoAlpha: 0, y: 40 });
      const s = state.current;
      s.turn = -0.35;
      const t = gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.5 }, defaults: { ease: 'none' } });
      t.to(s, { turn: 0.95, duration: 10 }, 0)
        .to(s, { fade: 1, duration: 2.4, ease: 'power1.inOut' }, 1.4).to(s, { fade: 0, duration: 2, ease: 'power1.inOut' }, 7.4);
      lines.forEach((l, i) => {
        const at = [0, 3, 5.4, 8][i]!;
        if (i) t.to(l, { autoAlpha: 1, y: 0, duration: 0.5 }, at);
        if (i < 3) t.to(l, { autoAlpha: 0, y: -40, duration: 0.5 }, [1.9, 4.8, 7.4][i]!);
      });
      t.fromTo('.person__row', { xPercent: 0 }, { xPercent: -22, duration: 10 }, 0).fromTo('.person__rows', { opacity: 0 }, { opacity: 1, duration: 1.2 }, 2.6).to('.person__rows', { opacity: 0, duration: 1 }, 7.4);
    });
    mm.add('(prefers-reduced-motion: reduce)', () => { state.current.fade = 0.55; });
    return () => mm.revert();
  }, { scope: root });
  return (
    <section className="person" ref={root} aria-label="A client is not a row of text">
      <div className="person__pin">
        <div className="person__rows" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <p key={i} className="person__row" style={{ marginLeft: `${-i * 7}vw` }}>{'id 0193  name PRIYA SHAH  city MUM  orders 5  value 49295  last_seen 4  stage ACTIVE  tag wedding  source web  owner 2  '.repeat(4)}</p>)}</div>
        <Figure state={state} />
        <div className="person__lines">
          <h2 className="person__line">This is Priya.</h2>
          <p className="person__line">This is Priya in most CRMs.</p>
          <p className="person__line">She's still in there. <span className="fine">Move over her.</span><span className="coarse">Touch her.</span></p>
          <p className="person__line">Size M, runs warm. Her sister marries on 21 February. <b>That's what you keep.</b></p>
        </div>
      </div>
    </section>
  );
}

export default function Landing() {
  const page = useRef<HTMLDivElement>(null);
  const speed = useRef(0);
  const { go, busy, label } = useLookAround();
  const { me } = useSession();
  useEffect(() => { document.title = 'Wear Theory: the CRM for fashion labels'; }, []);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ lerp: 0.1, anchors: true });
    const tick = (t: number) => { lenis.raf(t * 1000); speed.current += (lenis.velocity - speed.current) * 0.2; };
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); gsap.ticker.lagSmoothing(500, 33); lenis.destroy(); };
  }, []);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.hero__title > span', { yPercent: 60, opacity: 0, filter: 'blur(14px)', duration: 1.1, stagger: 0.09, ease: 'power4.out' });
      gsap.from('.hero__stage', { opacity: 0, scale: 0.94, duration: 1.4, ease: 'power3.out', delay: 0.15 });
      gsap.to('.hero__copy', { yPercent: -38, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '70% top', scrub: true } });
      gsap.to('.hero__stage', { yPercent: 16, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.utils.toArray<HTMLElement>('.fact').forEach((el, i) => gsap.fromTo(el, { y: 90 + (i % 2) * 110 }, { y: (i % 2) * -40, ease: 'none', scrollTrigger: { trigger: '.facts3', start: 'top bottom', end: 'bottom top', scrub: 0.4 } }));
      gsap.from('.try__bars i', { scaleY: 0, stagger: { each: 0.05, from: 'edges' }, ease: 'power2.out', scrollTrigger: { trigger: '.try', start: 'top 75%', end: 'top 10%', scrub: 0.5 } });
      gsap.fromTo('.try__p', { scaleX: 0.55, x: (i: number) => (i ? -90 : 90) }, { scaleX: 1, x: 0, ease: 'power2.out', scrollTrigger: { trigger: '.try', start: 'top 70%', end: 'top 5%', scrub: 0.5 } });
    });
    return () => mm.revert();
  }, { scope: page });

  return (
    <div className="land" ref={page}>
      <a className="skip" href="#content">Skip to content</a>
      <header className="land__nav">
        <Link to="/" className="land__brand"><Logo size={30} />Wear Theory</Link>
        <nav aria-label="Site"><a href="#rooms">What's inside</a>{me ? <Link to="/app">Open app</Link> : <><Link to="/signin">Sign in</Link><Link to="/signup" className="btn btn--sm">Create a workspace</Link></>}</nav>
      </header>

      <main id="content">
        <section className="hero">
          <div className="hero__copy">
            <h1 className="hero__title"><span>Remember</span> <span>who <Dissolve>wears it</Dissolve></span></h1>
            <p>Wear Theory is a small CRM for fashion labels. Orders, fittings and conversations stay with the person they belong to.</p>
            <div className="row row--wrap hero__go"><button className="btn btn--lime btn--lg" onClick={() => void go()} disabled={busy}>{label}</button>{!me && <Link className="btn btn--lg" to="/signup">Create a workspace</Link>}</div>
          </div>
          <div className="hero__stage"><Runway velocity={() => speed.current} /></div>
        </section>

        <div className="strip" aria-hidden="true"><ScrollVelocity texts={['Who bought it / Who came back / ', 'Who went quiet / Who to write to / ']} velocity={46} numCopies={5} className="strip__text" /></div>

        <TextSection />
        <Parts />
        <Screens />
        <Drop />
        <Days />

        <section className="facts3" aria-label="Good to know">
          <h2>Made to be tried on</h2>
          <ul>{FACTS.map(([t, d]) => <li key={t} className="fact"><Plus size={34} strokeWidth={1.25} aria-hidden="true" /><h3>{t}</h3><p>{d}</p></li>)}</ul>
        </section>

        <section className="try">
          <div className="try__bars" aria-hidden="true">{Array.from({ length: 13 }, (_, i) => <i key={i} style={{ height: `${16 + Math.max(0, Math.abs(i - 6) - 2) * 19 + Math.abs(i - 6) * 1.5}%` }} />)}</div>
          <div className="try__in"><span className="try__p" aria-hidden="true">(</span>
            <div><h2>Four clients are waiting for an answer</h2><p>No sign-up. The label, its clients and a half-planned wedding are ready when you are.</p><button className="btn btn--lg try__btn" onClick={() => void go()} disabled={busy}>{label}</button></div>
            <span className="try__p" aria-hidden="true">)</span></div>
        </section>
      </main>

      <footer className="land__foot">
        <AsciiType text="Wear Theory" size={10} centre className="land__word" />
        <div><p>A portfolio project by Vineet Sahoo. Everyone in it is made up.</p><nav aria-label="Footer"><a href="https://github.com/Vineetsahoo/Xeno">Source on GitHub</a><Link to="/signin">Sign in</Link></nav></div>
      </footer>
    </div>
  );
}
