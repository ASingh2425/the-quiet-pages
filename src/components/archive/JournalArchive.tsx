import { Search, Trash2 } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Sheet } from '@/components/ui/primitives';
import { formatLong, formatShort, fromISODate } from '@/lib/dates';
import { isBlank } from '@/lib/journalStore';
import type { JournalEntry } from '@/types/journal';
import { MiniCalendar } from './JournalCalendar';

export type ArchiveView = 'contents' | 'calendar' | 'search';
interface Props {
  view: ArchiveView | null;
  entries: JournalEntry[];
  pages: Map<string, number>;
  onClose: () => void;
  onOpen: (id: string) => void;
  onDelete: (entry: JournalEntry) => void;
  onNew: (date: string) => void;
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const PAGE = 60;

function Snippet({ body, query }: { body: string; query: string }) {
  const flat = body.replace(/\s+/g, ' ').trim();
  const at = query ? fold(flat).indexOf(fold(query)) : -1;
  // Accents can change a string's length when folded; fall back to the opening lines then.
  if (at < 0 || fold(flat).length !== flat.length) return <>{flat.slice(0, 150)}{flat.length > 150 ? '…' : ''}</>;
  const from = Math.max(0, at - 50);
  return <>{from ? '…' : ''}{flat.slice(from, at)}<mark>{flat.slice(at, at + query.length)}</mark>{flat.slice(at + query.length, at + query.length + 90)}{flat.length > at + query.length + 90 ? '…' : ''}</>;
}

/** The book's table of contents, with search, filters and a calendar. All of it runs on this device. */
export function JournalArchive({ view, entries, pages, onClose, onOpen, onDelete, onNew }: Props) {
  const [query, setQuery] = useState('');
  const [mood, setMood] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const search = useRef<HTMLInputElement>(null);
  const calendar = useRef<HTMLDivElement>(null);
  const q = useDeferredValue(query.trim());

  useEffect(() => {
    if (!view) { setQuery(''); setMood(null); setTag(null); setDay(null); setFrom(''); setTo(''); setLimit(PAGE); return; }
    const t = setTimeout(() => {
      if (view === 'search') search.current?.focus();
      if (view === 'calendar') { calendar.current?.scrollIntoView({ block: 'nearest' }); calendar.current?.querySelector<HTMLElement>('.today, button')?.focus(); }
    }, 60);
    return () => clearTimeout(t);
  }, [view]);

  const written = useMemo(() => entries.filter((e) => e.persisted || !isBlank(e)), [entries]);
  const marks = useMemo(() => { const m = new Map<string, number>(); written.forEach((e) => m.set(e.entry_date, (m.get(e.entry_date) ?? 0) + 1)); return m; }, [written]);
  const moods = useMemo(() => [...new Set(written.flatMap((e) => (e.mood ? [e.mood] : [])))].sort(), [written]);
  const tags = useMemo(() => [...new Set(written.flatMap((e) => e.tags))].sort(), [written]);
  const found = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    return written.filter((e) => {
      if (mood && e.mood !== mood) return false;
      if (tag && !e.tags.includes(tag)) return false;
      if (day ? e.entry_date !== day : (from && e.entry_date < from) || (to && e.entry_date > to)) return false;
      if (!words.length) return true;
      const text = fold(`${e.title} ${e.body}`);
      return words.every((w) => text.includes(w));
    }).reverse();
  }, [written, q, mood, tag, day, from, to]);
  const filtered = Boolean(q || mood || tag || day || from || to);
  const clear = () => { setQuery(''); setMood(null); setTag(null); setDay(null); setFrom(''); setTo(''); };

  let year = 0;
  return (
    <Sheet open={view !== null} onClose={onClose} title="Contents" description="Search, filter and open your journal entries" className={`archive archive-${view}`}>
      <div className="archive-body">
        <aside className="archive-side">
          <label className="search-field"><Search size={16} strokeWidth={1.5} aria-hidden="true" /><input ref={search} type="search" placeholder="Search titles and pages" aria-label="Search titles and pages" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} /></label>
          <div ref={calendar}><MiniCalendar value={day} marks={marks} onPick={(iso) => setDay(day === iso ? null : iso)} /></div>
          <div className="date-range">
            <label>From<input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setDay(null); }} /></label>
            <label>To<input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setDay(null); }} /></label>
          </div>
          {moods.length > 0 && <div className="filter"><span>Mood</span><div className="chips">{moods.map((m) => <button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(mood === m ? null : m)}>{m}</button>)}</div></div>}
          {tags.length > 0 && <div className="filter"><span>Tags</span><div className="chips">{tags.map((t) => <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(tag === t ? null : t)}>{t}</button>)}</div></div>}
        </aside>
        <section className="archive-list" aria-label="Entries">
          <p className="archive-count" role="status">
            {written.length === 0 ? '' : filtered ? `${found.length} of ${written.length} ${written.length === 1 ? 'entry' : 'entries'}` : `${written.length} ${written.length === 1 ? 'entry' : 'entries'}, newest first`}
            {filtered && <button type="button" onClick={clear}>Clear filters</button>}
          </p>
          {found.length === 0 && (
            <div className="archive-empty">
              <p>{written.length === 0 ? 'Your entries will be listed here once you write one.' : day ? `Nothing was written on ${formatLong(day)}.` : 'No entry matches these filters.'}</p>
              {(written.length === 0 || day) && <Button variant="line" onClick={() => onNew(day ?? '')}>{day ? 'Write an entry for this day' : 'Begin a new entry'}</Button>}
            </div>
          )}
          <ol>
            {found.slice(0, limit).map((e) => {
              const y = fromISODate(e.entry_date).getFullYear();
              const heading = y !== year;
              year = y;
              return (
                <li key={e.id}>
                  {heading && <h3>{y}</h3>}
                  <div className="toc-row">
                    <button type="button" className="toc-open" onClick={() => onOpen(e.id)}>
                      <span className="toc-line"><span className="toc-title">{e.title || 'Untitled'}</span><span className="toc-dots" aria-hidden="true" /><span className="toc-page"><span className="sr-only">page </span>{pages.get(e.id) ?? ''}</span></span>
                      <span className="toc-note">{formatShort(e.entry_date)}{e.mood ? `, ${e.mood}` : ''}{e.tags.length ? ` (${e.tags.join(', ')})` : ''}</span>
                      {e.body && <span className="toc-snippet"><Snippet body={e.body} query={q} /></span>}
                    </button>
                    <button type="button" className="toc-delete" aria-label={`Delete ${e.title || 'Untitled'}`} onClick={() => onDelete(e)}><Trash2 size={15} strokeWidth={1.5} /></button>
                  </div>
                </li>
              );
            })}
          </ol>
          {found.length > limit && <Button variant="line" onClick={() => setLimit(limit + PAGE)}>Show older entries</Button>}
        </section>
      </div>
    </Sheet>
  );
}
