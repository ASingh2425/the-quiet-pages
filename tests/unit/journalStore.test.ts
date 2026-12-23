import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DuplicateEntryError, type EntriesApi } from '@/lib/journalApi';
import { JournalStore } from '@/lib/journalStore';
import type { EntryContent, EntryRow } from '@/types/journal';

class FakeApi implements EntriesApi {
  rows = new Map<string, EntryRow>();
  offline = false;
  loseReply = false;
  calls = 0;
  latency = 0;
  inFlight = 0;
  overlap = false;
  /** Real networks take time; overlapping writes are recorded so tests can forbid them. */
  private async wait() { if (!this.latency) return; this.inFlight++; if (this.inFlight > 1) this.overlap = true; await new Promise((r) => setTimeout(r, this.latency)); this.inFlight--; }
  private guard() { this.calls++; if (this.offline) throw new TypeError('Failed to fetch'); }
  private reply<T>(value: T): T { if (this.loseReply) { this.loseReply = false; throw new TypeError('Failed to fetch'); } return value; }
  async list() { this.guard(); return [...this.rows.values()]; }
  async get(id: string) { this.guard(); return this.rows.get(id) ?? null; }
  async insert(id: string, c: EntryContent) {
    this.guard(); await this.wait();
    if (this.rows.has(id)) throw new DuplicateEntryError();
    const t = new Date().toISOString();
    this.rows.set(id, { id, ...c, revision: 1, created_at: t, updated_at: t });
    return this.reply(this.rows.get(id)!);
  }
  async update(id: string, revision: number, c: EntryContent) {
    this.guard(); await this.wait();
    const row = this.rows.get(id);
    if (!row || row.revision !== revision) return null;
    this.rows.set(id, { ...row, ...c, revision: revision + 1 });
    return this.reply(this.rows.get(id)!);
  }
  async remove(id: string) { this.guard(); this.rows.delete(id); }
}

describe('JournalStore', () => {
  let api: FakeApi;
  let store: JournalStore;
  beforeEach(() => { vi.useFakeTimers(); api = new FakeApi(); store = new JournalStore(api); });
  afterEach(() => vi.useRealTimers());
  const state = () => store.getSnapshot().saveState;

  it('saves after a pause in writing, once', async () => {
    const e = store.create('2026-12-22');
    for (const body of ['a', 'ab', 'abc']) { store.edit(e.id, { body }); await vi.advanceTimersByTimeAsync(200); }
    expect(api.calls).toBe(0);
    expect(state()).toBe('pending');
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.calls).toBe(1);
    expect(api.rows.get(e.id)?.body).toBe('abc');
    expect(state()).toBe('saved');
  });

  it('saves within five seconds even if the writer never pauses', async () => {
    const e = store.create('2026-12-22');
    for (let i = 1; i <= 14; i++) { store.edit(e.id, { body: 'x'.repeat(i) }); await vi.advanceTimersByTimeAsync(400); }
    expect(api.calls).toBeGreaterThan(0);
  });

  it('never stores an entry that was left blank', async () => {
    const e = store.create('2026-12-22');
    store.edit(e.id, { body: 'x' }); store.edit(e.id, { body: '' });
    expect(await store.flush()).toBe(true);
    expect(api.calls).toBe(0);
    expect(store.create('2026-12-22').id).toBe(e.id);
  });

  it('keeps text through an outage and retries until it is saved', async () => {
    const e = store.create('2026-12-22');
    api.offline = true;
    store.edit(e.id, { body: 'written offline' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(state()).toBe('error');
    expect(store.hasUnsaved).toBe(true);
    expect(await store.flush()).toBe(false);
    expect(store.find(e.id)?.body).toBe('written offline');
    api.offline = false;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(api.rows.get(e.id)?.body).toBe('written offline');
    expect(state()).toBe('saved');
  });

  it('does not duplicate or fork an entry when only the reply was lost', async () => {
    const e = store.create('2026-12-22');
    store.edit(e.id, { body: 'one' });
    api.loseReply = true;
    expect(await store.flush()).toBe(false);
    store.edit(e.id, { body: 'one two' });
    expect(await store.flush()).toBe(true);
    api.loseReply = true;
    store.edit(e.id, { body: 'one two three' });
    await store.flush();
    store.edit(e.id, { body: 'one two three four' });
    expect(await store.flush()).toBe(true);
    expect(api.rows.size).toBe(1);
    expect(api.rows.get(e.id)?.body).toBe('one two three four');
  });

  it('keeps both versions when another device changed the entry', async () => {
    const e = store.create('2026-12-22');
    store.edit(e.id, { body: 'start' }); await store.flush();
    const row = api.rows.get(e.id)!;
    api.rows.set(e.id, { ...row, body: 'from the phone', revision: row.revision + 1 });
    store.edit(e.id, { body: 'from the laptop' });
    expect(await store.flush()).toBe(true);
    expect([...api.rows.values()].map((r) => r.body).sort()).toEqual(['from the laptop', 'from the phone']);
    expect(store.find(e.id)?.body).toBe('from the laptop');
    expect(store.getSnapshot().notice).toMatch(/Both versions/);
  });

  it('restores an entry that was deleted elsewhere while being written', async () => {
    const e = store.create('2026-12-22');
    store.edit(e.id, { body: 'start' }); await store.flush();
    api.rows.delete(e.id);
    store.edit(e.id, { body: 'start and more' });
    expect(await store.flush()).toBe(true);
    expect(api.rows.get(e.id)?.body).toBe('start and more');
  });

  it('saves words typed while a save was in flight', async () => {
    const e = store.create('2026-12-22');
    store.edit(e.id, { body: 'first' });
    const flushing = store.flush();
    store.edit(e.id, { body: 'first second' });
    expect(await flushing).toBe(true);
    expect(api.rows.get(e.id)?.body).toBe('first second');
  });

  it('never overlaps saves or forks an entry while someone types over a slow connection', async () => {
    api.latency = 700;
    const e = store.create('2026-12-22');
    let body = '';
    for (let i = 0; i < 400; i++) {
      body += String.fromCharCode(97 + (i % 26));
      store.edit(e.id, { body });
      if (i % 90 === 50) void store.flush();
      await vi.advanceTimersByTimeAsync(i % 40 === 0 ? 1300 : 60);
    }
    const done = store.flush();
    await vi.advanceTimersByTimeAsync(5000);
    expect(await done).toBe(true);
    expect(api.overlap).toBe(false);
    expect(store.getSnapshot().entries).toHaveLength(1);
    expect([...api.rows.values()].map((r) => r.body)).toEqual([body]);
  });

  it('forgets everything when destroyed', async () => {
    const e = store.create('2026-12-22');
    store.edit(e.id, { body: 'secret' }); await store.flush();
    store.destroy();
    expect(JSON.stringify(store.getSnapshot())).not.toContain('secret');
  });
});
