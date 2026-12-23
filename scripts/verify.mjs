/** Runs every check, in order, against a throwaway local backend. Exits non-zero if anything fails. */
import { spawn, spawnSync } from 'node:child_process';

const API = 'http://127.0.0.1:54321';
const up = async () => { try { await fetch(API); return true; } catch { return false; } };
if (await up()) {
  console.error(`Something is already running at ${API}. Stop it first, so the tests cannot touch its data.`);
  process.exit(1);
}
const backend = spawn(process.execPath, ['scripts/test-backend.mjs'], { stdio: 'ignore' });
const stop = () => backend.kill();
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));

for (let i = 0; !(await up()); i++) {
  if (i > 90) { console.error('The local backend did not start.'); process.exit(1); }
  await new Promise((r) => setTimeout(r, 1000));
}
const results = [];
// Node 22's synchronous ESM loader hook fails on @supabase/auth-js circular CJS modules under Playwright.
const env = { ...process.env, PLAYWRIGHT_FORCE_ASYNC_LOADER: process.env.PLAYWRIGHT_FORCE_ASYNC_LOADER ?? '1' };
for (const name of ['typecheck', 'test', 'test:security', 'test:e2e', 'build']) {
  console.log(`\n=== ${name}`);
  const { status } = spawnSync(`npm run ${name}`, { shell: true, stdio: 'inherit', env });
  results.push([name, status === 0]);
}
console.log('\n=== Summary');
for (const [name, ok] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
process.exit(results.every(([, ok]) => ok) ? 0 : 1);
