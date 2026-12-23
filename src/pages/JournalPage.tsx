import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BookX, CalendarDays, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Feather, List, Lock, Search, SwatchBook } from 'lucide-react';
import { type CSSProperties, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { type ArchiveView, JournalArchive } from '@/components/archive/JournalArchive';
import { LockScreen } from '@/components/auth/LockScreen';
import { ResumeDialog } from '@/components/auth/ResumeDialog';
import { type BookHandle, type BookPhase, type BookPlace, JournalBook } from '@/components/journal/JournalBook';
import { CustomisationStudio } from '@/components/settings/CustomisationStudio';
import { Button, Confirm, Tip } from '@/components/ui/primitives';
import { useAuth } from '@/hooks/useAuth';
import { useAutosave } from '@/hooks/useAutosave';
import { useBookLayout } from '@/hooks/useBookLayout';
import { useJournalPreferences } from '@/hooks/useJournalPreferences';
import { toISODate } from '@/lib/dates';
import { entriesApi, loadPreferences } from '@/lib/journalApi';
import { isBlank, type JournalSnapshot, JournalStore } from '@/lib/journalStore';
import { recallCover } from '@/lib/security';
import { COVERS, themeVariables } from '@/lib/themes';
import type { CoverTheme, JournalEntry, SaveState } from '@/types/journal';

const EMPTY: JournalSnapshot = { entries: [], saveState: 'idle', notice: null };
const NOOP = () => () => {};
const START: BookPlace = { entryId: null, atStart: true, atEnd: false, hasPrevious: false, hasNext: false, label: 'Title page' };
const SAVE_TEXT: Record<SaveState, string> = { idle: '', pending: 'Saving', saving: 'Saving', saved: 'Saved', error: 'Not saved. Trying again' };

export function JournalPage({ notice }: { notice: string | null }) {
  const auth = useAuth();
  const prefs = useJournalPreferences(auth.owner?.id ?? null);
  const reduced = useReducedMotion();
  const [store, setStore] = useState<JournalStore | null>(null);
  const journal = useSyncExternalStore(store?.subscribe ?? NOOP, store?.getSnapshot ?? (() => EMPTY));
  const [phase, setPhase] = useState<BookPhase>('locked');
  const [archive, setArchive] = useState<ArchiveView | null>(null);
  const [studio, setStudio] = useState(false);
  const [doomed, setDoomed] = useState<JournalEntry | null>(null);
  const [deleteError, setDeleteError] = useState(false);
  const [leaving, setLeaving] = useState<null | 'saving' | 'stuck'>(null);
  const [place, setPlace] = useState<BookPlace>(START);
  const [pages, setPages] = useState<Map<string, number>>(new Map());
  const [remembered] = useState(() => recallCover());
  const [cardKey, setCardKey] = useState(0);
  const book = useRef<BookHandle>(null);
  const layout = useBookLayout(studio && phase === 'open');
  const single = layout.mode === 'single';

  const hasUnsaved = useCallback(() => Boolean(store?.hasUnsaved) || prefs.hasUnsaved(), [store, prefs]);
  const flush = useCallback(async () => {
    const [words, look] = await Promise.all([store?.flush() ?? true, prefs.flush()]);
    return words && look;
  }, [store, prefs]);
  useAutosave(store !== null, hasUnsaved, flush);

  // ---- unlocking
  const unlock = (email: string, password: string) => auth.unlock(email, password, async () => {
    const next = new JournalStore(entriesApi);
    const [, look] = await Promise.all([next.load(), loadPreferences()]);
    prefs.load(look);
    setStore(next);
    setPhase('closed');
  });

  // ---- locking
  const finishLock = useCallback(() => {
    store?.destroy();
    setStore(null);
    setPhase('locked');
    setLeaving(null); setArchive(null); setStudio(false); setDoomed(null);
    setPlace(START); setPages(new Map());
    prefs.reset();
    setCardKey((k) => k + 1);
    void auth.lock();
  }, [store, prefs, auth]);

  const animateClose = useRef(false);
  const lock = async (animated: boolean) => {
    if (!store || leaving === 'saving') return;
    (document.activeElement as HTMLElement | null)?.blur();
    animateClose.current = animated && phase === 'open';
    setArchive(null); setStudio(false);
    if (hasUnsaved()) {
      setLeaving('saving');
      const saved = await Promise.race([flush(), new Promise<false>((r) => setTimeout(() => r(false), 10_000))]);
      if (!saved && store.hasUnsaved) { setLeaving('stuck'); return; }
    }
    setLeaving(null);
    if (animateClose.current) setPhase('closing'); else finishLock();
  };
  const onPhase = useCallback((next: BookPhase) => { if (next === 'closed') finishLock(); else setPhase(next); }, [finishLock]);

  // A session that ends by itself locks the book, unless words would be lost.
  const { expired } = auth;
  useEffect(() => { if (expired && store && !store.hasUnsaved) finishLock(); }, [expired, store, finishLock]);

  // The browser may restore a whole page from its back/forward cache; that must not skip the lock.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) window.location.reload(); };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  const askDelete = useCallback((entry: JournalEntry) => { setDeleteError(false); setDoomed(entry); }, []);
  const confirmDelete = async () => {
    if (!doomed || !store) return;
    try {
      await store.remove(doomed.id);
      book.current?.leave(doomed.id);
      setDoomed(null);
    } catch { setDeleteError(true); }
  };

  const locked = phase === 'locked';
  const preferences = locked && remembered && remembered in COVERS && prefs.preferences.cover_theme === 'classic-brown'
    ? { ...prefs.preferences, cover_theme: (recallCover() ?? remembered) as CoverTheme } : prefs.preferences;
  const open = phase === 'open';
  const saveState: SaveState = prefs.failed && journal.saveState !== 'saving' ? 'error' : journal.saveState;

  const drawer = studio && open && !single ? Math.min(400, window.innerWidth * 0.42) : 0;
  const stage = locked
    ? single ? { scale: 0.5, x: 0, y: -window.innerHeight * 0.25 } : { scale: layout.scale * 0.8, x: -Math.min(230, window.innerWidth * 0.18), y: 0 }
    : phase === 'closed' ? { scale: layout.scale * (single ? 0.82 : 0.86), x: 0, y: 0 }
      : { scale: layout.scale, x: -drawer / 2, y: single ? (studio ? -window.innerHeight * 0.25 + 20 : window.innerHeight < 460 ? -20 : -30) : -4 };

  const tool = (label: string, icon: React.ReactNode, onClick: () => void, extra = '') => (
    <Tip label={label}><button type="button" className={`tool ${extra}`} aria-label={label} onClick={onClick}>{icon}<span>{label}</span></button></Tip>
  );
  const icon = { size: 18, strokeWidth: 1.4 };

  return (
    <main className="desk" style={themeVariables(preferences) as CSSProperties} data-phase={phase} data-interior={preferences.interior_theme}>
      <div className="lamp" aria-hidden="true" />
      <motion.div className="stage" initial={false} animate={stage} transition={{ duration: reduced ? 0 : 1.05, ease: [0.45, 0.05, 0.2, 1] }} inert={leaving === 'saving'}>
        <JournalBook ref={book} phase={phase} onPhase={onPhase} store={store} entries={journal.entries} preferences={preferences} layout={layout}
          onClose={() => void lock(true)} onDelete={askDelete} onContents={() => setArchive('contents')} onPlace={setPlace} onPageNumbers={setPages} />
      </motion.div>

      <AnimatePresence>
        {locked && (
          <motion.div key={cardKey} className="card-place" initial={{ opacity: 0, y: reduced ? 0 : 24, rotate: 0 }} animate={{ opacity: 1, y: 0, rotate: single ? 0 : 1.1 }} exit={{ opacity: 0, x: single ? 0 : 160, y: single ? 160 : 0 }} transition={{ duration: 0.5, ease: 'easeOut' }}>
            <LockScreen firstVisit={!remembered && cardKey === 0 && !notice} notice={notice} onUnlock={unlock} onCreate={auth.create} onForgot={auth.requestReset} />
          </motion.div>
        )}
        {phase === 'closed' && <motion.p key="hint" className="open-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.5 }}>Open the cover to begin</motion.p>}
      </AnimatePresence>

      {open && (
        <>
          <nav className="toolbar" aria-label="Journal" style={drawer ? { right: drawer } : undefined}>
            {tool('New entry', <Feather {...icon} />, () => book.current?.newEntry())}
            {tool('Contents', <List {...icon} />, () => setArchive('contents'))}
            {tool('Calendar', <CalendarDays {...icon} />, () => setArchive('calendar'))}
            {tool('Search', <Search {...icon} />, () => setArchive('search'), 'wide-only')}
            {tool('Customise', <SwatchBook {...icon} />, () => setStudio((s) => !s))}
            <span className="toolbar-gap" />
            {tool('Close book', <BookX {...icon} />, () => void lock(true), 'wide-only')}
            {tool('Lock', <Lock {...icon} />, () => void lock(false))}
          </nav>
          {!(single && studio) && (
            <div className="page-controls" style={{ marginLeft: -drawer }}>
              <button type="button" aria-label="Previous entry" disabled={!place.hasPrevious} onClick={() => book.current?.stepEntry(-1)}><ChevronFirst {...icon} /></button>
              <button type="button" aria-label="Previous page" disabled={place.atStart} onClick={() => book.current?.step(-1)}><ChevronLeft {...icon} /></button>
              <span className="page-label" aria-live="polite">{place.label}</span>
              <button type="button" aria-label="Next page" disabled={place.atEnd} onClick={() => book.current?.step(1)}><ChevronRight {...icon} /></button>
              <button type="button" aria-label="Next entry" disabled={!place.hasNext} onClick={() => book.current?.stepEntry(1)}><ChevronLast {...icon} /></button>
            </div>
          )}
        </>
      )}
      {store && (open || phase === 'closing') && (
        <div className={`save-state is-${saveState}`} role="status">
          <span>{SAVE_TEXT[saveState]}</span>
          {saveState === 'error' && <button type="button" onClick={() => void flush()}>Save now</button>}
        </div>
      )}
      {journal.notice && <div className="card notice" role="alert"><p>{journal.notice}</p><Button variant="line" onClick={store?.clearNotice}>Understood</Button></div>}

      <JournalArchive view={open ? archive : null} entries={journal.entries} pages={pages} onClose={() => setArchive(null)} onDelete={askDelete}
        onOpen={(id) => { setArchive(null); book.current?.openEntry(id); }} onNew={(date) => { setArchive(null); book.current?.newEntry(date || toISODate(new Date())); }} />
      <CustomisationStudio open={open && studio} onClose={() => setStudio(false)} preferences={prefs.preferences} onChange={prefs.update} failed={prefs.failed} />

      <Confirm open={doomed !== null} title={doomed && isBlank(doomed) ? 'Remove this blank entry?' : `Delete “${doomed?.title || 'Untitled'}”?`} body={deleteError ? 'It couldn’t be deleted. Check your connection and try again.' : 'Its pages will be removed from your journal for good. This can’t be undone.'}>
        <Button variant="line" onClick={() => setDoomed(null)}>Keep it</Button>
        <Button variant="danger" onClick={() => void confirmDelete()}>Delete entry</Button>
      </Confirm>
      <Confirm open={leaving === 'stuck'} title="Some words aren’t saved yet" body="The journal can’t be reached. If you lock it now, anything written since the last save will be lost.">
        <Button variant="line" onClick={() => setLeaving(null)}>Keep it open</Button>
        <Button onClick={() => void lock(animateClose.current)}>Try again</Button>
        <Button variant="danger" onClick={finishLock}>Lock anyway</Button>
      </Confirm>
      {expired && store?.hasUnsaved && (
        <ResumeDialog onLock={finishLock} onResume={async (password) => { const r = await auth.resume(password); if (!r.ok) return r.message; await flush(); return null; }} />
      )}
    </main>
  );
}
