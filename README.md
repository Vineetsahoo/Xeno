<div align="center">
  <img src="web/public/icon.svg" alt="Wear Theory logo" width="96" height="96">
  <h1>Wear Theory</h1>
  <p><strong>Remember who wears it.</strong><br>A small CRM for fashion labels, where every client is shown in the last thing they bought.</p>
  <p>
    <img alt="Node.js 22.12 or later" src="https://img.shields.io/badge/Node.js-22.12%2B-0b0e05">
    <img alt="React 19" src="https://img.shields.io/badge/React-19-0b0e05">
    <img alt="three.js" src="https://img.shields.io/badge/three.js-WebGL-0b0e05">
    <img alt="PostgreSQL 17" src="https://img.shields.io/badge/PostgreSQL-17-0b0e05">
    <a href="LICENSE.md"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-a8ff00"></a>
  </p>
  <p>
    <a href="https://wear-theory-crm.vercel.app">Live site</a> |
    <a href="#features">Features</a> |
    <a href="#run-it-on-your-computer">Run it</a> |
    <a href="#put-it-online">Put it online</a> |
    <a href="docs/architecture.md">How it works</a>
  </p>
</div>

![The front page: "Remember who wears it" over a curved wall of mannequins that turn from grey prints into colour as they pass a green scan line](docs/images/landing.webp)

## Why Wear Theory

Most CRMs turn people into rows of text. Wear Theory makes that the warning sign:

- A client who bought last week is in full colour.
- After three quiet weeks, their picture starts to turn into characters, from the ground up.
- By day 120 they are all text, until someone writes to them.

![A mannequin in a lime hoodie drawn entirely in text characters, with the real cloth showing through where the pointer is](docs/images/text.webp)

**It is a demo, and it says so.** The label, its 60 clients and their replies are made up. Nothing is sent to a real phone or inbox. Everything else is real: accounts, a database, and data that stays when you change it.

## Screenshots

These show the real app, filled with the sample label.

| Today | Inbox |
|---|---|
| ![Today, with four clients waiting for a reply, sales by month and follow-ups](web/public/screens/today.webp) | ![A conversation about a fitting, with the client's picture and history beside it](web/public/screens/inbox.webp) |
| **Clients** | **One client** |
| ![A wall of clients, each shown in the last thing they bought](web/public/screens/clients.webp) | ![A client page with their wardrobe, last messages and history](web/public/screens/client.webp) |
| **Campaigns** | **Insights** |
| ![Campaign results, with each recipient returning from text to colour](web/public/screens/campaign.webp) | ![Fifteen silent clients, with a likely reason and a first line to send](web/public/screens/insights.webp) |

<p align="center">
  <img src="web/public/screens/today-phone.webp" alt="Today on a phone" width="30%">
  <img src="web/public/screens/clients-phone.webp" alt="Clients on a phone" width="30%">
  <img src="web/public/screens/insights-phone.webp" alt="Insights on a phone" width="30%">
</p>

## Features

| Area | What you get |
|---|---|
| **Today** | Who is waiting for an answer, sales by month, what you promised, and who is fading |
| **Inbox** | Conversations with suggested replies. Clients type and answer, based on what you wrote |
| **Clients** | A wall or a list, search, filters, CSV import and export. Each page has a wardrobe, notes, follow-ups and an opt-out switch |
| **Pipeline** | Styling, fittings and made-to-measure, as cards you drag from enquiry to won |
| **Campaigns** | Draft, preview on a phone, schedule, or hold the button to send. Then watch people come back into colour |
| **Audiences** | Ask in a sentence, such as "Spent over ₹25,000, quiet for 60 days", and get rules you can edit |
| **Plan a drop** | Three waves for a launch, starting with the people who care most, saved as drafts |
| **Insights** | Silent clients with a likely reason, nine buying styles, and which channel people open |
| **Your account** | Sign up, sign in, password reset, other devices, sample data on or off |
| **The demo** | One click, no sign-up. Every visitor gets a private copy for a day, with five things to try |

## Built with

| Part | Tools |
|---|---|
| The site | React, Vite, GSAP, Lenis, three.js, and seven [React Bits](https://reactbits.dev) components |
| The server | Express, Zod, TypeScript |
| Data | PostgreSQL. On your computer it runs inside the server, so there is nothing to install |
| Pictures | Eight garments and a bare mannequin, modelled and rendered in Blender for this project |
| Hosting | One Vercel project and one Neon database |

```mermaid
flowchart LR
  B[Browser] -->|pages and pictures| S[Vercel static files]
  B -->|/api| F[One Vercel Function<br>Express]
  F --> D[(Neon Postgres)]
  F -.->|optional| G[Groq, for drafts]
  F -.->|optional| M[SMTP, for password resets]
```

There is no background worker. [docs/architecture.md](docs/architecture.md) explains how campaigns still unfold over time.

## Run it on your computer

You need Node.js 22.12 or later.

```bash
git clone https://github.com/Vineetsahoo/Xeno.git
cd Xeno
npm install
npm run dev
```

Open http://localhost:5173 and choose **Try the demo**. Data is kept in `.data/`. Delete that folder to start again.

## Settings

All are optional on your computer. Copy `.env.example` to `.env` to use them.

| Name | What it does |
|---|---|
| `DATABASE_URL` | Uses this Postgres instead of the built-in one. Required online |
| `GROQ_API_KEY` | Lets a language model write drafts and read audiences. Without it, built-in rules do both |
| `SMTP_URL`, `MAIL_FROM` | Sends password reset emails. On your computer, the link is printed in the terminal instead |

Client names and contact details are never sent to the language model.

## Put it online

1. Make a database at [Neon](https://neon.com) and copy its pooled connection string.
2. In Vercel, import this repository. Leave the root directory empty. `vercel.json` has the build settings.
3. Add `DATABASE_URL` under Settings, Environment Variables.
4. Deploy. The build creates the tables, and later builds only run new files from `db/`.

To use reset emails, add `SMTP_URL` and `MAIL_FROM` too. Until then, the page says that resets are not set up.

## Tests

```bash
npm run check   # types
npm test        # rules, accounts, and every route against a real Postgres engine
npm run build
```

The tests check, among other things, that one workspace can't read or change another, and that a campaign can be sent only once.

## Where things are

| Folder | What is in it |
|---|---|
| `web/src/landing` | The front page |
| `web/src/app` | The six screens |
| `web/src/gl` | The curved wall, the figure made of text, and ASCII type |
| `web/src/auth` | Sign in, sign up and the woven label |
| `server/modules` | The API, one file for each area |
| `server/db/brand.ts` | The sample label: who they are and what they said |
| `shared` | Types, validation and the plain-English reader |
| `db` | Database changes, in order |
| `scripts` | The Vercel build |

## Contributing and licence

See [CONTRIBUTING.md](CONTRIBUTING.md). The code is under the [MIT licence](LICENSE.md). Some parts, such as the logo and the React Bits components, have their own terms, listed there.
