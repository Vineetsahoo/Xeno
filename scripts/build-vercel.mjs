/**
 * Builds straight into Vercel's output format: the site as static files, and the
 * whole server as one function at /api. There is nothing to configure in the dashboard
 * except DATABASE_URL.
 */
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const out = '.vercel/output';
const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const json = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2));

rmSync(out, { recursive: true, force: true });
if (process.env.DATABASE_URL) run('npm run db:migrate');
else console.warn('DATABASE_URL is not set, so migrations were skipped. The demo and accounts need it.');
run('npm run build');
cpSync('web/dist', `${out}/static`, { recursive: true });

const fn = `${out}/functions/api.func`;
mkdirSync(fn, { recursive: true });
await build({
  entryPoints: ['server/vercel.ts'], outfile: `${fn}/index.mjs`, bundle: true, platform: 'node', target: 'node22', format: 'esm',
  // The embedded database is for local use only and never reaches the function.
  external: ['@electric-sql/pglite', 'pg-native'],
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
json(`${fn}/.vc-config.json`, { runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, supportsResponseStreaming: true, maxDuration: 30, regions: ['sin1'] });
json(`${fn}/package.json`, { type: 'module' });

const csp = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";
json(`${out}/config.json`, {
  version: 3,
  routes: [
    { src: '/(.*)', headers: { 'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Strict-Transport-Security': 'max-age=63072000; includeSubDomains', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' }, continue: true },
    { src: '/assets/(.*)', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '/api(/.*)?', dest: '/api' },
    { handle: 'filesystem' },
    { src: '/(.*)', dest: '/index.html' },
  ],
});
console.log('Built for Vercel');
