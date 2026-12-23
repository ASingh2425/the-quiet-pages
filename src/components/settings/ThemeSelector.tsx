import type { CSSProperties } from 'react';
import { CoverArt } from '@/components/journal/CoverArt';
import { COVERS, INTERIORS, themeVariables } from '@/lib/themes';
import type { CoverTheme, InteriorTheme, JournalPreferences } from '@/types/journal';

type P = { preferences: JournalPreferences; onChange: (patch: Partial<JournalPreferences>) => void };

export function CoverSelector({ preferences, onChange }: P) {
  return (
    <div className="cover-grid" role="group" aria-label="Cover">
      {(Object.keys(COVERS) as CoverTheme[]).map((id) => (
        <button key={id} type="button" className="cover-swatch" aria-pressed={preferences.cover_theme === id} onClick={() => onChange({ cover_theme: id })}>
          <span className="cover-mini" style={themeVariables({ ...preferences, cover_theme: id }) as CSSProperties}><CoverArt theme={id} /></span>
          <span>{COVERS[id].name}</span>
        </button>
      ))}
    </div>
  );
}

export function InteriorSelector({ preferences, onChange }: P) {
  return (
    <div className="interior-grid" role="group" aria-label="Interior">
      {(Object.keys(INTERIORS) as InteriorTheme[]).map((id) => (
        <button key={id} type="button" aria-pressed={preferences.interior_theme === id} onClick={() => onChange({ interior_theme: id, paper_colour: null })}
          style={themeVariables({ ...preferences, interior_theme: id, paper_colour: null }) as CSSProperties}>
          <span className="interior-chip"><i /></span><span>{INTERIORS[id].name}</span>
        </button>
      ))}
    </div>
  );
}
