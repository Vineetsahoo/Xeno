<div align="center">
  <img src="apps/web/public/icon.svg" width="84" alt="Wear Theory logo" />
  <h1>Wear Theory</h1>
  <p>A CRM for fashion brands. It reads orders, replies and silence, then helps you write to the right shoppers.</p>
</div>

![The landing page: sewing patterns pass through a scan line and come out as finished garments](docs/images/landing.jpg)

## Run it

You need Node 20.19 or newer. There is no database to install and no key to sign up for.

```bash
git clone https://github.com/Vineetsahoo/Xeno.git
cd Xeno
npm install
npm run dev
```

Open http://localhost:5173 and choose **Look around first** for a private copy of the sample brand, or create a workspace.

Locally, the API keeps its data in an embedded Postgres under `.data/`. Delete that folder to start again.

## What it does

| | |
|---|---|
| **Today** | A year of revenue, who is drifting off, follow-ups due, and opens and clicks as they happen |
| **Shoppers** | Search, filter, CSV import and export. Each profile has orders, messages, notes, tags and an opt-out switch |
| **Segments** | Type "Loyalists inactive 45 days" and get editable conditions with a live headcount |
| **Campaigns** | Draft, preview on a phone, send now or schedule, then follow the results live |
| **Drop planner** | A three-wave launch plan for a collection, saved as drafts |
| **Board** | One-to-one work such as styling and fittings, from enquiry to won |
| **Follow-ups** | Dated reminders, linked to a shopper if you want |
| **Shopper astrology** | Nine archetypes read from how people buy |
| **Silence report** | Shoppers who have never opened a message, why that might be, and what to try |

<table>
  <tr>
    <td><img src="docs/images/signup.jpg" alt="Sign up, with a woven label that fills in as you type" /></td>
    <td><img src="docs/images/today.jpg" alt="The Today page with monthly revenue and live activity" /></td>
  </tr>
  <tr>
    <td><img src="docs/images/campaign.jpg" alt="Campaign results with a phone preview" /></td>
    <td><img src="docs/images/astrology.jpg" alt="The constellation of shopper archetypes" /></td>
  </tr>
</table>

WhatsApp, SMS, email and RCS are **simulated**. `apps/channel` reports believable deliveries, opens and clicks, but no message reaches a real person. To send for real, replace that service with one that calls your provider and keeps the same signed callback.

## How it is laid out

```
apps/
  web/        React 19 and Vite: landing page, accounts, the app
  api/        Express 5: sessions, CRM routes, scheduler, live events
  channel/    The stand-in for WhatsApp, SMS, email and RCS
packages/
  shared/     Types, validation and the built-in reader, used by all three
db/
  migrations/ Plain SQL, applied in order when the API starts
docs/
  architecture.md
```

[docs/architecture.md](docs/architecture.md) explains how a send works, how workspaces are kept apart and what would change at scale.

## Settings

Copy `apps/api/.env.example` to `apps/api/.env` when you need any of these.

| Variable | What it is for |
|---|---|
| `DATABASE_URL` | Your own Postgres, including Supabase. Required in production |
| `DATABASE_CA` | Your provider's CA certificate, if it is not publicly trusted. Supabase needs this |
| `WEB_ORIGIN` | The address people open in the browser |
| `CHANNEL_SECRET` | Signs traffic between the API and the channel service. Required in production, and the same value in both |
| `CHANNEL_SERVICE_URL` | Where the channel service runs |
| `GROQ_API_KEY` | Uses a language model for drafts and audiences. Without it, built-in rules do the same jobs |
| `SMTP_URL`, `MAIL_FROM` | Password reset emails. Without them, reset links print to the console in development |
| `TRUST_PROXY` | How many proxies sit in front of the API. Usually `1` when hosted |

## Put it online

Run two Node services from the same repository. Both need to stay running, so use a host such as Render, Railway or Fly rather than serverless functions.

| Service | Build | Start |
|---|---|---|
| App and API | `npm ci && npm run build` | `npm start` |
| Channel | `npm ci` | `npm run start:channel` |

Set `NODE_ENV=production` on both. If your host also applies it while building, install with `npm ci --include=dev`, because the build needs Vite. The API serves the built website itself, which keeps the session cookie on one domain. The channel service also needs `CRM_URL`, pointing at the API.

### Keeping the website on Vercel

Set the Vercel project's root directory to `apps/web` and turn on "Include files outside the root directory". Then add `apps/web/vercel.json` so the browser still sees one origin:

```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://YOUR-API-HOST/api/:path*" },
    { "source": "/((?!assets/).*)", "destination": "/index.html" }
  ]
}
```

On the API, set `WEB_ORIGIN` to the Vercel address. This route has not been tested yet, so try it on a preview deployment first.

### Upgrading from version 1

Point `DATABASE_URL` at the Postgres behind your Supabase project and start the API. The old tables are upgraded in place, and existing rows go into a workspace nobody can open yet. Sign up, then claim it:

```bash
npm run db:claim -- you@example.com
```

Take a backup first. `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `VITE_API_URL` are no longer used.

## Commands

| | |
|---|---|
| `npm run dev` | All three apps, with reload |
| `npm test` | API and reader tests, on an in-memory Postgres |
| `npm run typecheck` | Types, across every workspace |
| `npm run build` | The production website |
| `npm run db:migrate` | Migrations only, without starting the API |

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md). The code is under the [MIT License](LICENSE.md), which also lists third-party parts with their own terms.
