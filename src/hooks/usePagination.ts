import { useEffect, useMemo, useRef, useState } from 'react';
import { type PageMetrics, type PageRange, Paginator, specKey, type TextSpec } from '@/lib/pagination';
import { FONTS, nearestWeight } from '@/lib/themes';
import type { JournalEntry, JournalPreferences } from '@/types/journal';
import type { BookLayout } from './useBookLayout';

export interface EntryLayout {
  pages: PageRange[];
  headerPx: number;
  /** True while only a guess at the number of pages, for entries not yet measured. */
  estimated?: boolean;
}

export type PageRef =
  | { kind: 'flyleaf' | 'title' | 'end' | 'blank' | 'endpaper' }
  | { kind: 'entry'; entryId: string; index: number };

export interface TypeSetting { spec: TextSpec; metrics: PageMetrics; titleSize: number; titleLinePx: number }

export function typeSetting(p: JournalPreferences, b: BookLayout): TypeSetting {
  const fontSize = Math.round(p.font_size * FONTS[p.font_family].scale * 10) / 10;
  const linePx = Math.round(p.font_size * p.line_height);
  const textHeight = b.pageH - b.margin.top - b.margin.bottom;
  const titleSize = Math.round(fontSize * 1.62);
  return {
    spec: { fontFamily: p.font_family, fontSize, fontWeight: nearestWeight(p.font_family, p.font_weight), linePx, letterSpacing: p.letter_spacing, align: p.text_align, indent: p.paragraph_indent },
    metrics: { textWidth: b.pageW - b.margin.outer - b.margin.inner, lines: Math.max(3, Math.floor(textHeight / linePx)) },
    titleSize,
    titleLinePx: Math.round(titleSize * 1.26),
  };
}

/** Lays out the whole journal as one continuous run of numbered pages. */
export function usePagination(entries: JournalEntry[], setting: TypeSetting, currentId: string | null) {
  const paginator = useRef<Paginator | null>(null);
  const cache = useRef(new Map<string, { body: string; title: string; key: string; layout: EntryLayout }>());
  const [fonts, setFonts] = useState(0);
  const [, setTick] = useState(0);
  const { spec, metrics, titleSize, titleLinePx } = setting;
  const key = `${specKey(spec, metrics)}|${fonts}`;

  // Text measured in a fallback face would break in the wrong places, so measure again once fonts arrive.
  useEffect(() => {
    let live = true;
    const bump = () => { if (live) setFonts((n) => n + 1); };
    const needed = [spec.fontWeight, 500].map((w) => `${w} ${spec.fontSize}px "${spec.fontFamily}"`);
    if (needed.some((f) => !document.fonts.check(f))) void Promise.allSettled(needed.map((f) => document.fonts.load(f))).then(bump);
    document.fonts.addEventListener('loadingdone', bump);
    return () => { live = false; document.fonts.removeEventListener('loadingdone', bump); };
  }, [spec.fontFamily, spec.fontSize, spec.fontWeight]);

  useEffect(() => () => { paginator.current?.dispose(); paginator.current = null; cache.current.clear(); }, []);

  const measure = (e: JournalEntry): EntryLayout => {
    const hit = cache.current.get(e.id);
    if (hit && hit.key === key && hit.body === e.body && hit.title === e.title) return hit.layout;
    const p = (paginator.current ??= new Paginator());
    const titleLines = p.countLines(e.title, metrics.textWidth, { fontFamily: `"${spec.fontFamily}", Georgia, serif`, fontSize: `${titleSize}px`, fontWeight: '500' }, titleLinePx);
    const headerLines = Math.min(metrics.lines - 1, Math.ceil((titleLines * titleLinePx + 48) / spec.linePx));
    const pages = p.paginate(e.body, spec, metrics, metrics.lines - headerLines);
    const layout = { pages, headerPx: headerLines * spec.linePx };
    cache.current.set(e.id, { body: e.body, title: e.title, key, layout });
    return layout;
  };

  const layouts = new Map<string, EntryLayout>();
  let waiting = false;
  const deadline = performance.now() + 24;
  const current = entries.find((e) => e.id === currentId);
  if (current) layouts.set(current.id, measure(current));
  for (const e of entries) {
    if (layouts.has(e.id)) continue;
    const hit = cache.current.get(e.id);
    const ready = hit && hit.key === key && hit.body === e.body && hit.title === e.title;
    if (ready || performance.now() < deadline) layouts.set(e.id, measure(e));
    else {
      waiting = true;
      const perPage = (metrics.textWidth / (spec.fontSize * 0.42)) * metrics.lines;
      const count = hit?.layout.pages.length ?? Math.max(1, Math.ceil(e.body.length / perPage));
      layouts.set(e.id, { pages: Array.from({ length: count }, () => ({ start: 0, end: 0 })), headerPx: 0, estimated: true });
    }
  }
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setTick((n) => n + 1), 8);
    return () => clearTimeout(t);
  });

  const shape = entries.map((e) => `${e.id}:${layouts.get(e.id)!.pages.length}`).join();
  const { flat, firstPage } = useMemo(() => {
    const flat: PageRef[] = [{ kind: 'title' }];
    const firstPage = new Map<string, number>();
    for (const part of shape ? shape.split(',') : []) {
      const [entryId, count] = part.split(':') as [string, string];
      firstPage.set(entryId, flat.length);
      for (let index = 0; index < Number(count); index++) flat.push({ kind: 'entry', entryId, index });
    }
    flat.push({ kind: 'end' });
    if (flat.length % 2 === 0) flat.push({ kind: 'blank' });
    return { flat, firstPage };
  }, [shape]);

  /** Exact layout for a page about to be shown, measured now if it was only estimated. */
  const layoutOf = (id: string): EntryLayout | undefined => {
    const layout = layouts.get(id);
    if (!layout?.estimated) return layout;
    const entry = entries.find((e) => e.id === id);
    return entry && measure(entry);
  };

  return { layoutOf, flat, firstPage };
}
