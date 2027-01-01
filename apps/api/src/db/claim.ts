/** Moves a user into the workspace holding data from before accounts existed. */
import { db } from './index.ts';
import { migrate } from './migrate.ts';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('Usage: npm run db:claim -- you@example.com');
  process.exit(1);
}
await migrate();
const [orphan] = await db.query<{ id: string }>(
  `select w.id from workspaces w where w.name = 'Imported workspace' and not exists (select 1 from users u where u.workspace_id = w.id) order by created_at limit 1`,
);
if (!orphan) {
  console.log('There is no unclaimed workspace.');
} else {
  const moved = await db.query('update users set workspace_id = $1 where email = $2 returning id', [orphan.id, email]);
  console.log(moved.length ? `${email} now owns the imported workspace.` : `No account for ${email}. Sign up first, then run this again.`);
}
await db.close();
