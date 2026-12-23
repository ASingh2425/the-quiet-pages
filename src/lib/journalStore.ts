import type { EntryContent, EntryRow, JournalEntry, SaveState } from '@/types/journal';
import { DuplicateEntryError, type EntriesApi } from './journalApi';

export interface JournalSnapshot {
  entries: JournalEntry[];
  saveState: SaveState;
  /** A one-off message for the writer, e.g. after two devices edited one entry. */
  notice: string | null;
}

export const contentOf = (e: EntryContent): EntryContent => ({
  title: e.title, body: e.body, entry_date: e.entry_date, mood: e.mood, tags: e.tags,
});
export const sameContent = (a: EntryContent, b: EntryContent) =>
  a.title === b.title && a.body === b.body && a.entry_date === b.entry_date && a.mood === b.mood
  && a.tags.length === b.tags.length && a.tags.every((t, i) => t === b.tags[i]);
export const isBlank = (e: EntryContent) => !e.title.trim() && !e.body.trim() && !e.mood && e.tags.length === 0;

const byDate = (a: JournalEntry, b: JournalEntry) =>
  a.entry_date.localeCompare(b.entry_date) || Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id);

const DEBOUNCE = 900;
const MAX_WAIT = 5000;

/**
 * Holds the unlocked journal in memory and keeps the database in step with it.
 * The text in memory is always the source of truth: a failed or conflicting save never replaces it.
 */
export class JournalStore {
  private snapshot: JournalSnapshot = { entries: [], saveState: 'idle', notice: null };
  private listeners = new Set<() => void>();
  private dirty = new Map<string, number>(); // id -> time of first unsaved change
  private lastAttempt = new Map<string, EntryContent>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running: Promise<boolean> | null = null;
  private untilClean = false;
  private failures = 0;
  private closed = false;

  constructor(private api: EntriesApi) {}

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getSnapshot = () => this.snapshot;
  get hasUnsaved() { return this.dirty.size > 0 || this.running !== null; }
  find = (id: string) => this.snapshot.entries.find((e) => e.id === id);

  private set(patch: Partial<JournalSnapshot>) {
    if (this.closed) return;
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((fn) => fn());
  }
  private replace(id: string, change: (e: JournalEntry) => JournalEntry, resort = false) {
    const entries = this.snapshot.entries.map((e) => (e.id === id ? change(e) : e));
    if (resort) entries.sort(byDate);
    this.set({ entries });
  }

  async load() {
    const rows = await this.api.list();
    this.set({ entries: rows.map((r) => ({ ...r, persisted: true })).sort(byDate) });
  }

  /** Starts an entry in memory. It reaches the database once there is something in it. */
  create(entry_date: string): JournalEntry {
    const spare = this.snapshot.entries.find((e) => !e.persisted && isBlank(e) && !this.dirty.has(e.id));
    if (spare) {
      if (spare.entry_date !== entry_date) this.replace(spare.id, (e) => ({ ...e, entry_date }), true);
      return this.find(spare.id)!;
    }
    const now = new Date().toISOString();
    const entry: JournalEntry = {
      id: crypto.randomUUID(), title: '', body: '', entry_date, mood: null, tags: [],
      revision: 0, created_at: now, updated_at: now, persisted: false,
    };
    this.set({ entries: [...this.snapshot.entries, entry].sort(byDate) });
    return entry;
  }

  edit(id: string, patch: Partial<EntryContent>) {
    const entry = this.find(id);
    if (!entry) return;
    const next = { ...entry, ...patch };
    if (sameContent(entry, next)) return;
    this.replace(id, () => next, patch.entry_date !== undefined);
    if (!next.persisted && isBlank(next) && !this.lastAttempt.has(id)) this.dirty.delete(id);
    else if (!this.dirty.has(id)) this.dirty.set(id, Date.now());
    if (this.dirty.size) { this.set({ saveState: this.failures ? 'error' : this.running ? 'saving' : 'pending' }); this.schedule(); }
    else if (!this.running) this.set({ saveState: 'idle' });
  }

  private schedule(delay?: number) {
    if (this.closed) return;
    if (this.timer) clearTimeout(this.timer);
    const oldest = Math.min(...this.dirty.values());
    const wait = delay ?? (this.failures ? this.backoff() : Math.min(DEBOUNCE, Math.max(0, oldest + MAX_WAIT - Date.now())));
    this.timer = setTimeout(() => { this.timer = null; void this.run(false); }, wait);
  }
  private backoff() { return Math.min(30_000, 2000 * 2 ** (this.failures - 1)); }

  /** Saves everything outstanding, including words typed meanwhile. True only when nothing is left unsaved. */
  flush(): Promise<boolean> {
    if (!this.running && !this.dirty.size) return Promise.resolve(true);
    return this.run(true);
  }

  /** There is only ever one save in flight. A second caller joins it, so saves can never overlap or overtake. */
  private run(untilClean: boolean): Promise<boolean> {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (untilClean) this.untilClean = true;
    this.running ??= this.loop().finally(() => { this.running = null; this.untilClean = false; });
    return this.running;
  }

  private async loop(): Promise<boolean> {
    do {
      if (!(await this.drain())) {
        this.failures += 1;
        this.set({ saveState: 'error' });
        this.schedule(this.backoff());
        return false;
      }
    } while (this.untilClean && this.dirty.size && !this.closed);
    this.failures = 0;
    this.set({ saveState: this.dirty.size ? 'pending' : 'saved' });
    if (this.dirty.size) this.schedule();
    return !this.dirty.size;
  }

  private async drain(): Promise<boolean> {
    this.set({ saveState: 'saving' });
    let ok = true;
    for (const id of [...this.dirty.keys()]) {
      try { await this.save(id); } catch { ok = false; }
    }
    return ok;
  }

  private async save(id: string, depth = 0): Promise<void> {
    const entry = this.find(id);
    if (!entry) { this.dirty.delete(id); return; }
    const sent = contentOf(entry);
    const previousAttempt = this.lastAttempt.get(id);
    this.lastAttempt.set(id, sent);
    let row: EntryRow | null;
    if (entry.persisted) {
      row = await this.api.update(id, entry.revision, sent);
    } else {
      try { row = await this.api.insert(id, sent); }
      catch (e) { if (!(e instanceof DuplicateEntryError)) throw e; row = null; }
    }
    if (!row) {
      if (depth > 2) throw new Error('Could not settle this entry');
      await this.reconcile(id, previousAttempt);
      if (this.dirty.has(id)) await this.save(id, depth + 1);
      return;
    }
    const { revision, updated_at } = row;
    this.lastAttempt.delete(id);
    this.replace(id, (e) => ({ ...e, revision, updated_at, persisted: true }));
    const now = this.find(id);
    if (!now || sameContent(now, sent)) this.dirty.delete(id);
    else this.dirty.set(id, Date.now());
  }

  /** The database holds something other than the version we were editing. */
  private async reconcile(id: string, previousAttempt?: EntryContent) {
    const remote = await this.api.get(id);
    const local = this.find(id);
    if (!local) return;
    if (!remote) { // deleted elsewhere while being written here: the words win
      this.replace(id, (e) => ({ ...e, persisted: false }));
      return;
    }
    const ourOwnEcho = previousAttempt && sameContent(remote, previousAttempt); // saved, but the reply was lost
    if (ourOwnEcho || sameContent(remote, local)) {
      this.replace(id, (e) => ({ ...e, revision: remote.revision, persisted: true }));
      return;
    }
    // Two devices wrote. What is being written here stays under the pen; the other version becomes its own entry.
    const copy: JournalEntry = {
      ...remote, id: crypto.randomUUID(), title: `${remote.title || 'Untitled'} (other version)`.slice(0, 200),
      created_at: new Date().toISOString(), revision: 0, persisted: false,
    };
    this.dirty.set(copy.id, Date.now());
    this.set({
      entries: [...this.snapshot.entries.map((e) => (e.id === id ? { ...e, revision: remote.revision, persisted: true } : e)), copy].sort(byDate),
      notice: 'This entry was also changed somewhere else. Both versions are in your journal.',
    });
    await this.save(copy.id);
  }

  async remove(id: string) {
    while (this.running) await this.running;
    const entry = this.find(id);
    if (!entry) return;
    if (entry.persisted || this.lastAttempt.has(id)) await this.api.remove(id);
    this.dirty.delete(id);
    this.lastAttempt.delete(id);
    this.set({ entries: this.snapshot.entries.filter((e) => e.id !== id), saveState: this.dirty.size ? this.snapshot.saveState : 'saved' });
  }

  clearNotice = () => this.set({ notice: null });

  /** Forgets the journal: called on lock, after flushing. */
  destroy() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.dirty.clear();
    this.lastAttempt.clear();
    this.set({ entries: [], saveState: 'idle', notice: null });
    this.closed = true;
    this.listeners.clear();
  }
}
