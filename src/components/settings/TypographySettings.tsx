import { Choice, Slider } from '@/components/ui/primitives';
import { FONTS, nearestWeight } from '@/lib/themes';
import type { FontFamily, JournalPreferences, TextAlign } from '@/types/journal';

const WEIGHTS: Record<number, string> = { 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold' };

export function TypographySettings({ preferences: p, onChange }: { preferences: JournalPreferences; onChange: (patch: Partial<JournalPreferences>) => void }) {
  const weight = nearestWeight(p.font_family, p.font_weight);
  return (
    <>
      <div className="font-list" role="group" aria-label="Font">
        {(Object.keys(FONTS) as FontFamily[]).map((f) => (
          <button key={f} type="button" aria-pressed={p.font_family === f} style={{ fontFamily: `"${f}"`, fontSize: 17 * FONTS[f].scale }} onClick={() => onChange({ font_family: f, font_weight: nearestWeight(f, p.font_weight) })}>{f}</button>
        ))}
      </div>
      <Slider label="Size" value={p.font_size} display={`${p.font_size}`} min={14} max={26} step={1} onChange={(font_size) => onChange({ font_size })} />
      <Slider label="Line height" value={p.line_height} display={p.line_height.toFixed(2)} min={1.3} max={2.2} step={0.05} onChange={(v) => onChange({ line_height: Math.round(v * 100) / 100 })} />
      <Slider label="Letter spacing" value={p.letter_spacing} display={`${p.letter_spacing.toFixed(1)} px`} min={-0.3} max={2} step={0.1} onChange={(v) => onChange({ letter_spacing: Math.round(v * 10) / 10 })} />
      <Slider label="Paragraph indent" value={p.paragraph_indent} display={p.paragraph_indent ? `${p.paragraph_indent} em` : 'None'} min={0} max={4} step={0.5} onChange={(paragraph_indent) => onChange({ paragraph_indent })} />
      <Choice<string> label="Weight" value={String(weight)} onChange={(v) => onChange({ font_weight: Number(v) })} options={FONTS[p.font_family].weights.map((w) => ({ value: String(w), label: WEIGHTS[w]! }))} />
      <Choice<TextAlign> label="Alignment" value={p.text_align} onChange={(text_align) => onChange({ text_align })} options={[{ value: 'left', label: 'Left' }, { value: 'justify', label: 'Justified' }, { value: 'center', label: 'Centred' }, { value: 'right', label: 'Right' }]} />
    </>
  );
}
