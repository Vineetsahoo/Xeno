# Wear Theory CRM

An AI-native mini CRM for a fashion D2C brand ("Wear Theory"). Lets a marketer
segment shoppers, draft and send campaign messages over WhatsApp / SMS / Email
/ RCS, and see delivery + engagement stats — all powered by a stubbed channel
service that simulates the full send → delivered → opened → clicked lifecycle.

## Structure

```
xeno-mini-crm/
├── supabase/schema.sql     # Postgres schema + customer_stats view
├── api/                     # CRM backend (Express + TS)
├── channel-service/         # Stubbed messaging channel (Express + TS)
└── web/                      # Frontend (React + TS + Vite)
```

See `ARCHITECTURE.md` for the data model, the send/callback loop, and the
tradeoffs made.

## 1. Set up Supabase

1. Create a free project at https://supabase.com.
2. Open the SQL editor and run `supabase/schema.sql`.
3. From Project Settings → API, grab:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (used only by the backend, never the frontend)

## 2. Run the channel service

```bash
cd channel-service
cp .env.example .env
npm install
npm run dev   # listens on :4001
```

## 3. Run the API

```bash
cd api
cp .env.example .env
# fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GROQ_API_KEY
npm install
npm run seed   # populates ~60 demo customers + orders
npm run dev    # listens on :4000
```

## 4. Run the web app

```bash
cd web
cp .env.example .env
npm install
npm run dev   # http://localhost:5173
```

## Deploying

- `web` → Vercel / Netlify (static build).
- `api` and `channel-service` → Render / Railway / Fly (need long-running
  Node processes for the async callback timers — not a good fit for plain
  serverless functions).
- Update `CHANNEL_SERVICE_URL`, `CRM_PUBLIC_URL`, and `VITE_API_URL` to the
  deployed URLs.

## AI

The API calls the free **Groq API** (`llama-3.3-70b-versatile`) for two things:
- Turning a plain-English audience description into a structured segment
  filter (`POST /api/segments/nl`).
- Drafting campaign copy for a given goal + channel
  (`POST /api/campaigns/generate-copy`).

Get a free key at https://console.groq.com/keys (no card required) and set
`GROQ_API_KEY` in `api/.env` to enable these.
