import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import { authMessage, type EmailLink } from '@/lib/security';
import { discardSession, supabase } from '@/lib/supabase';

export interface Owner { id: string; email: string }
type Result = { ok: true } | { ok: false; message: string };
const failed = (e: unknown): Result => ({ ok: false, message: authMessage(e as Parameters<typeof authMessage>[0]) });

/** The signed-in owner. State is in memory only, so a reload always starts locked. */
export function useAuth() {
  const [owner, setOwner] = useState<Owner | null>(null);
  /** The session ended on its own (revoked or expired) while the journal was open. */
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (!owner) return;
    const { data } = supabase().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setExpired(true);
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') setExpired(false);
    });
    // The client can stay quiet for a minute after the server refuses to renew a session, so ask it directly.
    // Being offline is not the same thing: the session may still be good once the connection returns.
    const watch = setInterval(async () => {
      const { data: now, error } = await supabase().auth.getSession();
      if (!now.session && !(error && isAuthRetryableFetchError(error))) setExpired(true);
    }, 5000);
    return () => { clearInterval(watch); data.subscription.unsubscribe(); };
  }, [owner]);

  /** Checks the password with Supabase, then runs `prepare` before the journal counts as unlocked. */
  const unlock = useCallback(async (email: string, password: string, prepare: (owner: Owner) => Promise<void>): Promise<Result> => {
    const { data, error } = await supabase().auth.signInWithPassword({ email, password });
    if (error) return failed(error);
    const next = { id: data.user.id, email: data.user.email ?? email };
    try { await prepare(next); } catch (e) {
      await discardSession();
      return failed(e);
    }
    setExpired(false);
    setOwner(next);
    return { ok: true };
  }, []);

  const resume = useCallback(async (password: string): Promise<Result> => {
    if (!owner) return { ok: false, message: 'The journal is locked.' };
    const { data, error } = await supabase().auth.signInWithPassword({ email: owner.email, password });
    if (error) return failed(error);
    if (data.user.id !== owner.id) return { ok: false, message: 'That is a different journal.' };
    setExpired(false);
    return { ok: true };
  }, [owner]);

  const create = useCallback(async (email: string, password: string): Promise<Result> => {
    const { data, error } = await supabase().auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    if (error) return failed(error);
    // Always return to the lock: a new journal is opened with its password like any other.
    if (data.session) await discardSession();
    return { ok: true };
  }, []);

  const requestReset = useCallback(async (email: string): Promise<Result> => {
    const { error } = await supabase().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    return error ? failed(error) : { ok: true };
  }, []);

  const lock = useCallback(async () => {
    setOwner(null);
    setExpired(false);
    await discardSession();
  }, []);

  return { owner, expired, unlock, resume, create, requestReset, lock };
}

/** Uses a recovery link once: set the new password, then sign out everywhere. */
export async function completeReset(link: EmailLink, password: string): Promise<Result> {
  const auth = supabase().auth;
  const { data: current } = await auth.getSession();
  if (!current.session) {
    const { error } = link.tokenHash
      ? await auth.verifyOtp({ token_hash: link.tokenHash, type: 'recovery' })
      : await auth.setSession({ access_token: link.accessToken ?? '', refresh_token: link.refreshToken ?? '' });
    if (error) return { ok: false, message: 'This link has expired or was already used. Ask for a new one from the lock screen.' };
  }
  const { error } = await auth.updateUser({ password });
  if (error) return failed(error);
  await discardSession('global');
  return { ok: true };
}
