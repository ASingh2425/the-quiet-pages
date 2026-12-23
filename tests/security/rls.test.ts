/**
 * Attacks a running backend directly, without the app, as a visitor and as another user.
 * Start one first (npm run backend, or supabase start), then: npm run test:security
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it } from 'vitest';

const URL = process.env.TEST_SUPABASE_URL ?? 'http://127.0.0.1:54321';
// The well-known local development key that ships with the Supabase CLI. It opens nothing but localhost.
const ANON = process.env.TEST_SUPABASE_ANON_KEY
  ?? 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';
// Also a public local-only key, used here to create confirmed test users.
const SERVICE = process.env.TEST_SUPABASE_SERVICE_KEY
  ?? 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';
const make = () => createClient(URL, ANON, { auth: { persistSession: false, autoRefreshToken: false, storageKey: crypto.randomUUID() } });
const password = `quiet-${crypto.randomUUID()}`;
const admin = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'admin' } });

async function signedIn(name: string) {
  const email = `${name}-${crypto.randomUUID()}@example.com`;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const client = make();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { client, id: data.user.id, session: data.session };
}

describe('backend authorisation', () => {
  let alice: SupabaseClient, mallory: SupabaseClient, visitor: SupabaseClient;
  let aliceId = '', malloryId = '', entryId = '';

  beforeAll(async () => {
    visitor = make();
    ({ client: alice, id: aliceId } = await signedIn('alice'));
    ({ client: mallory, id: malloryId } = await signedIn('mallory'));
    const { data, error } = await alice.from('journal_entries').insert({ title: 'Private', body: 'nobody else may read this' }).select().single();
    expect(error).toBeNull();
    entryId = data.id;
    expect(data.user_id).toBe(aliceId);
    expect((await alice.from('journal_preferences').insert({ cover_theme: 'midnight-navy' })).error).toBeNull();
  });

  it('gives a visitor nothing at all', async () => {
    for (const table of ['journal_entries', 'journal_preferences']) {
      const { data, error } = await visitor.from(table).select('*');
      expect(error).not.toBeNull();
      expect(data).toBeNull();
    }
    expect((await visitor.from('journal_entries').insert({ title: 'x' })).error).not.toBeNull();
    expect((await visitor.from('journal_entries').delete().eq('id', entryId)).error).not.toBeNull();
  });

  it('hides one user’s journal from another', async () => {
    expect((await mallory.from('journal_entries').select('*')).data).toEqual([]);
    expect((await mallory.from('journal_entries').select('*').eq('id', entryId)).data).toEqual([]);
    expect((await mallory.from('journal_preferences').select('*')).data).toEqual([]);
    const { count } = await mallory.from('journal_entries').select('*', { count: 'exact', head: true });
    expect(count).toBe(0);
  });

  it('stops another user changing, deleting or planting entries', async () => {
    expect((await mallory.from('journal_entries').update({ body: 'defaced' }).eq('id', entryId).select()).data).toEqual([]);
    expect((await mallory.from('journal_entries').delete().eq('id', entryId).select()).data).toEqual([]);
    expect((await mallory.from('journal_entries').insert({ user_id: aliceId, title: 'planted' })).error).not.toBeNull();
    expect((await mallory.from('journal_preferences').upsert({ user_id: aliceId, cover_theme: 'cream-linen' })).error).not.toBeNull();
    const own = await mallory.from('journal_entries').insert({ title: 'mine' }).select().single();
    expect((await mallory.from('journal_entries').update({ user_id: aliceId }).eq('id', own.data!.id)).error).not.toBeNull();
    const { data } = await alice.from('journal_entries').select('*').eq('id', entryId).single();
    expect(data.body).toBe('nobody else may read this');
    expect(malloryId).not.toBe(aliceId);
  });

  it('gives no session until the email is confirmed', async () => {
    const email = `new-${crypto.randomUUID()}@example.com`;
    const { data } = await make().auth.signUp({ email, password });
    expect(data.session).toBeNull();
    expect((await make().auth.signInWithPassword({ email, password })).error).not.toBeNull();
  });

  it('refuses the wrong password', async () => {
    const { data, error } = await make().auth.signInWithPassword({ email: 'alice@example.com', password: 'wrong' });
    expect(error).not.toBeNull();
    expect(data.session).toBeNull();
  });

  it('revokes the refresh token on lock', async () => {
    const { client, session } = await signedIn('lock');
    const token = session.refresh_token;
    await client.auth.signOut({ scope: 'local' });
    const again = await make().auth.refreshSession({ refresh_token: token });
    expect(again.error).not.toBeNull();
    expect(again.data.session).toBeNull();
  });

  it('rejects a stale revision and forged bookkeeping', async () => {
    const stale = await alice.from('journal_entries').update({ body: 'v2', revision: 99 }).eq('id', entryId).eq('revision', 1).select().single();
    expect(stale.data!.revision).toBe(2);
    expect((await alice.from('journal_entries').update({ body: 'v3' }).eq('id', entryId).eq('revision', 1).select()).data).toEqual([]);
  });

  it('enforces constraints in the database', async () => {
    expect((await alice.from('journal_entries').insert({ title: 'x'.repeat(201) })).error).not.toBeNull();
    expect((await alice.from('journal_preferences').update({ ink_colour: 'red;}' }).eq('user_id', aliceId)).error).not.toBeNull();
  });
});
