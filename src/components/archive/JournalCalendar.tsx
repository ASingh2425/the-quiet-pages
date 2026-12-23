import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { formatLong, formatMonth, fromISODate, monthGrid, toISODate } from '@/lib/dates';

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export function MiniCalendar({ value, marks, onPick }: { value: string | null; marks?: Map<string, number>; onPick: (iso: string) => void }) {
  const start = value ? fromISODate(value) : new Date();
  const [month, setMonth] = useState(() => new Date(start.getFullYear(), start.getMonth(), 1));
  const move = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const today = toISODate(new Date());
  return (
    <div className="calendar">
      <div className="calendar-head">
        <button type="button" aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft size={16} /></button>
        <span aria-live="polite">{formatMonth(month)}</span>
        <button type="button" aria-label="Next month" onClick={() => move(1)}><ChevronRight size={16} /></button>
      </div>
      <div className="calendar-grid">
        {DAYS.map((d) => <span key={d} className="calendar-day" aria-hidden="true">{d}</span>)}
        {monthGrid(month.getFullYear(), month.getMonth()).map((iso) => {
          const d = fromISODate(iso);
          const n = marks?.get(iso) ?? 0;
          return (
            <button key={iso} type="button" className={[d.getMonth() === month.getMonth() ? '' : 'outside', iso === today ? 'today' : '', n ? 'marked' : ''].join(' ')}
              aria-pressed={iso === value} aria-label={`${formatLong(iso)}${marks ? `, ${n || 'no'} ${n === 1 ? 'entry' : 'entries'}` : ''}`} onClick={() => onPick(iso)}>{d.getDate()}</button>
          );
        })}
      </div>
    </div>
  );
}
