import { useState } from 'react';
import { MIN_PASSWORD_LENGTH, passwordProblem } from '@/lib/security';

/** Password and confirmation, used when creating a journal and when resetting. */
export function PasswordFields({ value, confirm, onValue, onConfirm, label = 'Password' }: { value: string; confirm: string; onValue: (v: string) => void; onConfirm: (v: string) => void; label?: string }) {
  const [shown, setShown] = useState(false);
  const type = shown ? 'text' : 'password';
  return (
    <>
      <label className="form-field">{label}<input type={type} autoComplete="new-password" required value={value} aria-describedby="password-hint" onChange={(e) => onValue(e.target.value)} /></label>
      <label className="form-field">Type it again<input type={type} autoComplete="new-password" required value={confirm} onChange={(e) => onConfirm(e.target.value)} /></label>
      <p id="password-hint" className="hint">At least {MIN_PASSWORD_LENGTH} characters. A short phrase is easier to remember. <button type="button" className="text-button" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'} password</button></p>
    </>
  );
}

export function checkPasswords(value: string, confirm: string, email = ''): string | null {
  return passwordProblem(value, email) ?? (value === confirm ? null : 'The two passwords don’t match.');
}
