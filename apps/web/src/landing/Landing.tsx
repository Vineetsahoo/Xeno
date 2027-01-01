import '../styles/landing.css';
import { useGSAP } from '@gsap/react';
import { CHANNEL_LABEL, planDrop, readSign } from '@wear-theory/shared';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../lib/api.ts';
import { curtain } from '../lib/curtain.ts';
import { useSession } from '../lib/session.tsx';
import { Constellation } from '../ui/Constellation.tsx';
import { Logo, Melt, useAction } from '../ui/index.tsx';
import ScrollVelocity from '../ui/react-bits/ScrollVelocity/ScrollVelocity.tsx';
import { GarmentRail } from './GarmentRail.tsx';
import { HoldDemo } from './HoldDemo.tsx';
import { Reader } from './Reader.tsx';
import rows from './sample-shoppers.json';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const STEPS = [
  ['Import', 'Bring shoppers in from a CSV, or add them by hand.'],
  ['Read', 'Spend, orders and days since the last one, worked out for everyone.'],
  ['Segment', 'Describe an audience in a sentence. Check who it finds.'],
  ['Write', 'Draft a message in your voice and see it on a phone.'],
  ['Send', 'Now, or at a time you choose. Opt-outs are skipped.'],
  ['Learn', 'Watch opens and clicks arrive, then start again.'],
] as const;
const SILENCE = [
  { from: 0, text: 'Priya buys an indigo chore jacket.' },
  { from: 14, text: 'She wears it every week. You have no idea.' },
  { from: 45, text: 'Most regulars would have ordered again by now.' },
  { from: 70, text: 'Your last message went unopened.' },
  { from: 90, text: 'Wear Theory puts her name on your desk.' },
];
const DROP = planDrop('Winter Noir', 'Luxe').waves;
const STARS = (rows as [string, string, number, number, number | null][]).map(([name, city, spend, orders, days], i) => ({
  id: String(i), name,
  sign: readSign({ city, total_spend: spend, total_orders: orders, avg_order_value: orders ? spend / orders : 0, days_since_last_order: days }).archetype_name,
}));

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const lenis = useRef<Lenis>(null);
  const velocity = useCallback(() => lenis.current?.velocity ?? 0, []);
  const { me, refresh } = useSession();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [day, setDay] = useState(0);

  const openDemo = () => run('demo', async () => {
    await api('/auth/demo', 'POST');
    await curtain(async () => { await refresh(); navigate('/app'); });
  });

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const l = (lenis.current = new Lenis({ lerp: 0.12, anchors: true }));
    l.on('scroll', ScrollTrigger.update);
    const raf = (t: number) => l.raf(t * 1000);
    gsap.ticker.add(raf);
    return () => { gsap.ticker.remove(raf); l.destroy(); lenis.current = null; };
  }, []);

  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const stage = q('.quiet__stage')[0]!;
    // The day counter is information, so it follows the scroll for everyone.
    ScrollTrigger.create({
      trigger: '.quiet', start: 'top top', end: 'bottom bottom',
      onUpdate: (s) => {
        const d = Math.round(gsap.utils.clamp(0, 1, s.progress / 0.9) * 90);
        setDay(d);
        stage.style.setProperty('--light', String(1 - d / 90));
      },
    });

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ defaults: { ease: 'power4.out' } })
        .from('.hero h1 > span', { yPercent: 40, opacity: 0, filter: 'blur(14px)', duration: 1.1, stagger: 0.12, clearProps: 'filter,transform' })
        .from('.hero .melt', { '--at': '0%', '--blur': '0.3em', duration: 1.5, ease: 'power3.inOut' }, 0.15)
        .from('.rail', { opacity: 0, scale: 0.94, duration: 1.2 }, 0.25);
      gsap.to('.hero .melt', { '--at': '8%', '--blur': '0.22em', ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 30%', scrub: true } });
      gsap.utils.toArray<HTMLElement>('.melt--scroll .melt').forEach((m) =>
        gsap.from(m, { '--at': '0%', '--blur': '0.3em', ease: 'none', scrollTrigger: { trigger: m, start: 'top 95%', end: 'top 45%', scrub: true } }));
      gsap.fromTo('.close__paren', { x: (i) => (i ? -1 : 1) * innerWidth * 0.24 }, { x: 0, ease: 'power2.out', scrollTrigger: { trigger: '.close', start: 'top 80%', end: 'top 15%', scrub: true } });
      gsap.from('.close__bars i', { scaleY: 0.08, ease: 'none', stagger: { each: 0.04, from: 'center' }, scrollTrigger: { trigger: '.close', start: 'top 90%', end: 'top 10%', scrub: true } });
    });
    mm.add('(prefers-reduced-motion: no-preference) and (min-width: 861px)', () => {
      gsap.timeline({ scrollTrigger: { trigger: '.steps', start: 'top top', end: 'bottom bottom', scrub: 0.4 } })
        .from('.steps__bar', { scaleY: 0, duration: 1, stagger: 0.55, ease: 'power2.out' })
        .from('.steps__text', { y: 60, opacity: 0, duration: 0.7, stagger: 0.55, ease: 'power2.out' }, 0.3);

      const track = q('.rooms__track')[0]!;
      const travel = () => Math.max(0, track.scrollWidth - innerWidth);
      const skew = gsap.quickTo('.room', 'skewX', { duration: 0.35, ease: 'power3' });
      gsap.to(track, {
        x: () => -travel(), ease: 'none',
        scrollTrigger: {
          trigger: '.rooms', start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true,
          onUpdate: (s) => { skew(gsap.utils.clamp(-7, 7, s.getVelocity() / -420)); gsap.delayedCall(0.12, () => skew(0)); },
        },
      });
    });
    void document.fonts.ready.then(() => ScrollTrigger.refresh());
  }, { scope: root });

  const line = SILENCE.findLast((s) => day >= s.from)!;
  const start = me
    ? <Link className="btn btn--lime btn--lg" to="/app">Open {me.workspace}</Link>
    : <Link className="btn btn--lime btn--lg" to="/signup">Create your workspace</Link>;

  return (
    <div className="landing" data-theme="dark" ref={root}>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <Link to="/" className="top__brand"><Logo size={30} />Wear Theory</Link>
        <nav aria-label="Main">
          <a href="#how">How it works</a>
          {!me && <Link to="/signin">Sign in</Link>}
          <Link className="btn btn--sm" to={me ? '/app' : '/signup'}>{me ? 'Open the app' : 'Create workspace'}</Link>
        </nav>
      </header>

      <main id="main">
        <section className="hero">
          <h1><span>Every shopper</span> <span>leaves <Melt>a pattern</Melt></span></h1>
          <GarmentRail velocity={velocity} />
          <div className="hero__foot">
            <p>Wear Theory is a CRM for fashion brands. It reads orders, replies and silence, then helps you write to the right people.</p>
            <div className="row row--wrap">
              {start}
              {!me && <button className="btn btn--lg" onClick={openDemo} disabled={busy === 'demo'}>{busy === 'demo' ? 'Opening the demo' : 'Look around first'}</button>}
            </div>
          </div>
        </section>

        <section className="strip" aria-label="Sends over WhatsApp, SMS, email and RCS">
          <div aria-hidden="true">
            <ScrollVelocity
              velocity={70} numCopies={4} skewWithVelocity={14} outlineAlternate gap={40} draggable
              texts={['WhatsApp, SMS, Email, RCS,', "Hi Priya, we kept your size. "]}
            />
          </div>
        </section>

        <section className="ask">
          <h2 className="melt--scroll">Say who you want. <Melt>Watch them step forward</Melt></h2>
          <Reader />
        </section>

        <section className="quiet" aria-label="What ninety days of silence looks like">
          <div className="quiet__stage">
            <div className="quiet__glow" aria-hidden="true" />
            <p className="quiet__day num" aria-hidden="true">{day}</p>
            <div className="quiet__text">
              <p>{day === 0 ? 'Day zero' : day === 1 ? '1 day since her last order' : `${day} days since her last order`}</p>
              <h2 key={line.from}>{line.text}</h2>
            </div>
          </div>
        </section>

        <section className="steps" id="how">
          <div className="steps__stage">
            <h2 className="melt--scroll">How it <Melt>works</Melt></h2>
            <ol>
              {STEPS.map(([name, text], i) => (
                <li key={name} style={{ '--i': i } as React.CSSProperties}>
                  <div className="steps__text"><h3>{name}</h3><p>{text}</p></div>
                  <div className="steps__bar" aria-hidden="true"><span>{i + 1}</span></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="rooms" aria-label="Inside the app">
          <div className="rooms__view" tabIndex={0} role="group" aria-label="Four parts of the app">
            <div className="rooms__track">
              <article className="room room--wide">
                <div><h2>Plan a drop in three waves</h2><p>Name the collection and pick a mood. You get an audience, a channel and a message for each wave, ready to edit.</p></div>
                <ol className="waves">{DROP.map((w) => <li key={w.label}><h3>{w.label}</h3><p>{w.segment}</p><p className="waves__msg">{w.message.replace('{{name}}', 'Priya')}</p><span>{CHANNEL_LABEL[w.channel]}</span></li>)}</ol>
              </article>
              <article className="room room--sky">
                <div><h2>Shopper astrology, minus the nonsense</h2><p>Nine signs, read from how people really buy. These are the 60 shoppers in the sample brand.</p></div>
                <Constellation stars={STARS} height={400} />
              </article>
              <article className="room room--lime">
                <div><h2>A send you can't do by accident</h2><p>Hold the button. Let go early and nothing happens.</p></div>
                <HoldDemo />
              </article>
              <article className="room room--board">
                <div><h2>A board for the work that isn't a blast</h2><p>Styling sessions, fittings and made-to-measure, from first enquiry to collected.</p></div>
                <div className="mini">
                  <div><h3>Enquiry</h3><p>Capsule wardrobe<b>₹62,000</b></p><p>Studio uniform trial<b>₹35,000</b></p></div>
                  <div><h3>Styling</h3><p className="marks">Wedding guest looks for three<b>₹48,000</b></p></div>
                  <div><h3>Fitting</h3><p>Groom party waistcoats<b>₹87,000</b></p><p>Made-to-measure blazer<b>₹21,500</b></p></div>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="close">
          <div className="close__bars" aria-hidden="true">{[92, 74, 56, 40, 25, 12, 4, 12, 25, 40, 56, 74, 92].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div>
          <div className="close__inner">
            <span className="close__paren" aria-hidden="true">(</span>
            <div>
              <h2>Who's about to go quiet on you?</h2>
              <p>Load the sample brand and find out in about a minute. No card, no sales call.</p>
              <div className="row row--wrap">{start}</div>
            </div>
            <span className="close__paren" aria-hidden="true">)</span>
          </div>
        </section>
      </main>
      <footer className="foot"><span className="top__brand"><Logo size={24} />Wear Theory</span><p>An open-source CRM by Vineet Sahoo</p><a href="https://github.com/Vineetsahoo/Xeno">Source on GitHub</a></footer>
    </div>
  );
}
