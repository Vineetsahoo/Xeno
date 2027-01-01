# Architecture

```
browser ──/api──> apps/api ──signed POST /send──> apps/channel
   ^                 │  ^                              │
   └──live events────┘  └──signed POST /api/receipts───┘
                     │
                  Postgres
```

The browser talks to one origin. In development Vite proxies `/api`; in production the API serves the built site.

## Data

```
workspaces ─┬─ users ── sessions, password_resets
            ├─ customers ─┬─ orders
            │             ├─ notes, tasks, deals
            │             ├─ archetypes
            │             └─ communications ── campaigns ── segments
            └─ (every table above also carries workspace_id)
```

`customer_stats` is a view that works out spend, order count, average order, days since the last order and lifecycle stage. Segments run against it, so a shopper's numbers are never stale or stored twice.

Migrations are plain SQL in `db/migrations`. The API applies new ones at startup, each in a transaction with its own record.

## Accounts

- Passwords are hashed with scrypt. Sign-in takes the same time whether or not the account exists.
- A session is a random token in an `HttpOnly`, `SameSite=Lax` cookie (`__Host-` prefixed and `Secure` in production). The database stores only its SHA-256, and signing out deletes the row.
- Reset links work once and expire in 30 minutes. The token is in the URL fragment, so it never reaches a server log. Using one signs out every other device.
- Sign-in is limited by address and by email. Writes with an unexpected `Origin` are refused.
- Sign-up does say when an email is already registered. Hiding that would need email verification.

Workspace identity comes only from the session. Every query filters on it, and a test tries each route against another workspace's records. Row-level security is on with no policies, which closes the REST API Supabase would otherwise expose. The API connects as the table owner.

Each account owns one workspace. There are no team members or roles yet.

## Segments

```json
{ "match": "all", "conditions": [{ "field": "total_spend", "op": "gt", "value": 5000 }] }
```

One Zod schema checks these in the browser and the API. `segment-sql.ts` then maps each field and operator to fixed SQL and binds each value.

## Sending a campaign

1. **Claim.** One `UPDATE` moves the campaign to `sending` if it is a draft or scheduled. Two clicks, or a click and the scheduler, can't both win.
2. **Write first.** A `communications` row per recipient is saved in the same transaction. Shoppers who opted out are left out. A unique index allows one row per shopper per campaign.
3. **Dispatch.** Eight workers hand rows to the channel service. If it can't be reached, those rows are marked failed.
4. **Receipts.** The channel posts `sent`, `delivered`, `opened`, `clicked` or `failed`, signed with HMAC over the raw body. Reports can arrive late, twice or out of order, so status only moves forward, in one statement.
5. **Live.** Each change is pushed to open tabs over server-sent events.
6. **Finish.** When nothing is queued or in flight, the campaign is complete. Messages with no word for ten minutes are marked failed.

A 15-second scheduler sends what is due and clears expired sessions, reset links and demo workspaces.

## Language model

Groq is called for audiences, drafts, drop plans, archetypes and silence theories. Replies are checked against a schema. If there is no key, the call fails or the reply doesn't fit, the built-in reader in `packages/shared` answers, and the interface says which one did. Shopper names and contact details are not sent. What someone types into a prompt is.

## Limits, and what would change at scale

- Live events use an in-process emitter and the scheduler runs inside the API, so run **one API instance**. For more, use `LISTEN/NOTIFY` and a job table with `FOR UPDATE SKIP LOCKED`.
- Dispatch is in memory. If the API restarts mid-send, rows not yet handed over time out and are marked failed. They are not retried.
- Campaign totals are counted on read. Past a few hundred thousand messages, keep running counters.
- Rate limits are in memory and per process.
