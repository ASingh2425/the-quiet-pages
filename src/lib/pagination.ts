import type { TextAlign } from '@/types/journal';

/** A page's slice of an entry's body. A page that ends between paragraphs keeps the line break. */
export interface PageRange { start: number; end: number }

export interface TextSpec {
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  /** Whole pixels, so text always sits on the ruled lines. */
  linePx: number;
  letterSpacing: number;
  align: TextAlign;
  indent: number;
}

export interface PageMetrics { textWidth: number; lines: number }

export interface Paragraph { text: string; /** begins mid-paragraph */ continued: boolean; /** carries on overleaf */ flows: boolean }

export const specKey = (s: TextSpec, m: PageMetrics) => Object.values(s).join('|') + '|' + Object.values(m).join('|');

export function applyTextSpec(el: HTMLElement, s: TextSpec) {
  Object.assign(el.style, {
    fontFamily: `"${s.fontFamily}", Georgia, serif`, fontSize: `${s.fontSize}px`, fontWeight: String(s.fontWeight),
    lineHeight: `${s.linePx}px`, letterSpacing: `${s.letterSpacing}px`, textAlign: s.align,
  });
}

/** The paragraphs visible on one page. */
export function paragraphsOf(body: string, range: PageRange): Paragraph[] {
  let text = body.slice(range.start, range.end);
  const isLast = range.end >= body.length;
  const flows = !isLast && !text.endsWith('\n');
  if (!isLast && !flows) text = text.slice(0, -1);
  const continued = range.start > 0 && body[range.start - 1] !== '\n';
  const parts = text.split('\n');
  return parts.map((t, i) => ({ text: t, continued: i === 0 && continued, flows: i === parts.length - 1 && flows }));
}

/** Builds paragraph elements. The measurer and the visible page share this, so line breaks always agree. */
export function renderParagraphs(host: HTMLElement, paragraphs: Paragraph[], indentPx: number) {
  host.replaceChildren(...paragraphs.map((p) => {
    const el = document.createElement('div');
    el.className = 'para';
    if (indentPx && !p.continued) el.style.textIndent = `${indentPx}px`;
    if (p.flows) el.dataset.flows = '';
    if (p.text) el.textContent = p.text; else el.append(document.createElement('br'));
    return el;
  }));
}

/** The page holding a caret offset. An offset on a boundary belongs to the later page. */
export function pageOfOffset(pages: PageRange[], offset: number): number {
  let page = 0;
  for (let i = 1; i < pages.length && pages[i]!.start <= offset; i++) page = i;
  return page;
}

/**
 * Splits whole lines into pages.
 * `lineStarts(n)` gives the body offset at which line n begins.
 */
export function splitLines(totalLines: number, firstPageLines: number, pageLines: number, lineStarts: (line: number) => number, bodyLength: number): PageRange[] {
  const pages: PageRange[] = [];
  let line = 0;
  let start = 0;
  while (true) {
    line += Math.max(1, pages.length === 0 ? firstPageLines : pageLines);
    if (line >= totalLines) { pages.push({ start, end: bodyLength }); return pages; }
    const end = lineStarts(line);
    pages.push({ start, end });
    start = end;
  }
}

/** Measures real browser layout off-screen to find where each physical page ends. */
export class Paginator {
  private host: HTMLDivElement;
  private range = document.createRange();

  constructor() {
    this.host = document.createElement('div');
    this.host.className = 'page-text';
    this.host.setAttribute('aria-hidden', 'true');
    Object.assign(this.host.style, {
      position: 'absolute', left: '0', top: '0', visibility: 'hidden', pointerEvents: 'none', contain: 'layout style', height: 'auto',
    });
    // Zero-sized clip so long entries never create a scrollbar.
    const clip = document.createElement('div');
    clip.dataset.measurer = '';
    Object.assign(clip.style, { position: 'fixed', left: '0', top: '0', width: '0', height: '0', overflow: 'hidden' });
    clip.append(this.host);
    document.body.append(clip);
  }

  paginate(body: string, spec: TextSpec, metrics: PageMetrics, firstPageLines: number): PageRange[] {
    const { host } = this;
    host.style.width = `${metrics.textWidth}px`;
    applyTextSpec(host, spec);
    renderParagraphs(host, paragraphsOf(body, { start: 0, end: body.length }), spec.indent * spec.fontSize);
    const paras = Array.from(host.children) as HTMLElement[];
    const firstLine: number[] = [];
    const offsets: number[] = [];
    let total = 0;
    let offset = 0;
    for (const p of paras) {
      firstLine.push(total);
      offsets.push(offset);
      total += Math.max(1, Math.round(p.offsetHeight / spec.linePx));
      offset += (p.firstChild instanceof Text ? p.firstChild.length : 0) + 1;
    }
    let cursor = 0;
    const pages = splitLines(total, firstPageLines, metrics.lines, (line) => {
      while (cursor + 1 < paras.length && firstLine[cursor + 1]! <= line) cursor++;
      return offsets[cursor]! + this.offsetOfLine(paras[cursor]!, line - firstLine[cursor]!, spec.linePx);
    }, body.length);
    host.replaceChildren(); // journal text should not linger in the measurer
    return pages;
  }

  /** Lines a one-paragraph piece of text (a title) wraps to. */
  countLines(text: string, width: number, style: Partial<CSSStyleDeclaration>, linePx: number): number {
    const el = document.createElement('div');
    Object.assign(el.style, style, { width: `${width}px`, lineHeight: `${linePx}px`, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', position: 'absolute' });
    el.textContent = text || 'x';
    this.host.append(el);
    const lines = Math.round(el.offsetHeight / linePx);
    el.remove();
    return Math.max(1, lines);
  }

  private offsetOfLine(para: HTMLElement, line: number, linePx: number): number {
    if (line === 0) return 0;
    const node = para.firstChild as Text;
    const top = para.getBoundingClientRect().top;
    const lineAt = (i: number): number => {
      for (let k = i; k >= 0; k--) {
        this.range.setStart(node, k); this.range.setEnd(node, k + 1);
        const rects = this.range.getClientRects();
        const r = rects[rects.length - 1];
        if (r) return Math.floor((r.top + r.height / 2 - top) / linePx);
      }
      return 0;
    };
    let lo = 0, hi = node.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (lineAt(mid) >= line) hi = mid; else lo = mid + 1;
    }
    return lo;
  }

  dispose() { this.host.parentElement?.remove(); }
}
