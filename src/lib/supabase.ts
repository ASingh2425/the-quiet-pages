import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;
let generation = 0;

/**
 * The session lives only inside this object, in memory. Nothing is written to
 * localStorage, sessionStorage or cookies, so a reload always meets a locked journal.
 */
export function supabase(): SupabaseClient {
  if (!url || !key) throw new Error('Supabase environment variables are missing.');
  client ??= createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: true,
      // Links from emails are handled explicitly; one must never unlock the journal by itself.
      detectSessionInUrl: false,
      flowType: 'implicit',
      storageKey: `quiet-pages-${generation}`,
    },
  });
  return client;
}

/** Revokes the refresh token, then drops the client and the session with it, even when offline. */
export async function discardSession(scope: 'local' | 'global' = 'local'): Promise<void> {
  const old = client;
  client = null;
  generation += 1;
  if (!old) return;
  void old.auth.stopAutoRefresh();
  try {
    await old.auth.signOut({ scope });
  } catch {
    // The token is gone from memory either way.
  }
}
