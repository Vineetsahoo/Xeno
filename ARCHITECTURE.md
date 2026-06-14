# Architecture

## Data model

```
customers ──┐
            ├─< orders
            │
            └─< communications >── campaigns ──> segments
```

- **customers**: id, name, email, phone, city, created_at
- **orders**: id, customer_id, amount, items (jsonb), order_date
- **segments**: id, name, description, rules (jsonb) — see below
- **campaigns**: id, name, segment_id, channel, message_template, status
- **communications**: one row per (campaign, customer). Tracks `status`
  (queued/sent/delivered/opened/clicked/failed) and a timestamp for each
  stage.

`customer_stats` is a SQL view that joins customers with an aggregate of
their orders (`total_spend`, `total_orders`, `last_order_at`,
`days_since_last_order`). Segments are evaluated against this view, so the
"intelligence" about a customer's behaviour lives in SQL, not application
code.

## Segment rules format

```json
{
  "match": "all",
  "conditions": [
    { "field": "total_spend", "op": "gt", "value": 5000 },
    { "field": "days_since_last_order", "op": "gt", "value": 14 }
  ]
}
```

`match: "all"` → AND across conditions, `"any"` → OR. The API validates
`field` and `op` against an allowlist before building the Supabase query, so
arbitrary AI output can't turn into arbitrary SQL.

## The campaign send / receipt loop

This is the core system-design piece:

1. `POST /api/campaigns/:id/send`
   - Resolves the segment's matching customers via `customer_stats`.
   - Inserts one `communications` row per recipient, status `queued`,
     with `{{name}}` already substituted into the message.
   - For each communication, calls `POST /send` on the **channel service**
     with `{ communicationId, channel, message, callbackUrl }`.
2. **Channel service** (`channel-service/`)
   - Doesn't deliver anything real. Responds `202 queued` immediately, then
     on randomised delays simulates the lifecycle: `sent` → `delivered` →
     `opened` → `clicked`, or a `failed` branch at any stage.
   - Each stage is POSTed back to the CRM's `callbackUrl`
     (`/api/receipts`) as an independent event.
3. `POST /api/receipts`
   - Updates the matching `communications` row's `status` and the
     corresponding timestamp column.
   - **Ordering**: events are compared against a status rank
     (`queued < sent < delivered < opened < clicked`, with `failed` always
     accepted). A stale/out-of-order event that would move a communication
     *backwards* is ignored. This is the minimum viable defence against
     callbacks arriving out of order.
4. `GET /api/campaigns/:id/stats` aggregates `communications.status` counts
   for the dashboard. The frontend polls this every few seconds.

## Scale tradeoffs (what I'd do differently at scale)

- **Send fan-out**: currently the API loops over recipients and fires one
  `fetch` per communication directly to the channel service. At scale
  (10k+ recipients) this should go through a queue (SQS / BullMQ / Postgres
  job table) so a slow or down channel service can't block the request, and
  so sends can be retried with backoff. The `communications` row is already
  created *before* the send attempt, so the queue consumer just needs the
  row id — no data is lost if the dispatch step fails.
- **Idempotency**: each `communications.id` is a UUID generated up front, so
  retried sends or duplicate callbacks are naturally keyed and won't create
  duplicate rows. The receipts endpoint is effectively idempotent for
  repeated identical events because of the status-rank check above.
- **Stats**: computed by aggregating `communications` on read. Fine for a
  few thousand rows per campaign; at real scale this would move to a
  materialized view or incremental counters updated by the receipts
  handler.
- **AI calls**: kept synchronous and on-demand (segment translation, copy
  drafting) since they're triggered by explicit user actions, not the send
  path — so AI latency never blocks campaign delivery.

## What I deliberately didn't build

- No auth/multi-tenant support — single demo brand, single dataset.
- No real channel integrations (per the assignment's instructions).
- No campaign scheduling — sends are immediate ("send now").
- No retry/backoff implementation for failed channel-service calls beyond
  logging — noted above as the next step at scale.
