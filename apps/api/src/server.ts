import { createApp } from './app.ts';
import { databaseKind, db } from './db/index.ts';
import { migrate } from './db/migrate.ts';
import { env } from './env.ts';
import { aiEnabled } from './lib/ai.ts';
import { startScheduler } from './lib/scheduler.ts';

await migrate();
const timer = startScheduler();
const server = createApp().listen(env.PORT, (err) => {
  if (err) throw err;
  console.log(`[api] http://localhost:${env.PORT}  database: ${databaseKind}  drafts: ${aiEnabled ? env.GROQ_MODEL : 'built-in rules'}`);
});

function stop() {
  clearInterval(timer);
  server.close(() => void db.close().finally(() => process.exit(0)));
  server.closeAllConnections();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
