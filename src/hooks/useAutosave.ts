import { useEffect } from 'react';

/** Saves when the page is hidden or the connection returns, and warns before unsaved words are lost. */
export function useAutosave(active: boolean, hasUnsaved: () => boolean, flush: () => Promise<boolean>) {
  useEffect(() => {
    if (!active) return;
    const onHide = () => { if (document.visibilityState === 'hidden') void flush(); };
    const onOnline = () => { if (hasUnsaved()) void flush(); };
    const onLeave = (e: BeforeUnloadEvent) => { if (hasUnsaved()) { void flush(); e.preventDefault(); } };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('online', onOnline);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('beforeunload', onLeave);
    };
  }, [active, hasUnsaved, flush]);
}
