export interface EntryContent {
  title: string;
  body: string;
  /** Local calendar date, YYYY-MM-DD. */
  entry_date: string;
  mood: string | null;
  tags: string[];
}

export interface EntryRow extends EntryContent {
  id: string;
  revision: number;
  created_at: string;
  updated_at: string;
}

export interface JournalEntry extends EntryRow {
  /** False until the first successful save. */
  persisted: boolean;
}

export type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

export type CoverTheme =
  | 'classic-brown' | 'dark-walnut' | 'midnight-navy' | 'forest-green' | 'vintage-burgundy' | 'cream-linen';
export type InteriorTheme =
  | 'classic-parchment' | 'warm-ivory' | 'aged-vintage' | 'soft-blush' | 'botanical' | 'midnight' | 'monochrome';
export type PaperStyle = 'blank' | 'ruled' | 'dotted' | 'grid';
export type PaperTexture = 'smooth' | 'natural' | 'laid' | 'rough';
export type FontFamily =
  | 'Cormorant Garamond' | 'Libre Baskerville' | 'Playfair Display' | 'Lora' | 'EB Garamond' | 'Inter';
export type TextAlign = 'left' | 'justify' | 'center' | 'right';

export interface JournalPreferences {
  cover_theme: CoverTheme;
  interior_theme: InteriorTheme;
  paper_style: PaperStyle;
  /** null follows the interior theme. */
  paper_colour: string | null;
  paper_texture: PaperTexture;
  ink_colour: string;
  font_family: FontFamily;
  font_size: number;
  font_weight: number;
  line_height: number;
  letter_spacing: number;
  text_align: TextAlign;
  paragraph_indent: number;
}

export const DEFAULT_PREFERENCES: JournalPreferences = {
  cover_theme: 'classic-brown',
  interior_theme: 'classic-parchment',
  paper_style: 'ruled',
  paper_colour: null,
  paper_texture: 'natural',
  ink_colour: '#2b211b',
  font_family: 'EB Garamond',
  font_size: 18,
  font_weight: 400,
  line_height: 1.6,
  letter_spacing: 0,
  text_align: 'left',
  paragraph_indent: 0,
};

export const MOODS = ['calm', 'joyful', 'grateful', 'hopeful', 'reflective', 'restless', 'tired', 'heavy'] as const;
