# The Quiet Pages

A private journal that behaves like a leather-bound book. It is locked until you give your password, opens by its cover, turns page by page, and locks again when you close it.

React, TypeScript, Vite, Tailwind CSS, Framer Motion, Radix (shadcn-style wrappers), Supabase (Auth and Postgres).

## Set up

You need Node 20 or newer and a free [Supabase](https://supabase.com) project.

1. **Install:** `npm install`
2. **Create the tables.** In the Supabase dashboard open the SQL editor, paste `supabase/migrations/20261222000000_quiet_pages.sql` and run it. Or, with the Supabase CLI: `supabase link --project-ref YOUR-REF` then `supabase db push`.
3. **Set the environment variables.** Copy `.env.example` to `.env.local` and fill in:

   | Variable | Where to find it |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Project Settings, API |
   | `VITE_SUPABASE_ANON_KEY` | Project Settings, API keys: the publishable (anon) key |

   The publishable key is meant to be public. **Never** put the secret (`service_role`) key in a `VITE_` variable: it would be shipped to every visitor and it bypasses all row security.
4. **Set the auth rules** in the dashboard. These are enforced by Supabase, so the app cannot set them for you:
   - Password: minimum length **10**
   - Email: confirm email **on**
   - Sessions / JWT: access token expiry **900** seconds
   - URL configuration: Site URL `http://localhost:5173`, and add `http://localhost:5173/reset-password` as a redirect URL
   - Email templates (recommended): paste `supabase/templates/recovery.html` and `confirmation.html`

   `supabase/config.toml` holds the same values. `supabase config push` applies them, but it overwrites the project's current auth settings, so read it first.
5. **Run:** `npm run dev`, then open http://localhost:5173

Supabase's built-in email sender is limited to a few messages an hour. For dependable password resets, add your own SMTP provider under Auth settings.

## Deploy to Vercel

1. Push this folder to a GitHub repository (`.env.local` is already ignored).
2. In Vercel, import the repository. It is detected as Vite.
3. Add the two `VITE_` variables under Environment Variables and deploy.
4. In Supabase, change the Site URL to your Vercel address and add `https://YOUR-SITE/reset-password` as a redirect URL. Without this, email links point at localhost.
5. Create your own journal. If it is only for you, then turn off new sign-ups in Supabase Auth.

`vercel.json` sends a strict Content-Security-Policy that only allows connections to `*.supabase.co`. If you use a custom Supabase domain, add it to `connect-src`.

## How privacy works

- **The backend decides.** Row Level Security limits every read and write to the signed-in owner. Visitors have no table privileges at all.
- **The session is only in memory.** Nothing is written to localStorage, sessionStorage or cookies, so a reload always meets a locked book. Locking revokes the refresh token, discards the client and clears the entries.
- **One thing is kept on the device:** the name of your cover design, so the locked book looks like yours.
- **Fonts are bundled.** Opening the journal contacts only your site and your Supabase project.

Limits worth knowing:

- **This is not end-to-end encryption.** Entries are encrypted in transit and on Supabase's disks, but anyone with admin access to your Supabase project can read them.
- An access token that has already been issued stays technically valid until it expires. That is why the expiry should be 15 minutes. It exists only in the page's memory.
- Unsaved words are held in memory, never on disk, for the same privacy reasons. If the browser crashes during an outage, words since the last save are lost. You are warned before closing or locking.

## How the book works

- **Pagination** (`lib/pagination.ts`): the entry is laid out off-screen with the same styles as the page, and the browser's own line positions decide where each page ends. The stored text is one string; page breaks are never saved, so themes and fonts cannot alter it.
- **Writing** (`lib/editor.ts`): each page is an editable surface showing a slice of the entry. Edits apply to the whole text, pages are laid out again, and the caret goes back to its character, turning the page if needed.
- **Page turn** (`components/journal/PageFlip.tsx`): the leaf is cut into 13 hinged strips carrying the real pages, front and back, each lit by its own angle. CSS 3D keeps the text real and sharp, which is why there is no Three.js.
- **Saving** (`lib/journalStore.ts`): saves are debounced and strictly one at a time, with retry. Each row has a revision number, so if two devices edit one entry both versions are kept.

## Tests

```bash
npx playwright install chromium   # once
npm run verify                    # everything below, plus a production build
```

`verify` starts a throwaway local backend with the real migration, then runs the type check, unit tests, `test:security` (attacks the backend directly, as a visitor and as another user) and `test:e2e` (the whole app in a real browser, desktop and phone). To run parts by hand, start `npm run backend:test` in another terminal first. The tests never use the keys in `.env.local`.

The local backend is [tinbase](https://www.npmjs.com/package/tinbase), which runs real Postgres without Docker. It is a development dependency only and is never deployed. `supabase start` works too if you have Docker. `npm run backend` starts a local backend that keeps its data; use the URL and anon key it prints in `.env.local`.

## Known limits

- Selecting text with the mouse stops at the edge of a page. Copying a long entry is done page by page.
- The whole journal is loaded when you unlock, so search is instant and searches never leave the device. Tested with 1,000 entries (about 2,400 pages).
- Page numbers depend on font and screen size, as pages reflow.
- `scripts/textures.py` regenerates the leather, wood and paper. You only need it to change the materials.

## Layout

```
src/
  components/  journal/  auth/  settings/  archive/  ui/
  hooks/       auth, autosave, pagination, preferences, book size
  lib/         store, editor, pagination, themes, security, Supabase client
  pages/       JournalPage, ResetPasswordPage
supabase/      migrations, auth config, email templates
tests/         unit, security, e2e
```
