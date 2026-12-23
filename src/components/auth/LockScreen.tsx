import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/primitives';
import { checkPasswords, PasswordFields } from './PasswordSetup';

type Mode = 'unlock' | 'create' | 'forgot';
type Result = { ok: true } | { ok: false; message: string };
interface Props {
  firstVisit: boolean;
  notice: string | null;
  onUnlock: (email: string, password: string) => Promise<Result>;
  onCreate: (email: string, password: string) => Promise<Result>;
  onForgot: (email: string) => Promise<Result>;
}

/** The library card beside the locked book. */
export function LockScreen({ firstVisit, notice, onUnlock, onCreate, onForgot }: Props) {
  const [mode, setMode] = useState<Mode>(firstVisit ? 'create' : 'unlock');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(notice);

  const change = (next: Mode) => { setMode(next); setError(null); setMessage(null); setPassword(''); setConfirm(''); };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const address = email.trim();
    if (mode === 'create') { const problem = checkPasswords(password, confirm, address); if (problem) { setError(problem); return; } }
    setBusy(true);
    setMessage(null);
    const result = await (mode === 'unlock' ? onUnlock(address, password) : mode === 'create' ? onCreate(address, password) : onForgot(address));
    setBusy(false);
    setPassword(''); setConfirm('');
    if (!result.ok) { setError(result.message); return; }
    if (mode === 'create') { change('unlock'); setMessage(`Your journal is ready. If a confirmation email arrives at ${address}, open its link first.`); }
    if (mode === 'forgot') { change('unlock'); setMessage('If a journal exists for that address, a link to choose a new password is on its way.'); }
  };

  const text = {
    unlock: { title: 'This journal is locked', body: 'Enter your password to open it.', button: 'Unlock', busy: 'Unlocking' },
    create: { title: 'A journal of your own', body: 'Choose a password. You will need it every time you open the book.', button: 'Create my journal', busy: 'Creating' },
    forgot: { title: 'Forgotten your password?', body: 'We will email you a link to choose a new one. Your entries stay as they are.', button: 'Email me a link', busy: 'Sending' },
  }[mode];

  return (
    <form className="card lock-card" onSubmit={submit} aria-labelledby="lock-title">
      <h1 id="lock-title" className="card-title">{text.title}</h1>
      <p className="card-text">{text.body}</p>
      {message && <p className="form-message" role="status">{message}</p>}
      <label className="form-field">Email<input type="email" name="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      {mode === 'unlock' && <label className="form-field">Password<input type="password" name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>}
      {mode === 'create' && <PasswordFields value={password} confirm={confirm} onValue={setPassword} onConfirm={setConfirm} />}
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? text.busy : text.button}</Button>
      <div className="card-links">
        {mode !== 'unlock' && <button type="button" className="text-button" onClick={() => change('unlock')}>{mode === 'create' ? 'I already have a journal' : 'Back to the lock'}</button>}
        {mode === 'unlock' && <><button type="button" className="text-button" onClick={() => change('forgot')}>Forgotten password</button><button type="button" className="text-button" onClick={() => change('create')}>Create a journal</button></>}
      </div>
    </form>
  );
}
