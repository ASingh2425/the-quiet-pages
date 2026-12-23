import type { AuthError } from '@supabase/supabase-js';

export const MIN_PASSWORD_LENGTH = 10;

const COMMON = ['password', '12345678', 'qwerty', 'letmein', 'journal', 'quietpages', 'iloveyou'];

/** Returns a reason the password is unsuitable, or null. Supabase enforces its own minimum as well. */
export function passwordProblem(password: string, email = ''): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters. A short phrase works well.`;
  if (password.length > 72) return 'Use 72 characters or fewer.';
  if (new Set(password).size < 5) return 'Use a wider mix of characters.';
  const plain = password.toLowerCase().replace(/[^a-z0-9]/g, '');
  const name = email.split('@')[0]?.toLowerCase() ?? '';
  if (name.length > 3 && plain.includes(name)) return 'Leave your email name out of the password.';
  if (COMMON.some((word) => plain.replace(word, '').length < 4)) return 'That password is easy to guess. Try a longer phrase.';
  return null;
}

/** Explains an auth failure without revealing whether an account exists. */
export function authMessage(error: Pick<AuthError, 'message' | 'code' | 'status' | 'name'>): string {
  if (error.name === 'AuthRetryableFetchError' || /fetch|network/i.test(error.message)) {
    return 'The journal can’t be reached. Check your connection and try again.';
  }
  switch (error.code) {
    case 'invalid_credentials': return 'That email and password don’t match.';
    case 'email_not_confirmed': return 'Confirm your email first. The link is in your inbox.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit': return 'Too many attempts. Wait a few minutes, then try again.';
    case 'signup_disabled': return 'New journals can’t be created here.';
    case 'same_password': return 'Choose a password you haven’t used before.';
    case 'otp_expired': return 'This link has expired. Ask for a new one.';
    case 'user_already_exists':
    case 'email_exists': return 'That account can’t be created. If you already have a journal, unlock it instead.';
    case 'weak_password': return 'That password is too weak. Try a longer phrase.';
  }
  if (error.status === 429) return 'Too many attempts. Wait a few minutes, then try again.';
  return 'That didn’t work. Try again.';
}

export interface EmailLink {
  kind: 'recovery' | 'confirmed' | 'error';
  tokenHash?: string;
  accessToken?: string;
  refreshToken?: string;
}

/** Reads a link from an auth email, then removes its tokens from the address bar and history. */
export function takeEmailLink(location: Location, history: History): EmailLink | null {
  const query = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.slice(1));
  const get = (name: string) => hash.get(name) ?? query.get(name) ?? undefined;
  const isAuthLink = ['access_token', 'token_hash', 'error_code', 'error'].some((name) => get(name));
  if (!isAuthLink) return null;
  history.replaceState(null, '', location.pathname);
  if (get('error') || get('error_code')) return { kind: 'error' };
  if (get('type') === 'recovery') {
    return { kind: 'recovery', tokenHash: get('token_hash'), accessToken: get('access_token'), refreshToken: get('refresh_token') };
  }
  return { kind: 'confirmed' };
}

/** The one thing kept on the device: which cover to draw on the locked book. It holds no journal content. */
const COVER_KEY = 'quiet-pages.cover';
export function rememberCover(cover: string): void {
  try { localStorage.setItem(COVER_KEY, cover); } catch { /* private browsing */ }
}
export function recallCover(): string | null {
  try { return localStorage.getItem(COVER_KEY); } catch { return null; }
}
