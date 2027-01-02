# How it works

One Vercel project serves the site and runs one function. One Postgres database holds everything.

## Time does the work

Version 2 needed a second service to pretend to be WhatsApp, a scheduler, and an open connection to every browser. All of that is gone. When a campaign is sent, the server decides the whole story at once and saves it with times in the future:

| Message to | sent_at | delivered_at | opened_at | clicked_at |
|---|---|---|---|---|
| Priya | 10:00:00 | 10:00:04 | 10:00:19 | 10:00:31 |
| Dev | 10:00:00 | 10:00:06 | | |

The `deliveries` view compares those times with `now()`. At 10:00:20 it says Priya has opened the message and hasn't clicked. Nobody has to update a row. Client replies work the same way: a reply is a row in `chats` whose time hasn't come yet, and the "typing" dots show when one is less than 20 seconds away.

A scheduled campaign goes out when somebody next looks at the app, dated to the moment it was due (`sendDue` in `server/modules/campaigns.ts`). The results are the same as if it had run on time.

To send for real, replace `journey()` in `server/lib/simulate.ts` with a call to your provider, and write those columns from its webhooks.

## Sending once

The status check and the change are one `update`, so two clicks leave one winner. The messages are saved in the same transaction, and a unique index allows one for each client in a campaign.

## Accounts and workspaces

- Passwords are hashed with scrypt. Session and reset tokens are random, and only their hashes are stored.
- The session cookie is `HttpOnly`, `Secure` and `SameSite=Lax`. Changes also need an `Origin` that matches the host.
- Every query takes the workspace from the session. Nothing from a request chooses it.
- Row-level security is on for every table with no policies, so the database's public API roles, if your host has any, see nothing.
- Rate limits live in the database, because functions share no memory.
- A demo is a real workspace that expires after a day. Expired ones are removed when a new one is made.

## The reader

`shared/reader.ts` turns a sentence into audience rules, sorts clients into styles and explains silence, using plain rules. If `GROQ_API_KEY` is set, a language model does the first and last of these. Its answer must pass the same Zod schema as anything typed by hand, and the rules take over if it fails.

## People as pictures

`web/src/ui/Look.tsx` puts two pictures on top of each other: the render and the same render drawn in characters. One number, `--q`, moves the line between them. `fade()` gets that number from the days since the last order.

On the front page, `web/src/gl/Figure.tsx` does it live. It draws the 3D hoodie to a texture, samples that once per cell, and picks a letter for each cell by brightness.
