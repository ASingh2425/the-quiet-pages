import type { ReactNode } from 'react';
import type { BookLayout } from '@/hooks/useBookLayout';
import type { TypeSetting } from '@/hooks/usePagination';
import type { JournalPreferences } from '@/types/journal';
import { PageOrnament } from './PageOrnament';

interface Props {
  side: 'left' | 'right';
  layout: BookLayout;
  setting: TypeSetting;
  preferences: JournalPreferences;
  number?: number;
  /** Plain pages (flyleaf, title page) carry no ruling. */
  plain?: boolean;
  /** Height of an entry's heading; ruling starts below it. */
  headPx?: number;
  children?: ReactNode;
}

/** One sheet of paper: colour, texture, ruling, stains, the curve into the spine and a page number. */
export function JournalPage({ side, layout, setting, preferences, number, plain, headPx = 0, children }: Props) {
  const { pageW: w, pageH: h, margin } = layout;
  const { linePx, fontSize } = setting.spec;
  const rows = setting.metrics.lines * linePx;
  const inner = side === 'left' ? 'right' : 'left';
  // Page edges dip where the paper bends down into the binding.
  const d = layout.mode === 'single'
    ? `M0 5 C ${w * 0.08} 1 ${w * 0.3} 0 ${w} 1 V ${h - 1} C ${w * 0.3} ${h} ${w * 0.08} ${h - 1} 0 ${h - 5} Z`
    : side === 'left'
      ? `M1 3 Q 0 3 0 4 V ${h - 4} Q 0 ${h - 3} 1 ${h - 3} C ${w * 0.45} ${h - 1} ${w * 0.86} ${h + 1} ${w} ${h - 8} V 8 C ${w * 0.86} -1 ${w * 0.45} 1 1 3 Z`
      : `M${w - 1} 3 Q ${w} 3 ${w} 4 V ${h - 4} Q ${w} ${h - 3} ${w - 1} ${h - 3} C ${w * 0.55} ${h - 1} ${w * 0.14} ${h + 1} 0 ${h - 8} V 8 C ${w * 0.14} -1 ${w * 0.55} 1 ${w - 1} 3 Z`;
  const padding = { top: margin.top, [side]: margin.outer, [inner]: margin.inner } as Record<string, number>;
  const rule = Math.round(linePx / 2 + fontSize * 0.3 + 4);
  return (
    <div className={`paper paper-${side}`} style={{ width: w, height: h, clipPath: `path("${d}")` }}>
      <div className="paper-grain" />
      <PageOrnament theme={preferences.interior_theme} side={side} />
      {!plain && preferences.paper_style !== 'blank' && (
        <div className={`ruling ruling-${preferences.paper_style}`} style={{ ...padding, top: margin.top + headPx, height: rows - headPx, ['--line' as string]: `${linePx}px`, ['--rule-at' as string]: `${rule}px` }} />
      )}
      <div className="paper-content" style={{ ...padding, bottom: margin.bottom - 20 }}>{children}</div>
      {number !== undefined && <div className="page-number" aria-hidden="true">{number}</div>}
      <div className="paper-light" />
    </div>
  );
}
