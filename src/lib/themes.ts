import type { CoverTheme, FontFamily, InteriorTheme, JournalPreferences, PaperStyle, PaperTexture } from '@/types/journal';
import fine from '@/assets/textures/leather-fine.webp';
import pebbled from '@/assets/textures/leather-pebbled.webp';
import smooth from '@/assets/textures/leather-smooth.webp';
import linen from '@/assets/textures/linen.webp';
import laid from '@/assets/textures/paper-laid.webp';
import natural from '@/assets/textures/paper-natural.webp';
import rough from '@/assets/textures/paper-rough.webp';
import { luminance, mix, readableInk } from './color';

export interface Cover { name: string; colour: string; texture: string; textureSize: number; foil: string; shine: number }

export const COVERS: Record<CoverTheme, Cover> = {
  'classic-brown': { name: 'Classic aged brown', colour: '#80492a', texture: pebbled, textureSize: 290, foil: '#d3a860', shine: 0.34 },
  'dark-walnut': { name: 'Dark walnut', colour: '#50301f', texture: smooth, textureSize: 520, foil: '#c39a58', shine: 0.3 },
  'midnight-navy': { name: 'Midnight navy', colour: '#2a3b57', texture: fine, textureSize: 380, foil: '#d6b672', shine: 0.32 },
  'forest-green': { name: 'Forest green', colour: '#38563f', texture: pebbled, textureSize: 230, foil: '#cfaa62', shine: 0.3 },
  'vintage-burgundy': { name: 'Vintage burgundy', colour: '#772a2e', texture: smooth, textureSize: 420, foil: '#d9b069', shine: 0.36 },
  'cream-linen': { name: 'Cream linen', colour: '#d9ccb2', texture: linen, textureSize: 300, foil: '#5a4433', shine: 0.12 },
};

export interface Interior { name: string; paper: string; rule: string; accent: string; dark?: boolean; fox: number }

export const INTERIORS: Record<InteriorTheme, Interior> = {
  'classic-parchment': { name: 'Classic parchment', paper: '#f6e5c4', rule: '#a98a5e', accent: '#7d5a34', fox: 0.35 },
  'warm-ivory': { name: 'Warm ivory', paper: '#fdf5e4', rule: '#c5b08c', accent: '#8b6b43', fox: 0 },
  'aged-vintage': { name: 'Aged vintage', paper: '#e8cd9b', rule: '#8f6a3c', accent: '#6b4422', fox: 1 },
  'soft-blush': { name: 'Soft blush', paper: '#fae0d9', rule: '#c99a92', accent: '#96555a', fox: 0 },
  botanical: { name: 'Botanical', paper: '#eff0da', rule: '#93a17c', accent: '#4b6549', fox: 0 },
  midnight: { name: 'Midnight', paper: '#232a38', rule: '#59627a', accent: '#c4a566', dark: true, fox: 0 },
  monochrome: { name: 'Minimal monochrome', paper: '#fafaf8', rule: '#c4c4c0', accent: '#4c4c4a', fox: 0 },
};

export const PAPER_STYLES: Record<PaperStyle, string> = { blank: 'Blank', ruled: 'Ruled', dotted: 'Dotted', grid: 'Grid' };
export const TEXTURES: Record<PaperTexture, { name: string; image: string | null }> = {
  smooth: { name: 'Smooth', image: null },
  natural: { name: 'Natural', image: natural },
  laid: { name: 'Laid', image: laid },
  rough: { name: 'Rough', image: rough },
};

export const INKS = [
  { name: 'Classic black', value: '#2b211b' },
  { name: 'Dark brown', value: '#5a3620' },
  { name: 'Navy blue', value: '#1f3358' },
  { name: 'Forest green', value: '#28492f' },
  { name: 'Burgundy', value: '#6b1f2c' },
];

/** `scale` evens out how large each face looks at the same size. */
export const FONTS: Record<FontFamily, { weights: number[]; scale: number }> = {
  'EB Garamond': { weights: [400, 500, 600, 700], scale: 1.04 },
  'Cormorant Garamond': { weights: [300, 400, 500, 600, 700], scale: 1.12 },
  'Libre Baskerville': { weights: [400, 500, 600, 700], scale: 0.84 },
  'Playfair Display': { weights: [400, 500, 600, 700], scale: 0.92 },
  Lora: { weights: [400, 500, 600, 700], scale: 0.93 },
  Inter: { weights: [300, 400, 500, 600, 700], scale: 0.87 },
};

export const nearestWeight = (family: FontFamily, weight: number) =>
  FONTS[family].weights.reduce((a, b) => (Math.abs(b - weight) < Math.abs(a - weight) ? b : a));

/** CSS custom properties that dress the book. Nothing here touches journal text. */
export function themeVariables(p: JournalPreferences): Record<string, string> {
  const cover = COVERS[p.cover_theme];
  const interior = INTERIORS[p.interior_theme];
  const paper = p.paper_colour ?? interior.paper;
  const dark = luminance(paper) < 0.18;
  const texture = TEXTURES[p.paper_texture].image;
  return {
    '--cover': cover.colour,
    '--cover-dark': mix(cover.colour, '#0c0705', 0.45),
    '--cover-texture': `url("${cover.texture}")`,
    '--cover-texture-size': `${cover.textureSize}px`,
    '--foil': cover.foil,
    '--cover-shine': String(cover.shine),
    '--paper': paper,
    '--paper-edge': mix(paper, dark ? '#000000' : '#7a5a34', 0.22),
    '--paper-edge-dark': mix(paper, '#3b2413', dark ? 0.2 : 0.45),
    '--paper-texture': texture ? `url("${texture}")` : 'none',
    '--rule': p.paper_colour ? mix(paper, dark ? '#ffffff' : '#5c4327', 0.35) : interior.rule,
    '--accent': readableInk(interior.accent, paper, 4.6),
    '--ink': readableInk(p.ink_colour, paper),
    '--fox': String(dark ? 0 : interior.fox),
    '--page-shade': dark ? '0.6' : '0.34',
    '--page-glow': dark ? '0.3' : '1',
    // Overlay keeps a leather's own hue in its highlights; pale linen needs the stronger blend.
    '--cover-blend': p.cover_theme === 'cream-linen' ? 'hard-light' : 'overlay',
  };
}
