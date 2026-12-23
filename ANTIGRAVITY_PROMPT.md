# TASK: Finish, verify and deploy "The Quiet Pages"

You are a senior full-stack engineer working on my computer. Take this project from the source code in this workspace to a tested, deployed, private journal that I can use today. Work through every stage below in order, on your own, without asking me to approve ordinary engineering decisions.

The Quiet Pages is a private digital journal that behaves like a physical leather-bound book. It is locked until I enter my password. It opens by its cover, its pages bend as they turn, I write directly on the paper, and it locks again when I close it. Two things matter most: the physical book experience and the privacy. Never weaken one to get the other.

## 0. Which situation are you in?

Look at the workspace first.

- **A. `package.json` with the name `the-quiet-pages` exists** (perhaps one folder down, or inside `the-quiet-pages.zip`, which you should extract). The app is already complete and tested. **Do not rebuild, restructure or restyle it, and do not upgrade its dependencies.** Go to Stage 1.
- **B. No project is here.** Tell me the zip is missing, and that adding it is far quicker and safer. Wait for my answer. Only if I tell you to build from scratch, follow the Appendix, then return to Stage 1.

Read `README.md` fully before running anything. Keep a file `PROGRESS.md` with each stage, its status and the evidence (command and result), so that work can resume if this session is interrupted. Put no keys or passwords in it.

## Rules for the whole task

**You may do these without asking:** install the project's dependencies, run its scripts, edit files in this workspace, make local git commits, and create exactly one free Supabase project, one **private** GitHub repository and one free Vercel project for this app.

**Stop and ask me before:** anything that costs money or changes a plan; touching any existing Supabase, GitHub or Vercel project; deleting or resetting a remote database; making the repository public; or force-pushing.

**Only I can do these. Pause, tell me exactly what to click, and continue once I say it is done:**
- Signing up, logging in and accepting terms at Supabase, GitHub and Vercel.
- Typing any password, including the database password and my journal password. Do not ask me to paste one into this chat.

**Secrets**
- The app needs only the Supabase URL and the **publishable** (anon) key. The secret / `service_role` key must never appear in a file, a `VITE_` variable, a log, a commit or this chat.
- Never commit `.env.local`. Never hardcode a password.

**Honesty**
- Never weaken, skip or delete a test to make it pass. Find the cause and fix it.
- Never report something as working unless you ran it. Say plainly what you could not check.
- If a command fails three times for the same reason, stop repeating it, read the current official documentation, and try a different approach.

**Things in the code that look odd but are deliberate. Keep them:**
- The session is only in memory, with `persistSession: false`. A reload must always show a locked book.
- Page breaks are never stored. An entry is one string, laid out again for every font and screen size.
- Saves run strictly one at a time, and each update names the `revision` it was based on. Overlapping saves once corrupted entries.
- The turning page is built from hinged strips of the real page in CSS 3D. There is no Three.js, on purpose.
- Row Level Security is forced, and visitors have no table privileges at all.

## Stage 1. Prepare the computer

1. Detect the operating system and shell, and use commands that suit them.
2. Check for Node 20 or newer, npm and git. If one is missing, install the current LTS from its official source, or give me the link if it needs administrator rights.
3. If the project path is inside a synced folder such as OneDrive, Dropbox or iCloud, warn me: `node_modules` often breaks there.
4. Run `npm ci`, then `npx playwright install chromium`.
5. If there is no git history, run `git init` and commit the project as it is.

**Done when:** `npm ci` and `npm run build` finish without errors.

## Stage 2. Prove it works here

Run `npm run verify`. It takes about five minutes. It starts a throwaway local backend with real Postgres (no Docker needed) and runs the type check, unit tests, attacks on the database's security, the whole app in a real browser on desktop and phone, and a production build.

**Expected:** five lines reading `PASS`, from 18 unit tests, 8 security tests and 19 browser tests.

If port 54321 or 5174 is busy, tell me what is using it before stopping anything you did not start. If a test fails only because this computer is slow, raise its timeout. Otherwise fix the cause.

**Done when:** every line of the summary reads `PASS`.

## Stage 3. Look at it with your own eyes

Tests cannot judge beauty. In one terminal run `npm run backend`. Put the local URL and anon key it prints into `.env.local`, then run `npm run dev` and open the address in your browser tool. Create a test journal with a made-up address such as `reader@example.com` and an invented password. The confirmation email appears in the local inbox at `http://127.0.0.1:54321/inbox/`. Its link uses the wrong address, a quirk of the local backend only: change `http://localhost:5173/auth/` to `http://127.0.0.1:54321/auth/` before opening it.

Stop this backend before running `npm run verify`, which starts its own and refuses to run beside another.

Take a screenshot of each of these, and record the opening and a page turn:

1. The locked book. 2. The cover opening. 3. A page halfway through a turn. 4. A long entry flowing over three pages. 5. Every cover and every interior theme. 6. The Contents page and the calendar. 7. The phone layout at 390 × 844. 8. The browser console, which should have no errors.

Then review it as a highly critical senior UI/UX designer who does not want a web app that merely resembles a journal:

- Does the cover look like real leather? Does opening it feel physical?
- Does the page turn have believable depth, curve, shadow and movement?
- Does the paper look tactile? Is the type beautiful and readable?
- Does writing feel natural, with the cursor moving correctly between pages?
- Are the themes clearly different? Does it work well on a phone?

Fix only real, visible defects, with the smallest change that solves each one. Do not redesign what already works. After any change, run `npm run verify` again.

**Done when:** the screenshots are saved as artifacts and every defect you found is fixed or listed.

## Stage 4. Create the real backend

1. Use the Supabase CLI through `npx supabase@latest`. Ask me to complete `npx supabase login` in the browser.
2. Create one new project named `the-quiet-pages` on the free plan, in the region nearest to me (I am in India). I will set the database password myself: give me the command to run or the dashboard page. If the free plan has no room, stop and ask.
3. Link this folder to it and run `npx supabase db push`. Show me the migration list first. It should contain only `20261222000000_quiet_pages.sql`.
4. Because the project is new and empty, run `npx supabase config push` after showing me its differences. If it refuses a setting, or custom email templates are not allowed on the plan, skip that item and give me the dashboard steps instead. The app also works with Supabase's default emails.
5. Confirm these settings, by CLI or by asking me to look: minimum password length 10, email confirmation on, anonymous sign-ins off, access token expiry 900 seconds.
6. Put the project URL and the publishable key in `.env.local`. When you fetch the keys, filter the output so that the secret key is never printed. If you cannot, ask me to paste the publishable key into the file myself.
7. Test the hosted project as a stranger: with only the publishable key, request rows from `journal_entries` and `journal_preferences` through the REST API. Both must be refused, not merely empty.

**Done when:** the migration is applied, the settings are confirmed and both requests are refused.

## Stage 5. Put it online

1. Confirm that `git status` and the full history contain no `.env.local` and no secret keys. Then create the **private** GitHub repository and push. If the `gh` tool is missing, walk me through it on the website.
2. Create the Vercel project from that repository. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for Production, then deploy.
3. In `supabase/config.toml`, set `site_url` to the Vercel address. Keep both `http://localhost:5173/reset-password` and `https://THE-VERCEL-ADDRESS/reset-password` in `additional_redirect_urls`. Push the config, or give me the dashboard steps, and commit the change.
4. Keep the security headers in `vercel.json`. If the live site reports a Content-Security-Policy error, allow only the exact address needed. Never remove the policy.
5. Check the live site in the browser: it loads, shows a locked book, has no console errors, sends the security headers, makes no request to Supabase before I sign in, and opens correctly at `/reset-password`.

**Done when:** all of those checks pass on the live address.

## Stage 6. Hand it to me

Ask me to do these on the live site, one at a time, and fix anything that goes wrong:

1. Create my journal, confirm the email and unlock it.
2. Write a few lines, wait for "Saved", reload, and check that the book is locked. Unlock it and check that the words are there.
3. Request a password reset and complete it.
4. Try it on my real phone, and in Safari if I have it. So far it has been tested only in Chromium.

Then ask whether the journal is only for me. If it is, set `enable_signup = false` under both `[auth]` and `[auth.email]`, push the config, and confirm that creating another account is refused while mine still unlocks.

Finish with a short report: the live address, what you changed and why, test results, anything unverified, and these facts in plain words. This is not end-to-end encryption, so anyone with admin access to my Supabase project can read entries. Free Supabase projects may pause after inactivity, so check the current policy. Supabase's built-in email is limited, so dependable password resets need my own SMTP provider.

---

# Appendix: building from scratch (only if I ask for it)

**Stack:** React, TypeScript, Vite, Tailwind CSS, Radix/shadcn, Framer Motion, CSS 3D, Lucide, Supabase Auth and Postgres, Vercel. Small modules in `components/{journal,auth,settings,archive,ui}`, `hooks`, `lib`, `pages`, `types`, with migrations and tests.

**Look:** an expensive aged leather journal on a dark walnut desk in an old library, under a warm lamp. Walnut #3B241A, espresso #241711, antique brown #65432F, parchment #F2E7D2, ivory #E9DDC5, antique gold #B08A50, ink #382B23, forest #344537. Classic serif type, real textures, restrained movement. No dashboard look, glass effects, neon, cartoons or clutter.

**Lock:** nothing personal is shown or requested before sign-in. Create an account with a confirmed password, email confirmation and recovery. Session in memory only. Reloading, Lock and closing the book all end the session and clear entries from memory. Email links must never unlock the journal by themselves, and their tokens leave the address bar at once.

**Database:** `journal_entries` (id, user_id, title, body, entry_date, mood, tags, revision, created_at, updated_at) and `journal_preferences` (user_id and every appearance setting). Foreign keys, indexes, constraints, a trigger that advances `revision` and `updated_at`, no privileges for `anon`, forced RLS with owner-only policies for each operation.

**Book:** a closed book with leather grain, gold title, embossing, spine and visible page edges. The cover rotates around the spine and settles into a two-page spread. Page turns bend, carry the real pages on both sides, and are lit by their angle, with shadows that move. Turn by corner click or drag, buttons, arrow keys or swipe. The page stacks change thickness. One page at a time on phones. Respect reduced motion.

**Writing:** editable paper with title, date, mood and tags, and unlimited entries. Text continues onto the next physical page and never scrolls inside one. The cursor, undo, paste, deletion and input methods for other languages all work across page boundaries, and typing through a page turn loses nothing.

**Saving:** debounced, one save at a time, retried after failures, flushed before locking, with Saving, Saved and Error states. Warn before unsaved words would be lost. If two devices edit one entry, keep both versions. If the session ends with unsaved words, ask for the password and then save them.

**Customise:** covers (aged brown, dark walnut, navy, forest green, burgundy, cream linen); interiors (parchment, ivory, aged vintage, blush, botanical, midnight, monochrome); paper (blank, ruled, dotted, grid, plus colour and texture); type (Cormorant Garamond, Libre Baskerville, Playfair Display, Lora, EB Garamond, Inter, with size, weight, line height, letter spacing, alignment and indent); inks (black, brown, navy, green, burgundy, custom). Changes show at once, are saved to the database, and never alter the text. Bundle the fonts.

**Contents:** styled as a book's table of contents, with search, filters by date, mood and tag, a calendar, and delete with confirmation.

**Order:** authentication and database security first, then the book, then writing and saving, then customisation, then contents, then phone, accessibility and polish. Test each phase in a real browser before starting the next. Write tests that attack the database directly as a visitor and as another user, and create an `npm run verify` command that runs every check.
