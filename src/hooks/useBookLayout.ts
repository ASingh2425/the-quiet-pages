import { useEffect, useState } from 'react';

export interface BookLayout {
  mode: 'spread' | 'single';
  /** Page size in book units, before scaling. Text is laid out in these units. */
  pageW: number;
  pageH: number;
  scale: number;
  margin: { top: number; bottom: number; outer: number; inner: number };
}

export function computeLayout(vw: number, vh: number, drawer: boolean): BookLayout {
  const phone = vw < 700 || vh < 460;
  if (phone) {
    const pageW = Math.min(vw - 26, 620);
    const low = vh < 460;
    const pageH = Math.max(230, vh - (drawer ? Math.round(vh * 0.5) + 24 : low ? 84 : 162));
    const side = pageW < 400 ? 24 : 40;
    return { mode: 'single', pageW, pageH, scale: 1, margin: { top: low ? 16 : 30, bottom: low ? 34 : 44, outer: side, inner: side + 8 } };
  }
  const availW = vw - (drawer ? Math.min(400, vw * 0.42) : 0) - 72;
  const availH = vh - 142;
  const fit = (w: number, h: number) => Math.min(availW / (w * 2 + 30), availH / (h + 24), 1.45);
  // The page keeps one size while the book scales to the window, so resizing does not reflow the journal.
  const compact = Math.min((vw - 72) / 1030, availH / 714) < 0.8;
  const small = 390;
  // On an upright tablet the pages grow taller to use the desk.
  const tall = Math.round(Math.min(660, Math.max(570, availH / Math.min(1, availW / (small * 2 + 30)) - 24)));
  const [pageW, pageH] = compact ? [small, tall] : [500, 690];
  const margin = compact ? { top: 38, bottom: 46, outer: 38, inner: 44 } : { top: 48, bottom: 58, outer: 52, inner: 60 };
  return { mode: 'spread', pageW, pageH, scale: Math.max(0.45, fit(pageW, pageH)), margin };
}

/** Follows the window, but ignores the on-screen keyboard so pages do not reflow while writing. */
export function useBookLayout(drawer: boolean): BookLayout {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const onResize = () => setSize((old) => {
      const w = window.innerWidth, h = window.innerHeight;
      const typing = document.activeElement?.matches('[contenteditable], textarea, input');
      if (w === old.w && typing && h < old.h && matchMedia('(pointer: coarse)').matches) return old;
      return w === old.w && h === old.h ? old : { w, h };
    });
    window.addEventListener('resize', onResize);
    document.addEventListener('focusout', onResize);
    return () => { window.removeEventListener('resize', onResize); document.removeEventListener('focusout', onResize); };
  }, []);
  return computeLayout(size.w, size.h, drawer);
}
