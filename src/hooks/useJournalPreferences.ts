import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { savePreferences } from '@/lib/journalApi';
import { rememberCover } from '@/lib/security';
import { DEFAULT_PREFERENCES, type JournalPreferences } from '@/types/journal';

/** Appearance settings: applied at once, saved to the owner's row shortly after. */
export function useJournalPreferences(ownerId: string | null) {
  const [preferences, setPreferences] = useState<JournalPreferences>(DEFAULT_PREFERENCES);
  const [failed, setFailed] = useState(false);
  const latest = useRef(preferences);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const owner = useRef(ownerId);
  owner.current = ownerId;

  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    if (!dirty.current || !owner.current) return true;
    const sent = latest.current;
    try {
      await savePreferences(owner.current, sent);
      if (latest.current === sent) dirty.current = false;
      setFailed(false);
      return true;
    } catch {
      setFailed(true);
      if (owner.current) timer.current = setTimeout(() => void flush(), 8000);
      return false;
    }
  }, []);

  const load = useCallback((loaded: JournalPreferences | null) => {
    latest.current = loaded ?? DEFAULT_PREFERENCES;
    dirty.current = false;
    rememberCover(latest.current.cover_theme);
    setPreferences(latest.current);
    setFailed(false);
  }, []);

  const update = useCallback((patch: Partial<JournalPreferences>) => {
    latest.current = { ...latest.current, ...patch };
    dirty.current = true;
    if (patch.cover_theme) rememberCover(patch.cover_theme);
    setPreferences(latest.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 700);
  }, [flush]);

  const reset = useCallback(() => { clearTimeout(timer.current); dirty.current = false; latest.current = DEFAULT_PREFERENCES; setPreferences(DEFAULT_PREFERENCES); setFailed(false); }, []);
  const hasUnsaved = useCallback(() => dirty.current, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return useMemo(() => ({ preferences, failed, load, update, flush, reset, hasUnsaved }), [preferences, failed, load, update, flush, reset, hasUnsaved]);
}
