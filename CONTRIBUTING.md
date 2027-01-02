# Contributing

Bug reports, small fixes and bigger ideas are all welcome. For anything that changes how the product works, open an issue first so we can agree on it before you build it.

## Set up

```bash
npm install
npm run dev
```

Before you open a pull request, run what CI runs:

```bash
npm run check && npm test && npm run build
```

## Where things go

| You are changing | Look in |
|---|---|
| A route or a query | `server/modules/` |
| A validation rule or a shared type | `shared/schemas.ts` |
| How a sentence becomes an audience | `shared/reader.ts`, with a case in `reader.test.ts` |
| The sample label | `server/db/brand.ts` |
| A screen | `web/src/app/pages/` |
| The front page | `web/src/landing/` |
| Colours and type | The top of `web/src/styles/base.css` |
| The database | A new numbered file in `db/`. Never edit one that has shipped |

## House rules

**Every query belongs to a workspace.** Take the id from `res.locals.me`, never from the request. If you add a route that reads or changes a record by id, add it to the test that checks one workspace can't reach another.

**Values are bound, names are looked up.** Column names and operators come from a fixed list. Nothing from a request is joined into SQL.

**Model output is untrusted.** Check it against a schema and keep a built-in fallback, so the feature works without a key.

**The demo stays honest.** If something is simulated, the screen says so. Don't add invented customers, ratings or results to the front page.

**Motion has a job.** It shows a change, answers an action or tells the front page's story. Respect `prefers-reduced-motion`.

**Both sizes.** Check at about 390 and 1440 pixels wide, and with only a keyboard.

**Plain words.** Sentence case. A button says what it does, and an error says how to fix it.

## Pull requests

Keep each one to a single idea. Say what changed and why, how you checked it, and include screenshots for anything visible.

## Security problems

Please don't open a public issue. Use **Report a vulnerability** under the repository's Security tab.
