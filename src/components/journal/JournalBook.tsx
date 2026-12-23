import { animate, type MotionValue, motionValue, useReducedMotion } from 'framer-motion';
import { type PointerEvent, type ReactNode, type Ref, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { BookLayout } from '@/hooks/useBookLayout';
import { type PageRef, typeSetting, usePagination } from '@/hooks/usePagination';
import { toISODate } from '@/lib/dates';
import { Editor } from '@/lib/editor';
import type { JournalStore } from '@/lib/journalStore';
import type { JournalEntry, JournalPreferences } from '@/types/journal';
import { EntryHeader } from './EntryHeader';
import { JournalCover } from './JournalCover';
import { JournalPage } from './JournalPage';
import { PageFlip } from './PageFlip';
import { TitlePage } from './TitlePage';
import { StillText, WritingSurface } from './WritingSurface';

export type BookPhase = 'locked' | 'closed' | 'opening' | 'open' | 'closing';

export interface BookHandle {
  openEntry(id: string): void;
  newEntry(date?: string): void;
  step(direction: 1 | -1): void;
  stepEntry(direction: 1 | -1): void;
  leave(id: string): void;
}
export interface BookPlace { entryId: string | null; atStart: boolean; atEnd: boolean; hasPrevious: boolean; hasNext: boolean; label: string }

interface Props {
  ref: Ref<BookHandle>;
  phase: BookPhase;
  onPhase: (phase: BookPhase) => void;
  store: JournalStore | null;
  entries: JournalEntry[];
  preferences: JournalPreferences;
  layout: BookLayout;
  onClose: () => void;
  onDelete: (entry: JournalEntry) => void;
  onContents: () => void;
  onPlace: (place: BookPlace) => void;
  onPageNumbers: (pages: Map<string, number>) => void;
}

type Anchor = { kind: 'title' | 'end' } | { kind: 'entry'; entryId: string; index: number };
interface Flip {
  id: number;
  front: PageRef;
  back: PageRef;
  still?: { side: 'left' | 'right'; ref: PageRef };
  progress: MotionValue<number>;
  /** Where the leaf comes to rest when the turn completes. */
  end: 0 | 1;
  origin: Anchor;
}

const NONE: JournalEntry[] = [];
const anchorOf = (ref: PageRef | undefined): Anchor => (ref?.kind === 'entry' ? ref : { kind: ref?.kind === 'title' ? 'title' : 'end' });
const samePage = (a: PageRef, b: PageRef) => a.kind === b.kind && (a.kind !== 'entry' || (b.kind === 'entry' && a.entryId === b.entryId && a.index === b.index));

export function JournalBook(props: Props) {
  const { ref, phase, onPhase, store, preferences, layout, onClose, onDelete, onContents, onPlace, onPageNumbers } = props;
  const entries = store ? props.entries : NONE;
  const reduced = useReducedMotion() ?? false;
  const single = layout.mode === 'single';
  const { pageW, pageH } = layout;
  const setting = typeSetting(preferences, layout);

  const [anchor, setAnchor] = useState<Anchor>({ kind: 'title' });
  const [flip, setFlip] = useState<Flip | null>(null);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const flipId = useRef(0);
  const opened = useRef(motionValue(0)).current;

  const { flat, firstPage, layoutOf } = usePagination(entries, setting, anchor.kind === 'entry' ? anchor.entryId : null);

  // ---- where the book is open
  const lastIndex = useRef(0);
  const indexOf = (a: Anchor): number => {
    if (a.kind === 'title') return 0;
    if (a.kind !== 'entry') return flat.findIndex((r) => r.kind === 'end');
    const first = firstPage.get(a.entryId);
    if (first === undefined) return Math.min(lastIndex.current, flat.length - 1);
    return first + Math.min(a.index, (layoutOf(a.entryId)?.pages.length ?? 1) - 1);
  };
  const index = indexOf(anchor);
  lastIndex.current = index;
  const spread = Math.ceil(index / 2);
  const leftOf = (s: number): PageRef => (s === 0 ? { kind: 'flyleaf' } : flat[2 * s - 1] ?? { kind: 'blank' });
  const rightOf = (s: number): PageRef => flat[2 * s] ?? { kind: 'blank' };
  const lastSpread = Math.ceil((flat.length - 1) / 2);
  const atEnd = single ? index >= flat.findIndex((r) => r.kind === 'end') : spread >= lastSpread;

  // ---- turning
  const settle = (f: Flip, complete: boolean) => {
    if (!complete) setAnchor(f.origin);
    setFlip((now) => (now?.id === f.id ? null : now));
  };
  const run = (f: Flip, complete = true, quick = false) => {
    const target = complete ? f.end : 1 - f.end;
    const left = Math.abs(target - f.progress.get());
    animate(f.progress, target, {
      duration: Math.max(0.22, (quick ? 0.62 : 1.02) * Math.sqrt(left)),
      ease: left > 0.9 ? [0.42, 0.02, 0.3, 1] : [0.25, 0.6, 0.35, 1],
      onComplete: () => settle(f, complete),
    });
  };
  /** Opens the book at a page. The new pages are live underneath at once, so writing never waits for paper. */
  const turnTo = (target: number, options: { drag?: boolean; quick?: boolean } = {}): Flip | null => {
    const to = Math.min(Math.max(0, target), flat.length - 1);
    const next = anchorOf(flat[to]);
    const toSpread = Math.ceil(to / 2);
    const forward = single ? to > index : toSpread > spread;
    const still = single ? to === index : toSpread === spread;
    setAnchor(next);
    if (still || phase !== 'open') return null;
    if (reduced && !options.drag) { setFlip(null); return null; }
    const f: Flip = {
      id: ++flipId.current,
      end: forward ? 1 : 0,
      progress: motionValue(forward ? 0 : 1),
      origin: anchor,
      ...(single
        ? forward
          ? { front: flat[index]!, back: { kind: 'blank' as const } }
          : { front: flat[to]!, back: { kind: 'blank' as const }, still: { side: 'right' as const, ref: flat[index]! } }
        : forward
          ? { front: rightOf(spread), back: leftOf(toSpread), still: { side: 'left' as const, ref: leftOf(spread) } }
          : { front: rightOf(toSpread), back: leftOf(spread), still: { side: 'right' as const, ref: rightOf(spread) } }),
    };
    setFlip(f);
    if (!options.drag) run(f, true, options.quick);
    return f;
  };
  const step = (direction: 1 | -1, options?: { drag?: boolean }) => {
    if (direction < 0 && index === 0) { if (!options?.drag) onClose(); return null; }
    if (direction > 0 && atEnd) return null;
    return turnTo(single ? index + direction : direction > 0 ? 2 * spread + 1 : Math.max(0, 2 * (spread - 1) - (spread === 1 ? 0 : 1)), options);
  };

  // ---- writing
  const live = useRef({ entries, layoutOf, turnTo, indexOf, firstPage, store });
  live.current = { entries, layoutOf, turnTo, indexOf, firstPage, store };
  const titleWanted = useRef<string | null>(null);
  const editor = useMemo(() => new Editor({
    body: (id) => live.current.store?.find(id)?.body,
    setBody: (id, body) => live.current.store?.edit(id, { body }),
    redraw,
    pages: (id) => live.current.layoutOf(id)?.pages,
    show: (id, page) => { live.current.turnTo((live.current.firstPage.get(id) ?? 0) + page, { quick: true }); },
    focusTitle: (id) => { titleWanted.current = id; redraw(); },
  }), []);
  useEffect(() => { if (!store) { editor.forget(); setAnchor({ kind: 'title' }); setFlip(null); opened.set(0); } }, [store, editor, opened]);
  useLayoutEffect(() => {
    editor.settle();
    if (titleWanted.current) {
      const el = document.querySelector<HTMLTextAreaElement>(`[data-title-for="${titleWanted.current}"]`);
      if (el) { el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); titleWanted.current = null; }
    }
  });

  // ---- what the rest of the app can ask of the book
  const entryIndex = anchor.kind === 'entry' ? entries.findIndex((e) => e.id === anchor.entryId) : anchor.kind === 'title' ? -1 : entries.length;
  const openEntry = (id: string) => { const first = firstPage.get(id); if (first !== undefined) turnTo(first); };
  const stepEntry = (d: 1 | -1) => {
    const next = entries[entryIndex + d];
    if (next) openEntry(next.id);
    else turnTo(d < 0 ? 0 : flat.length - 1);
  };
  const [wanted, setWanted] = useState<string | null>(null);
  const newEntry = (date = toISODate(new Date())) => {
    const entry = store?.create(date);
    if (entry) { titleWanted.current = entry.id; setWanted(entry.id); }
  };
  // The new entry has to be laid out before the book can turn to it.
  useLayoutEffect(() => {
    if (wanted && firstPage.has(wanted)) { setWanted(null); openEntry(wanted); }
  });
  useImperativeHandle(ref, () => ({ openEntry, newEntry, step: (d) => { step(d); }, stepEntry, leave: (id) => { if (anchor.kind === 'entry' && anchor.entryId === id) setAnchor(entries[entryIndex - 1] ? { kind: 'entry', entryId: entries[entryIndex - 1]!.id, index: 0 } : { kind: 'title' }); } }));

  const place: BookPlace = {
    entryId: anchor.kind === 'entry' ? anchor.entryId : null,
    atStart: index === 0,
    atEnd,
    hasPrevious: entryIndex > 0 || (entryIndex === 0 && index > 0),
    hasNext: entryIndex < entries.length - 1,
    label: index === 0 ? 'Title page' : single ? `Page ${index}` : `Pages ${2 * spread - 1} and ${2 * spread}`,
  };
  const placeKey = JSON.stringify(place);
  useEffect(() => onPlace(JSON.parse(placeKey) as BookPlace), [placeKey, onPlace]);
  useEffect(() => onPageNumbers(firstPage), [firstPage, onPageNumbers]);

  // ---- opening and closing
  useEffect(() => {
    if (phase === 'opening') {
      const done = () => {
        onPhase('open');
        if (reduced) return;
        // The blank flyleaf follows the cover over, uncovering the title page.
        const f: Flip = { id: ++flipId.current, end: 1, progress: motionValue(0), origin: { kind: 'title' }, front: { kind: 'blank' }, back: { kind: 'flyleaf' }, still: single ? undefined : { side: 'left', ref: { kind: 'endpaper' } } };
        setFlip(f);
        run(f);
      };
      if (reduced) { opened.set(1); done(); return; }
      const c = animate(opened, 1, { duration: 1.55, ease: 'linear', onComplete: done });
      return () => c.stop();
    }
    if (phase === 'closing') {
      setFlip(null);
      if (reduced) { opened.set(0); onPhase('closed'); return; }
      const c = animate(opened, 0, { duration: 1.15, ease: 'linear', onComplete: () => onPhase('closed') });
      return () => c.stop();
    }
    if (phase === 'locked' || phase === 'closed') opened.set(0);
    // Runs on phase changes only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // ---- keyboard
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    if (phase !== 'open') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, [contenteditable], [role=dialog], [role=alertdialog], [role=slider]')) return;
      const direction = e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 0;
      if (!direction) return;
      e.preventDefault();
      // Arrowing back past the title page should not close and lock by accident.
      if (direction < 0 && lastIndex.current === 0) return;
      stepRef.current(direction);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  // ---- dragging a page over, by its corner or with a swipe
  const drag = useRef<{ x: number; y: number; at: number; flip: Flip | null; id: number; corner: boolean } | null>(null);
  const swallowClick = useRef(false);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const corner = Boolean((e.target as Element).closest('.corner'));
    if (!e.isPrimary || (e.pointerType === 'mouse' && !corner)) return;
    swallowClick.current = false;
    drag.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, flip: null, id: e.pointerId, corner };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.flip) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { drag.current = null; return; }
      if (Math.abs(dx) < 12 || Math.abs(dx) < 1.3 * Math.abs(dy)) return;
      if (!d.corner && !(getSelection()?.isCollapsed ?? true)) { drag.current = null; return; }
      if (flip) { drag.current = null; return; }
      d.flip = step(dx < 0 ? 1 : -1, { drag: true });
      if (!d.flip) { drag.current = null; return; }
      swallowClick.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      (document.activeElement as HTMLElement | null)?.blur();
    }
    const travel = (single ? 0.95 : 1.55) * pageW * layout.scale;
    const t = Math.min(1, Math.max(0, (d.flip.end === 1 ? -dx : dx) / travel));
    d.flip.progress.set(d.flip.end === 1 ? t : 1 - t);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.flip) return;
    const moved = d.flip.end === 1 ? d.flip.progress.get() : 1 - d.flip.progress.get();
    const speed = Math.abs(e.clientX - d.x) / Math.max(1, e.timeStamp - d.at);
    run(d.flip, e.type !== 'pointercancel' && (moved > 0.38 || (speed > 0.45 && moved > 0.06)), true);
  };

  // ---- drawing a page
  const edit = useCallback((id: string) => (patch: Parameters<JournalStore['edit']>[1]) => store?.edit(id, patch), [store]);
  const draw = (r: PageRef, side: 'left' | 'right', interactive: boolean): ReactNode => {
    const common = { side, layout, setting, preferences };
    if (r.kind === 'endpaper') return <JournalPage {...common} plain><div className="marble" /></JournalPage>;
    if (r.kind === 'flyleaf' || r.kind === 'blank') return <JournalPage {...common} plain />;
    if (r.kind === 'title') {
      const recent = entries.filter((e) => e.persisted || e.title || e.body).at(-1);
      return <JournalPage {...common} plain><TitlePage live={interactive} count={entries.length} recent={recent} onNew={() => newEntry()} onContinue={() => { if (recent) { const l = layoutOf(recent.id); turnTo((firstPage.get(recent.id) ?? 0) + (l ? l.pages.length - 1 : 0)); } }} onContents={onContents} /></JournalPage>;
    }
    const number = r.kind !== 'entry' ? flat.findIndex((f) => f.kind === 'end') : (firstPage.get(r.entryId) ?? 0) + r.index;
    if (r.kind !== 'entry') {
      return (
        <JournalPage {...common} number={number}>
          {interactive ? <button type="button" className="next-blank" onClick={() => newEntry()}>Write on this page</button> : <span className="next-blank">Write on this page</span>}
        </JournalPage>
      );
    }
    const entry = entries.find((e) => e.id === r.entryId);
    const l = entry && layoutOf(entry.id);
    const range = l?.pages[r.index];
    if (!entry || !l || !range) return <JournalPage {...common} number={number} />;
    const head = r.index === 0 ? l.headerPx : 0;
    const height = setting.metrics.lines * setting.spec.linePx - head;
    return (
      <JournalPage {...common} number={number} headPx={head}>
        {r.index === 0 && <EntryHeader entry={entry} setting={setting} height={head} edit={interactive ? edit(entry.id) : undefined} onEnterBody={() => editor.moveTo(entry.id, 0)} onDelete={interactive ? () => onDelete(entry) : undefined} />}
        {interactive
          ? <WritingSurface editor={editor} entryId={entry.id} page={r.index} pageLabel={`${entry.title || 'Untitled'}, page ${r.index + 1} of ${l.pages.length}`} body={entry.body} range={range} spec={setting.spec} height={height} />
          : <StillText body={entry.body} range={range} spec={setting.spec} />}
      </JournalPage>
    );
  };

  if (phase !== 'open') {
    const inside: PageRef = phase === 'closing' && !single ? leftOf(spread) : { kind: 'endpaper' };
    const block: PageRef = phase === 'closing' ? (single ? flat[index]! : rightOf(spread)) : { kind: 'blank' };
    return (
      <JournalCover theme={preferences.cover_theme} pageW={pageW} pageH={pageH} single={single} pageCount={flat.length} progress={opened} locked={phase === 'locked'}
        onOpen={phase === 'closed' && store ? () => onPhase('opening') : undefined} inside={draw(inside, 'left', false)} block={draw(block, 'right', false)} />
    );
  }

  const leaves = Math.max(1, lastSpread);
  const thickness = 3 + Math.min(13, flat.length * 0.22);
  const leftStack = single ? 0 : 2 + thickness * (spread / leaves);
  const rightStack = 2 + thickness * (1 - (single ? index / flat.length : spread / leaves));
  const left = single ? null : leftOf(spread);
  const right = single ? flat[index]! : rightOf(spread);
  return (
    <div className={`open-book ${single ? 'is-single' : ''}`} style={{ width: single ? pageW : pageW * 2, height: pageH }}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
      onClickCapture={(e) => { if (swallowClick.current) { e.stopPropagation(); e.preventDefault(); swallowClick.current = false; } }}>
      <div className="open-shadow" />
      <div className="open-boards" />
      {left && <div className="stack stack-left" style={{ width: pageW, ['--t' as string]: `${leftStack}px` }} />}
      <div className="stack stack-right" style={{ left: single ? 0 : pageW, width: pageW, ['--t' as string]: `${rightStack}px` }} />
      {left && <div className="half" key="left" style={{ left: 0 }}>{draw(left, 'left', true)}</div>}
      <div className="half" key="right" style={{ left: single ? 0 : pageW }}>{draw(right, 'right', true)}</div>
      {!single && <div className="gutter" />}
      {!atEnd && <button type="button" className="corner corner-right" aria-label="Turn to the next page" onClick={() => step(1)} />}
      <button type="button" className="corner corner-left" aria-label={index === 0 ? 'Close and lock the journal' : 'Turn to the previous page'} onClick={() => step(-1)} />
      {flip && (
        <PageFlip key={flip.id} pageW={pageW} pageH={pageH} single={single} progress={flip.progress} front={draw(flip.front, 'right', false)} back={draw(flip.back, 'left', false)}
          still={flip.still && !(flip.still.ref.kind !== 'endpaper' && samePage(flip.still.ref, flip.still.side === 'left' && left ? left : right)) ? { side: flip.still.side, page: draw(flip.still.ref, single ? 'right' : flip.still.side, false) } : undefined} />
      )}
    </div>
  );
}
