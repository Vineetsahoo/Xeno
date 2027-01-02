/** Runs the server on your computer. `npm start` also serves the built site. */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import express from 'express';
import { createApp } from './app.ts';
import { migrate } from './db/migrate.ts';
import { env } from './env.ts';

await migrate();
const app = createApp();
const site = resolve('web/dist');
if (process.env.NODE_ENV === 'production' && existsSync(site)) {
  app.use(express.static(site));
  app.get('/{*path}', (_req, res) => void res.sendFile('index.html', { root: site }));
}
app.listen(env.PORT, () => console.log(`[server] http://localhost:${env.PORT}  ${env.DATABASE_URL ? 'Postgres' : 'embedded Postgres in .data/'}`));
