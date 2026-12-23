import { supabase } from './supabase';
import type { EntryContent, EntryRow, JournalPreferences } from '@/types/journal';

const COLUMNS = 'id,title,body,entry_date,mood,tags,revision,created_at,updated_at';
const PAGE = 500;

export class DuplicateEntryError extends Error {}

/** Storage used by the journal store. Kept as an interface so saving can be tested against failures. */
export interface EntriesApi {
  list(): Promise<EntryRow[]>;
  get(id: string): Promise<EntryRow | null>;
  insert(id: string, content: EntryContent): Promise<EntryRow>;
  /** Resolves to null when `revision` is no longer current. */
  update(id: string, revision: number, content: EntryContent): Promise<EntryRow | null>;
  remove(id: string): Promise<void>;
}

export const entriesApi: EntriesApi = {
  async list() {
    const rows: EntryRow[] = [];
    for (;;) {
      const { data, error } = await supabase().from('journal_entries').select(COLUMNS)
        .order('entry_date').order('created_at').order('id').range(rows.length, rows.length + PAGE - 1);
      if (error) throw error;
      rows.push(...(data as EntryRow[]));
      if (data.length < PAGE) return rows;
    }
  },
  async get(id) {
    const { data, error } = await supabase().from('journal_entries').select(COLUMNS).eq('id', id).maybeSingle();
    if (error) throw error;
    return data as EntryRow | null;
  },
  async insert(id, content) {
    const { data, error } = await supabase().from('journal_entries').insert({ id, ...content }).select(COLUMNS).single();
    if (error?.code === '23505') throw new DuplicateEntryError();
    if (error) throw error;
    return data as EntryRow;
  },
  async update(id, revision, content) {
    const { data, error } = await supabase().from('journal_entries').update({ ...content })
      .eq('id', id).eq('revision', revision).select(COLUMNS).maybeSingle();
    if (error) throw error;
    return data as EntryRow | null;
  },
  async remove(id) {
    const { error } = await supabase().from('journal_entries').delete().eq('id', id);
    if (error) throw error;
  },
};

const PREF_COLUMNS =
  'cover_theme,interior_theme,paper_style,paper_colour,paper_texture,ink_colour,font_family,font_size,font_weight,line_height,letter_spacing,text_align,paragraph_indent';

export async function loadPreferences(): Promise<JournalPreferences | null> {
  const { data, error } = await supabase().from('journal_preferences').select(PREF_COLUMNS).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const p = data as unknown as JournalPreferences;
  return { ...p, font_size: Number(p.font_size), line_height: Number(p.line_height), letter_spacing: Number(p.letter_spacing), paragraph_indent: Number(p.paragraph_indent) };
}

export async function savePreferences(userId: string, preferences: JournalPreferences): Promise<void> {
  const { error } = await supabase().from('journal_preferences').upsert({ user_id: userId, ...preferences }, { onConflict: 'user_id' });
  if (error) throw error;
}
