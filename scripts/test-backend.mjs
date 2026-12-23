/**
 * Starts a throwaway local backend for the tests: the real migrations and auth rules, with login
 * throttling raised and links pointed at the test site. Runs in this process, so it works the same
 * on Windows, macOS and Linux and stops cleanly.
 */
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const site = 'http://localhost:5174';
const dir = mkdtempSync(join(tmpdir(), 'quiet-pages-'));
cpSync('supabase', join(dir, 'supabase'), { recursive: true });
const file = join(dir, 'supabase', 'config.toml');
const config = readFileSync(file, 'utf8')
  .replace(/^site_url = .*$/m, `site_url = "${site}"`)
  .replace(/^additional_redirect_urls = .*$/m, `additional_redirect_urls = ["${site}/reset-password"]`)
  .replace(/^enable_signup = .*$/gm, 'enable_signup = true');
writeFileSync(file, `${config}\n[auth.rate_limit]\nsign_in_sign_ups = 100000\ntoken_refresh = 100000\ntoken_verifications = 100000\nemail_sent = 100000\n`);

const cli = new URL('../node_modules/tinbase/dist/cli.js', import.meta.url);
process.argv = [process.argv[0], cli.pathname, 'start', '--engine', 'wasm', '--memory', '--dir', dir];
await import(cli.href);
