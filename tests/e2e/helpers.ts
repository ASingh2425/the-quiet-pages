import { createClient } from '@supabase/supabase-js';
import { expect, type Page } from '@playwright/test';

export const API = 'http://127.0.0.1:54321';
// Public local-development keys. They open nothing but a backend on this machine.
export const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';
const SERVICE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';
const options = () => ({ auth: { persistSession: false, autoRefreshToken: false, storageKey: crypto.randomUUID() } });

export interface Owner { email: string; password: string }
export interface Seed { title?: string; body?: string; entry_date?: string; mood?: string; tags?: string[] }

export async function makeOwner(entries: Seed[] = [], preferences?: Record<string, unknown>): Promise<Owner> {
  const owner = { email: `owner-${crypto.randomUUID()}@example.com`, password: 'lamplight over walnut 42' };
  const { error } = await createClient(API, SERVICE, options()).auth.admin.createUser({ ...owner, email_confirm: true });
  if (error) throw error;
  const db = await signIn(owner);
  if (entries.length) { const r = await db.from('journal_entries').insert(entries); if (r.error) throw r.error; }
  if (preferences) { const r = await db.from('journal_preferences').insert(preferences); if (r.error) throw r.error; }
  return owner;
}
export async function signIn(owner: Owner) {
  const db = createClient(API, ANON, options());
  const { error } = await db.auth.signInWithPassword(owner);
  if (error) throw error;
  return db;
}
export async function unlock(page: Page, owner: Owner) {
  await page.goto('/');
  const existing = page.getByRole('button', { name: 'I already have a journal' });
  if (await existing.isVisible()) await existing.click();
  await page.getByLabel('Email').fill(owner.email);
  await page.getByLabel('Password').fill(owner.password);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('button', { name: 'Open the journal' })).toBeVisible();
}
export async function openBook(page: Page, owner: Owner) {
  await unlock(page, owner);
  await page.getByRole('button', { name: 'Open the journal' }).click();
  await expect(page.locator('.open-book')).toBeVisible();
  await expect(page.locator('.flip')).toHaveCount(0);
}
export const still = (page: Page) => expect(page.locator('.flip')).toHaveCount(0);

const sentences = [
  'The rain began before breakfast and kept on until the gutters sang.',
  'I walked to the library by the longer road, past the old mill and the shuttered bakery.',
  'Someone had left a pressed violet between pages ninety and ninety-one.',
  'We talked about nothing in particular, which was exactly what I needed.',
  'The lamp hums a little when it warms, and I have grown fond of the sound.',
  'By evening the clouds had lifted and the whole street smelled of wet stone.',
  'I keep meaning to write to my grandmother, and tonight I finally did.',
];
export const prose = (paragraphs: number, seed = 0) => Array.from({ length: paragraphs }, (_, p) =>
  Array.from({ length: 5 }, (_, s) => sentences[(p * 3 + s + seed) % sentences.length]).join(' ')).join('\n');
