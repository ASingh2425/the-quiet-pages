import { Trash2 } from 'lucide-react';
import { type KeyboardEvent, useState } from 'react';
import { MiniCalendar } from '@/components/archive/JournalCalendar';
import { Popover } from '@/components/ui/primitives';
import type { TypeSetting } from '@/hooks/usePagination';
import { formatLong } from '@/lib/dates';
import { type EntryContent, type JournalEntry, MOODS } from '@/types/journal';

interface Props {
  entry: JournalEntry;
  setting: TypeSetting;
  height: number;
  /** Absent on a turning leaf, which is only a picture of the page. */
  edit?: (patch: Partial<EntryContent>) => void;
  onEnterBody?: () => void;
  onDelete?: () => void;
}

const tagText = (tags: string[]) => tags.map((t) => `#${t}`).join('  ');

function TagEditor({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const next = draft.split(',').map((t) => t.trim().replace(/^#+/, '').toLowerCase().slice(0, 40)).filter((t) => t && !tags.includes(t));
    if (next.length) onChange([...tags, ...new Set(next)].slice(0, 24));
    setDraft('');
  };
  return (
    <div className="tag-editor">
      {tags.length > 0 && <div className="chips">{tags.map((t) => <button key={t} type="button" onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Remove tag ${t}`}>{t} <span aria-hidden="true">×</span></button>)}</div>}
      <form onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="line-input" aria-label="New tag" placeholder="Add a tag" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={add} />
      </form>
    </div>
  );
}

export function EntryHeader({ entry, setting, height, edit, onEnterBody, onDelete }: Props) {
  const { spec, titleSize, titleLinePx } = setting;
  const font = { fontFamily: `"${spec.fontFamily}", Georgia, serif` };
  const titleStyle = { ...font, fontSize: titleSize, lineHeight: `${titleLinePx}px` };
  if (!edit) {
    return (
      <header className="entry-header" style={{ height, ...font }}>
        <div className="entry-date"><span>{formatLong(entry.entry_date)}</span></div>
        <div className={entry.title ? 'entry-title' : 'entry-title faint'} style={titleStyle}>{entry.title || 'Untitled'}</div>
        <div className="entry-meta"><span className={entry.mood ? '' : 'faint'}>{entry.mood ?? 'Mood'}</span><span className={entry.tags.length ? 'tags' : 'tags faint'}>{tagText(entry.tags) || 'Tags'}</span></div>
      </header>
    );
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (e.key === 'Enter' || (e.key === 'ArrowDown' && el.selectionEnd === el.value.length)) { e.preventDefault(); onEnterBody?.(); }
    if (e.key === 'Escape') el.blur();
  };
  return (
    <header className="entry-header" style={{ height, ...font }}>
      <div className="entry-date">
        <Popover label="Entry date" trigger={<button type="button" aria-label={`Date: ${formatLong(entry.entry_date)}. Change`}>{formatLong(entry.entry_date)}</button>}>
          <MiniCalendar value={entry.entry_date} onPick={(entry_date) => edit({ entry_date })} />
        </Popover>
        {onDelete && <button type="button" className="entry-delete" aria-label="Delete this entry" onClick={onDelete}><Trash2 size={14} strokeWidth={1.5} /></button>}
      </div>
      <textarea className="entry-title" data-title-for={entry.id} style={titleStyle} rows={1} maxLength={200} value={entry.title} placeholder="Untitled" aria-label="Entry title"
        onChange={(e) => edit({ title: e.target.value.replace(/\s*\n\s*/g, ' ') })} onKeyDown={onKey} />
      <div className="entry-meta">
        <Popover label="Mood" trigger={<button type="button" className={entry.mood ? '' : 'faint'} aria-label={entry.mood ? `Mood: ${entry.mood}. Change` : 'Add a mood'}>{entry.mood ?? 'Mood'}</button>}>
          <div className="mood-list" role="group" aria-label="Mood">
            {MOODS.map((m) => <button key={m} type="button" aria-pressed={entry.mood === m} onClick={() => edit({ mood: entry.mood === m ? null : m })}>{m}</button>)}
          </div>
        </Popover>
        <Popover label="Tags" trigger={<button type="button" className={entry.tags.length ? 'tags' : 'tags faint'} aria-label={entry.tags.length ? `Tags: ${entry.tags.join(', ')}. Change` : 'Add tags'}>{tagText(entry.tags) || 'Tags'}</button>}>
          <TagEditor tags={entry.tags} onChange={(tags) => edit({ tags })} />
        </Popover>
      </div>
    </header>
  );
}
