import { type CSSProperties, type FormEvent, useState } from 'react';
import { checkPasswords, PasswordFields } from '@/components/auth/PasswordSetup';
import { Button } from '@/components/ui/primitives';
import { completeReset } from '@/hooks/useAuth';
import type { EmailLink } from '@/lib/security';
import { themeVariables } from '@/lib/themes';
import { DEFAULT_PREFERENCES } from '@/types/journal';

export function ResetPasswordPage({ link, onDone }: { link: EmailLink | null; onDone: (notice: string | null) => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = link?.kind === 'recovery';
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = checkPasswords(password, confirm);
    if (problem || !link) { setError(problem); return; }
    setBusy(true); setError(null);
    const result = await completeReset(link, password);
    setBusy(false);
    if (result.ok) onDone('Your password has been changed. Use the new one to unlock your journal.');
    else setError(result.message);
  };
  return (
    <main className="desk" style={themeVariables(DEFAULT_PREFERENCES) as CSSProperties}>
      <div className="lamp" aria-hidden="true" />
      <form className="card lock-card centred" onSubmit={submit}>
        <h1 className="card-title">{valid ? 'Choose a new password' : 'This link no longer works'}</h1>
        <p className="card-text">{valid ? 'Your journal will be signed out everywhere, and the old password will stop working.' : 'Reset links can be used once and expire after an hour. Ask for a new one from the lock screen.'}</p>
        {valid && <PasswordFields label="New password" value={password} confirm={confirm} onValue={setPassword} onConfirm={setConfirm} />}
        {error && <p className="form-error" role="alert">{error}</p>}
        {valid && <Button type="submit" disabled={busy}>{busy ? 'Saving' : 'Save new password'}</Button>}
        <div className="card-links"><button type="button" className="text-button" onClick={() => onDone(null)}>Back to the lock</button></div>
      </form>
    </main>
  );
}
