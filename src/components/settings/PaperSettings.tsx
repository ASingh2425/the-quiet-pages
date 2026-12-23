import { Choice } from '@/components/ui/primitives';
import { INKS, INTERIORS, PAPER_STYLES, TEXTURES } from '@/lib/themes';
import type { JournalPreferences, PaperStyle, PaperTexture } from '@/types/journal';

type P = { preferences: JournalPreferences; onChange: (patch: Partial<JournalPreferences>) => void };

export function PaperSettings({ preferences: p, onChange }: P) {
  return (
    <>
      <Choice<PaperStyle> label="Ruling" value={p.paper_style} onChange={(paper_style) => onChange({ paper_style })} options={(Object.keys(PAPER_STYLES) as PaperStyle[]).map((value) => ({ value, label: PAPER_STYLES[value] }))} />
      <Choice<PaperTexture> label="Texture" value={p.paper_texture} onChange={(paper_texture) => onChange({ paper_texture })} options={(Object.keys(TEXTURES) as PaperTexture[]).map((value) => ({ value, label: TEXTURES[value].name }))} />
      <div className="field-row colour-row">
        <label className="field-name" htmlFor="paper-colour">Paper colour</label>
        <input id="paper-colour" type="color" value={p.paper_colour ?? INTERIORS[p.interior_theme].paper} onChange={(e) => onChange({ paper_colour: e.target.value })} />
        <button type="button" className="text-button" disabled={!p.paper_colour} onClick={() => onChange({ paper_colour: null })}>Use the interior’s own</button>
      </div>
    </>
  );
}

export function InkSettings({ preferences: p, onChange }: P) {
  const custom = !INKS.some((i) => i.value === p.ink_colour);
  return (
    <>
      <div className="ink-row" role="group" aria-label="Ink">
        {INKS.map((i) => <button key={i.value} type="button" aria-pressed={p.ink_colour === i.value} onClick={() => onChange({ ink_colour: i.value })}><i style={{ background: i.value }} /><span>{i.name}</span></button>)}
        <label className={custom ? 'is-on' : ''}><input type="color" aria-label="Custom ink colour" value={p.ink_colour} onChange={(e) => onChange({ ink_colour: e.target.value })} /><span>Your own colour</span></label>
      </div>
      <p className="hint">Ink is lightened or darkened just enough to stay readable on your paper.</p>
    </>
  );
}
