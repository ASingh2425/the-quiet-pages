import { formatLong, formatShort, greeting, toISODate } from '@/lib/dates';
import type { JournalEntry } from '@/types/journal';

interface Props { live: boolean; count: number; recent?: JournalEntry; onNew: () => void; onContinue: () => void; onContents: () => void }

/** The first page: a greeting, today's date and somewhere to begin. */
export function TitlePage({ live, count, recent, onNew, onContinue, onContents }: Props) {
  const item = (label: string, note: string, onClick: () => void) =>
    live ? <button type="button" onClick={onClick}><span>{label}</span><em>{note}</em></button> : <div className="as-button"><span>{label}</span><em>{note}</em></div>;
  return (
    <div className="title-page">
      <p className="greeting">{greeting()}</p>
      <p className="today">{formatLong(toISODate(new Date()))}</p>
      <svg className="rule-mark" viewBox="0 0 120 12" aria-hidden="true"><path d="M0 6H48M72 6H120" stroke="currentColor" /><path d="M60 1l5 5-5 5-5-5Z" fill="currentColor" /></svg>
      <div className="title-actions">
        {item('Begin a new entry', 'on a fresh page', onNew)}
        {recent && item('Return to your last entry', `${recent.title || 'Untitled'}, ${formatShort(recent.entry_date)}`, onContinue)}
        {count > 0 && item('Look through the contents', count === 1 ? 'one entry' : `${count} entries`, onContents)}
      </div>
    </div>
  );
}
