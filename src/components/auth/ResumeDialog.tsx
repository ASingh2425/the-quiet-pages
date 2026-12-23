import { type FormEvent, useState } from 'react';
import { Button, Confirm } from '@/components/ui/primitives';

/** Shown if the session ends while there are unsaved words, so they can still be saved. */
export function ResumeDialog({ onResume, onLock }: { onResume: (password: string) => Promise<string | null>; onLock: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => { e.preventDefault(); setError(await onResume(password)); setPassword(''); };
  return (
    <Confirm open title="Your session has ended" body="Some words are not saved yet. Enter your password to save them and carry on.">
      <form className="resume-form" onSubmit={submit}>
        <label className="form-field">Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="confirm-actions"><Button type="submit">Save and carry on</Button><Button variant="danger" onClick={onLock}>Lock and lose them</Button></div>
      </form>
    </Confirm>
  );
}
