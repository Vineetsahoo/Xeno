import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

// 24px grid texture, built with Tailwind arbitrary values so no extra
// global CSS is required. Swap for `.swiss-grid-pattern` if you already
// have it defined globally.
const GRID_TEXTURE =
  'bg-[linear-gradient(to_right,rgba(0,0,0,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.04)_1px,transparent_1px)] bg-[size:24px_24px]';

export default function Home() {
  return (
    <main className="min-h-screen flex-1 bg-white font-sans text-black">
      {/* ───────────────────────── HERO ───────────────────────── */}
      <header className="grid grid-cols-1 border-b-4 border-black lg:grid-cols-12">
        <div className="border-b-4 border-black px-6 py-12 md:px-12 md:py-20 lg:col-span-8 lg:border-b-0 lg:border-r-4 lg:px-16 lg:py-28">
          <p className="mb-8 text-xs font-bold uppercase tracking-[0.2em] text-[#FF3000] md:mb-12 md:text-sm">
            Wear Theory — Shopper CRM
          </p>
          <h1 className="text-6xl font-black uppercase leading-[0.95] tracking-tighter md:text-7xl lg:text-8xl xl:text-9xl">
            Reach the
            <br />
            right shoppers,
            <br />
            intelligently.
          </h1>
        </div>

        <div
          className={`flex flex-col justify-between gap-12 px-6 py-12 md:px-12 md:py-20 lg:col-span-4 lg:px-16 lg:py-28 ${GRID_TEXTURE}`}
        >
          <p className="max-w-md text-base font-medium leading-relaxed md:text-lg">
            A focused CRM for a fashion D2C brand — built around two moments where AI actually
            helps a marketer: deciding who to talk to, and deciding what to say.
          </p>
          <Link
            to="/"
            className="group flex h-16 w-full items-center justify-between gap-6 border-4 border-black bg-black px-8 text-sm font-bold uppercase tracking-widest text-white transition-colors duration-150 ease-linear hover:border-[#FF3000] hover:bg-[#FF3000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3000] focus-visible:ring-offset-2 md:w-auto"
          >
            Open customers
            <ArrowRight
              className="h-5 w-5 shrink-0 transition-transform duration-150 ease-linear group-hover:translate-x-1 motion-reduce:transition-none"
              strokeWidth={2.5}
            />
          </Link>
        </div>
      </header>

      {/* ───────────────────── PROCESS DIAGRAM ───────────────────── */}
      <section
        className={`border-b-4 border-black px-6 py-16 md:px-12 md:py-24 lg:px-16 lg:py-32 ${GRID_TEXTURE}`}
      >
        <p className="mb-12 max-w-sm text-sm font-medium leading-relaxed text-black/50 md:mb-20 md:text-base">
          One audience, filtered to a segment, reached with a message — every campaign in three
          moves.
        </p>

        <div className="flex flex-col gap-10 md:flex-row md:items-center md:gap-0">
          {/* Stage 01 — the customer pool */}
          <div className="flex flex-col items-start gap-4 md:w-44 md:items-center md:text-center">
            <div
              className="h-24 w-24 rounded-full border-4 border-black md:h-32 md:w-32"
              aria-hidden="true"
            />
            <p className="text-xs font-bold uppercase tracking-widest">
              <span className="text-[#FF3000]">Fig. 01</span> — Customers
            </p>
          </div>

          <div className="ml-12 h-10 w-px bg-black md:ml-0 md:h-px md:w-full md:flex-1" aria-hidden="true" />

          {/* Stage 02 — the segment */}
          <div className="flex flex-col items-start gap-4 md:w-44 md:items-center md:text-center">
            <div className="h-16 w-16 bg-black md:h-20 md:w-20" aria-hidden="true" />
            <p className="text-xs font-bold uppercase tracking-widest">
              <span className="text-[#FF3000]">Fig. 02</span> — Segments
            </p>
          </div>

          <div className="ml-12 h-10 w-px bg-black md:ml-0 md:h-px md:w-full md:flex-1" aria-hidden="true" />

          {/* Stage 03 — the campaign */}
          <div className="flex flex-col items-start gap-4 md:w-44 md:items-center md:text-center">
            <div className="h-2.5 w-28 bg-black md:w-36" aria-hidden="true" />
            <p className="text-xs font-bold uppercase tracking-widest">
              <span className="text-[#FF3000]">Fig. 03</span> — Campaigns
            </p>
          </div>
        </div>
      </section>

      {/* ───────────────────────── WORKFLOW ───────────────────────── */}
      <section>
        <div className="border-b-4 border-black px-6 py-6 md:px-12 md:py-8 lg:px-16">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FF3000] md:text-sm">
            The Workflow
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3">
          {/* Card 01 */}
          <Link
            to="/"
            className="group flex min-h-[22rem] flex-col justify-between border-b-4 border-black p-8 transition-colors duration-150 ease-linear hover:bg-[#FF3000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3000] focus-visible:ring-offset-2 md:min-h-[26rem] md:border-b-0 md:border-r-4 md:p-12 lg:p-16"
          >
            <div className="flex items-start justify-between">
              <span className="text-5xl font-black tracking-tighter transition-colors duration-150 ease-linear group-hover:text-white md:text-6xl">
                01
              </span>
              <ArrowUpRight
                className="h-8 w-8 -rotate-45 transition-all duration-150 ease-linear group-hover:rotate-0 group-hover:text-white motion-reduce:transition-none"
                strokeWidth={2.5}
              />
            </div>
            <div>
              <h2 className="mb-3 text-2xl font-black uppercase tracking-tight transition-colors duration-150 ease-linear group-hover:text-white md:text-3xl">
                Customers
              </h2>
              <p className="text-sm leading-relaxed transition-colors duration-150 ease-linear group-hover:text-white md:text-base">
                Every shopper, with lifetime spend and order activity computed live from order
                data.
              </p>
            </div>
          </Link>

          {/* Card 02 */}
          <Link
            to="/segments"
            className="group flex min-h-[22rem] flex-col justify-between border-b-4 border-black p-8 transition-colors duration-150 ease-linear hover:bg-[#FF3000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3000] focus-visible:ring-offset-2 md:min-h-[26rem] md:border-b-0 md:border-r-4 md:p-12 lg:p-16"
          >
            <div className="flex items-start justify-between">
              <span className="text-5xl font-black tracking-tighter transition-colors duration-150 ease-linear group-hover:text-white md:text-6xl">
                02
              </span>
              <ArrowUpRight
                className="h-8 w-8 -rotate-45 transition-all duration-150 ease-linear group-hover:rotate-0 group-hover:text-white motion-reduce:transition-none"
                strokeWidth={2.5}
              />
            </div>
            <div>
              <h2 className="mb-3 text-2xl font-black uppercase tracking-tight transition-colors duration-150 ease-linear group-hover:text-white md:text-3xl">
                Segments
              </h2>
              <p className="text-sm leading-relaxed transition-colors duration-150 ease-linear group-hover:text-white md:text-base">
                Describe an audience in plain English, or build a filter by hand — AI translates
                intent into a query.
              </p>
            </div>
          </Link>

          {/* Card 03 */}
          <Link
            to="/campaigns"
            className="group flex min-h-[22rem] flex-col justify-between border-black p-8 transition-colors duration-150 ease-linear hover:bg-[#FF3000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3000] focus-visible:ring-offset-2 md:min-h-[26rem] md:p-12 lg:p-16"
          >
            <div className="flex items-start justify-between">
              <span className="text-5xl font-black tracking-tighter transition-colors duration-150 ease-linear group-hover:text-white md:text-6xl">
                03
              </span>
              <ArrowUpRight
                className="h-8 w-8 -rotate-45 transition-all duration-150 ease-linear group-hover:rotate-0 group-hover:text-white motion-reduce:transition-none"
                strokeWidth={2.5}
              />
            </div>
            <div>
              <h2 className="mb-3 text-2xl font-black uppercase tracking-tight transition-colors duration-150 ease-linear group-hover:text-white md:text-3xl">
                Campaigns
              </h2>
              <p className="text-sm leading-relaxed transition-colors duration-150 ease-linear group-hover:text-white md:text-base">
                Draft a message with AI, send to a segment, and watch delivery and engagement
                update live.
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* ───────────────────────── STATUS BAR ───────────────────────── */}
      <footer className="flex items-center justify-between border-t-4 border-black px-6 py-4 text-xs font-bold uppercase tracking-widest md:px-12 lg:px-16">
        <span>Wear Theory CRM — System 01</span>
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 bg-[#FF3000]" aria-hidden="true" />
          Live data
        </span>
      </footer>
    </main>
  );
}