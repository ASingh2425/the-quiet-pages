# The Quiet Pages — Progress Log

Workspace: `c:\Users\Anvesha\OneDrive\Desktop\journal`
Note: Workspace is inside OneDrive (synced folder).

## Stage 0: Inspect workspace
- **Status:** Done
- **Evidence:** Extracted `the-quiet-pages.zip` into workspace root (`package.json` name: `the-quiet-pages`). Read `README.md`.

## Stage 1: Prepare the computer
- **Status:** Done
- **Evidence:**
  - `node -v`: `v22.17.0`
  - `npm -v`: `11.6.2`
  - `git --version`: `git version 2.50.0.windows.2`
  - `gh`: not installed
  - `git init` and initial commit completed (`406bdce`).
  - `npm ci`: exited 0 (173 packages).
  - `npx playwright install chromium`: exited 0 (Chromium 161.0.8219.4 / v1260 downloaded).
  - `npm run build`: exited 0 (`tsc --noEmit && vite build`, built in 1.92s).

## Stage 2: Prove it works here
- **Status:** Done
- **Evidence:**
  - Ports 54321 and 5174 verified free before running.
  - Fixed Node 22.17 Playwright ESM loader incompatibility (`Unexpected module status 3` in `@supabase/auth-js`) in `scripts/verify.mjs` by defaulting `PLAYWRIGHT_FORCE_ASYNC_LOADER=1`.
  - Fixed parallel-load focus timing race in `tests/e2e/mobile.spec.ts` by awaiting `toBeFocused()` after `.tap()` on `.half .writing`.
  - `npm run verify`: exited 0.
    - `PASS  typecheck`
    - `PASS  test` (18/18 unit tests in 2 files)
    - `PASS  test:security` (8/8 RLS tests in 1 file)
    - `PASS  test:e2e` (19/19 browser tests across desktop & phone in 3.7m)
    - `PASS  build` (built in 1.34s)

## Stage 3: Look at it with your own eyes
- **Status:** Done
- **Evidence:**
  - Ran local `npm run backend` + `npm run dev`, created test account `reader@example.com`, confirmed via `http://127.0.0.1:54321/inbox/`.
  - Inspected via browser subagent and Playwright capture script; saved 29 screenshots + `08-console-log.txt` + `recordings/opening-and-page-turn.webm` as artifacts.
  - Verified 0 console errors and 0 page errors. No source edits required.
  - Stopped local backend and Vite dev server.

## Stage 4: Create the real backend
- **Status:** Done
- **Evidence:**
  - Created free-plan project `the-quiet-pages` (`hkeoqmobawsifcdgsyhj`) in `ap-south-1` (South Asia / Mumbai).
  - Linked workspace and verified migration list (`20261222000000_quiet_pages.sql`).
  - `npx supabase@latest db push --remote --yes`: applied `20261222000000_quiet_pages.sql`.
  - Commented out custom email templates in `supabase/config.toml` (not permitted on Free tier with default email provider); `npx supabase@latest config push --yes` updated 5 auth settings (`site_url`, `additional_redirect_urls`, `jwt_expiry = 900`, `minimum_password_length = 10`, `secure_password_change = true`).
  - `npx supabase@latest config diff`: `0` update differences (`minimum_password_length = 10`, `enable_confirmations = true`, `enable_anonymous_sign_ins = false`, `jwt_expiry = 900` confirmed).
  - Wrote project URL and publishable/anon key to `.env.local` (ignored by git).
  - Verified stranger REST requests with only the publishable/anon key:
    - `journal_entries` -> `HTTP 401` (`42501 permission denied for table journal_entries`)
    - `journal_preferences` -> `HTTP 401` (`42501 permission denied for table journal_preferences`)

## Stage 5: Put it online
- **Status:** In Progress

## Stage 6: Hand it to me
- **Status:** Pending
