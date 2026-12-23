import { MotionConfig } from 'framer-motion';
import { useState } from 'react';
import { TipProvider } from '@/components/ui/primitives';
import { type EmailLink, takeEmailLink } from '@/lib/security';
import { isConfigured } from '@/lib/supabase';
import { JournalPage } from '@/pages/JournalPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';

/** Read once, before anything renders, so tokens leave the address bar immediately. */
const arrival: EmailLink | null = takeEmailLink(window.location, window.history);
const isReset = window.location.pathname === '/reset-password' || arrival?.kind === 'recovery';

export function App() {
  const [resetting, setResetting] = useState(isReset);
  const [notice, setNotice] = useState<string | null>(
    arrival?.kind === 'confirmed' ? 'Your email is confirmed. Unlock your journal with your password.'
      : arrival?.kind === 'error' ? 'That link has expired or was already used.' : null,
  );
  if (!isConfigured) {
    return (
      <main className="desk"><div className="card lock-card centred"><h1 className="card-title">Almost ready</h1>
        <p className="card-text">Copy .env.example to .env.local and add your Supabase URL and publishable key, then restart. The README has the steps.</p></div></main>
    );
  }
  return (
    <MotionConfig reducedMotion="user">
      <TipProvider delayDuration={500}>
        {resetting
          ? <ResetPasswordPage link={arrival} onDone={(text) => { window.history.replaceState(null, '', '/'); setNotice(text); setResetting(false); }} />
          : <JournalPage notice={notice} />}
      </TipProvider>
    </MotionConfig>
  );
}
