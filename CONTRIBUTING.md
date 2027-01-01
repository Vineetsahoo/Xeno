# Contributing

Thanks for helping. Bug reports, small fixes and bigger ideas are all welcome. For anything that changes how the product works, open an issue first so we can agree on the shape before you build it.

## Set up

```bash
npm install
npm run dev
```

Before you open a pull request, run what CI runs:

```bash
npm run typecheck && npm test && npm run build
```

## Where things go

| You are changing | Look in |
|---|---|
| A route or a query | `apps/api/src/modules/` |
| A validation rule or a shared type | `packages/shared/src/schemas.ts` |
| How plain English becomes a segment | `packages/shared/src/reader.ts`, with a case in `reader.test.ts` |
| A screen | `apps/web/src/app/pages/` |
| The landing page | `apps/web/src/landing/` |
| Colors and type | The tokens at the top of `apps/web/src/styles/base.css` |
| The database | A new numbered file in `db/migrations/`. Never edit one that has shipped |

## House rules

**Every query is scoped to a workspace.** Take the id from `res.locals.me`, never from the request. If you add a route that reads or changes a record by id, add it to the "one workspace cannot reach another" test.

**Values are bound, names are looked up.** Column names and operators come from a fixed map. Nothing from a request is joined into SQL.

**Model output is untrusted.** Check it against a schema and provide a built-in fallback, so the feature works without a key.

**Motion has a job.** It shows a change, answers an action or tells the landing page's story. Honor `prefers-reduced-motion`, and leave keyboard actions instant.

**Both themes, both sizes.** Check light and dark at about 390px and 1440px wide. Everything must work from a keyboard.

**Plain words.** Sentence case, active voice. A button says what it does, and an error says how to fix it.

## Commits and pull requests

Keep a pull request to one idea. Say what changed and why, how you checked it, and include screenshots for anything visible.

## Security problems

Please don't open a public issue. Use **Report a vulnerability** under the repository's Security tab, or contact the maintainer privately.
