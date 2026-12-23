import { EditHistory } from './history';
import { pageOfOffset, type PageRange } from './pagination';

interface Host {
  body(entryId: string): string | undefined;
  setBody(entryId: string, body: string): void;
  /** Asks for the pages to be drawn again. */
  redraw(): void;
  pages(entryId: string): PageRange[] | undefined;
  /** Turns to a page of an entry. */
  show(entryId: string, page: number): void;
  focusTitle(entryId: string): void;
}
interface Surface { el: HTMLElement; entryId: string; page: number }
interface Caret { entryId: string; offset: number; x?: number }

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const before = (text: string, offset: number) => {
  const slice = text.slice(Math.max(0, offset - 40), offset);
  const last = [...segmenter.segment(slice)].at(-1);
  return offset - (last?.segment.length ?? 0);
};
const after = (text: string, offset: number) => {
  const next = segmenter.segment(text.slice(offset, offset + 40))[Symbol.iterator]().next();
  return offset + (next.done ? 0 : next.value.segment.length);
};

/** Text of a page as the browser currently has it. */
export function readSurface(el: HTMLElement): string {
  if (!el.childNodes.length) return '';
  return Array.from(el.childNodes, (n) => (n.textContent ?? '').replace(/\r/g, '')).join('\n');
}

function pointToOffset(el: HTMLElement, node: Node, offset: number): number {
  if (node === el) {
    let total = 0;
    const kids = Array.from(el.childNodes);
    kids.slice(0, offset).forEach((k) => { total += (k.textContent?.length ?? 0) + 1; });
    return offset >= kids.length ? Math.max(0, total - 1) : total;
  }
  let total = 0;
  for (const kid of Array.from(el.childNodes)) {
    if (kid === node || kid.contains(node)) {
      const r = document.createRange();
      r.setStart(kid, 0); r.setEnd(node, offset);
      return total + r.toString().length;
    }
    total += (kid.textContent?.length ?? 0) + 1;
  }
  return Math.max(0, total - 1);
}

function placeCaret(el: HTMLElement, offset: number) {
  let left = offset;
  const kids = Array.from(el.childNodes);
  const sel = getSelection();
  for (const [i, kid] of kids.entries()) {
    const length = kid.textContent?.length ?? 0;
    if (left <= length || i === kids.length - 1) {
      const text = kid.firstChild;
      if (text instanceof Text) sel?.collapse(text, Math.min(left, text.length));
      else sel?.collapse(kid, 0);
      return;
    }
    left -= length + 1;
  }
  sel?.collapse(el, 0);
}

function caretRect(): DOMRect | null {
  const sel = getSelection();
  if (!sel?.focusNode) return null;
  const r = document.createRange();
  r.setStart(sel.focusNode, sel.focusOffset);
  const rects = r.getClientRects();
  if (rects.length) return rects[rects.length - 1]!;
  const el = sel.focusNode instanceof Element ? sel.focusNode : sel.focusNode.parentElement;
  return el?.getBoundingClientRect() ?? null;
}

/**
 * Writing across physical pages. Each page is its own editable element showing a slice of the entry,
 * but every edit is applied to the whole entry's text. The pages are then laid out again and the caret
 * is put back wherever its character ended up, turning the page if needed.
 */
export class Editor {
  private surfaces = new Map<string, Surface>();
  private histories = new Map<string, EditHistory>();
  private pending: Caret | null = null;
  private asked: string | null = null;
  composing: HTMLElement | null = null;
  private composeStart = '';

  constructor(private host: Host) {}

  attach(s: Surface) {
    const key = `${s.entryId}:${s.page}`;
    this.surfaces.set(key, s);
    return () => { if (this.surfaces.get(key) === s) this.surfaces.delete(key); if (this.composing === s.el) this.composing = null; };
  }

  private range(s: Surface): PageRange { return this.host.pages(s.entryId)?.[s.page] ?? { start: 0, end: 0 }; }
  private selection(s: Surface): [number, number] {
    const sel = getSelection();
    const { start } = this.range(s);
    if (!sel?.rangeCount || !s.el.contains(sel.anchorNode)) return [start, start];
    const r = sel.getRangeAt(0);
    return [start + pointToOffset(s.el, r.startContainer, r.startOffset), start + pointToOffset(s.el, r.endContainer, r.endOffset)];
  }

  /** Called before a focused page is redrawn, so the caret survives reflow and theme changes. */
  remember(s: Surface) {
    if (this.pending || document.activeElement !== s.el) return;
    const at = Number(s.el.dataset.start ?? 0) + (getSelection()?.focusNode && s.el.contains(getSelection()!.focusNode) ? pointToOffset(s.el, getSelection()!.focusNode!, getSelection()!.focusOffset) : 0);
    this.pending = { entryId: s.entryId, offset: at };
  }

  moveTo(entryId: string, offset: number, x?: number) { this.pending = { entryId, offset, x }; this.asked = null; this.settle(); }

  /** Runs after every layout: puts the caret back, or turns to the page it now belongs on. */
  settle() {
    const c = this.pending;
    if (!c || this.composing) return;
    const pages = this.host.pages(c.entryId);
    if (!pages) { this.pending = null; return; }
    const page = pageOfOffset(pages, c.offset);
    const key = `${c.entryId}:${page}`;
    const s = this.surfaces.get(key);
    if (!s) {
      if (this.asked !== key) { this.asked = key; this.host.show(c.entryId, page); }
      return;
    }
    this.pending = null;
    this.asked = null;
    s.el.focus({ preventScroll: true });
    placeCaret(s.el, c.offset - pages[page]!.start);
    if (c.x !== undefined) this.alignTo(s, c);
  }

  settleSoon() { this.host.redraw(); }

  /** Keeps the caret in the same column when an arrow key crosses to another page. */
  private alignTo(s: Surface, c: Caret) {
    const at = caretRect();
    if (!at) return;
    const y = at.top + at.height / 2;
    const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null };
    const box = s.el.getBoundingClientRect();
    const x = Math.min(box.right - 2, Math.max(box.left + 1, box.left + c.x! * box.width));
    const pos = doc.caretPositionFromPoint?.(x, y);
    const node = pos?.offsetNode ?? doc.caretRangeFromPoint?.(x, y)?.startContainer;
    const offset = pos?.offset ?? doc.caretRangeFromPoint?.(x, y)?.startOffset ?? 0;
    if (node && s.el.contains(node)) getSelection()?.collapse(node, offset);
  }

  private replace(entryId: string, from: number, to: number, text: string, caret = from + text.length) {
    const body = this.host.body(entryId);
    if (body === undefined) return;
    const removed = body.slice(from, to);
    if (!removed && !text) return;
    this.history(entryId).record(from, removed, text, to);
    this.pending = { entryId, offset: caret };
    this.asked = null;
    this.host.setBody(entryId, body.slice(0, from) + text + body.slice(to));
  }
  private history(id: string) {
    let h = this.histories.get(id);
    if (!h) this.histories.set(id, (h = new EditHistory()));
    return h;
  }
  private travel(entryId: string, way: 'undo' | 'redo') {
    const step = this.history(entryId)[way](this.host.body(entryId) ?? '');
    if (!step) return;
    this.pending = { entryId, offset: step.caret };
    this.asked = null;
    this.host.setBody(entryId, step.body);
  }

  beforeInput(s: Surface, e: InputEvent) {
    if (this.composing || e.isComposing || e.inputType === 'insertCompositionText') return;
    const body = this.host.body(s.entryId) ?? '';
    let [from, to] = this.selection(s);
    const { start } = this.range(s);
    const type = e.inputType;
    if (type === 'historyUndo' || type === 'historyRedo') { e.preventDefault(); this.travel(s.entryId, type === 'historyUndo' ? 'undo' : 'redo'); return; }
    if (type.startsWith('format') || type === 'insertFromDrop' || type === 'deleteByDrag') { e.preventDefault(); return; }
    const target = e.getTargetRanges?.()[0];
    if (from === to && target && s.el.contains(target.startContainer)) {
      const a = start + pointToOffset(s.el, target.startContainer, target.startOffset);
      const b = start + pointToOffset(s.el, target.endContainer, target.endOffset);
      if (b > a) [from, to] = [a, b];
    }
    if (type.startsWith('insert')) {
      const text = type === 'insertParagraph' || type === 'insertLineBreak' ? '\n'
        : (e.data ?? e.dataTransfer?.getData('text/plain') ?? '').replace(/\r\n?/g, '\n').replace(/\u0000/g, '');
      if (!text && !e.cancelable) return;
      e.preventDefault();
      this.replace(s.entryId, from, to, text);
    } else if (type.startsWith('delete')) {
      e.preventDefault();
      if (from === to) { if (type.includes('Forward')) to = after(body, to); else from = before(body, from); }
      this.replace(s.entryId, from, to, '');
    }
  }

  /** Input methods and mobile keyboards edit the page directly; the change is then read back. */
  sync(s: Surface) {
    const body = this.host.body(s.entryId);
    if (body === undefined) return;
    const start = Number(s.el.dataset.start), end = Number(s.el.dataset.end);
    const slice = body.slice(start, end);
    const tail = end < body.length && slice.endsWith('\n') ? '\n' : '';
    const next = readSurface(s.el) + tail;
    if (next === slice) return;
    const caret = start + (getSelection()?.focusNode && s.el.contains(getSelection()!.focusNode) ? pointToOffset(s.el, getSelection()!.focusNode!, getSelection()!.focusOffset) : 0);
    s.el.dataset.end = String(start + next.length);
    if (!this.composing) {
      this.history(s.entryId).record(start, slice, next, caret);
      this.pending = { entryId: s.entryId, offset: caret };
    }
    this.host.setBody(s.entryId, body.slice(0, start) + next + body.slice(end));
  }
  composeBegin(s: Surface) { this.composing = s.el; this.composeStart = this.host.body(s.entryId) ?? ''; }
  composeEnd(s: Surface) {
    this.sync(s);
    this.composing = null;
    const body = this.host.body(s.entryId) ?? '';
    const start = Number(s.el.dataset.start);
    const focus = getSelection()?.focusNode;
    const caret = start + (focus && s.el.contains(focus) ? pointToOffset(s.el, focus, getSelection()!.focusOffset) : 0);
    if (body !== this.composeStart) {
      const old = this.composeStart;
      let a = 0; while (a < old.length && a < body.length && old[a] === body[a]) a++;
      let b = 0; while (b < old.length - a && b < body.length - a && old.at(-1 - b) === body.at(-1 - b)) b++;
      this.history(s.entryId).record(a, old.slice(a, old.length - b), body.slice(a, body.length - b), a);
    }
    this.pending = { entryId: s.entryId, offset: caret };
    this.asked = null;
  }

  keyDown(s: Surface, e: KeyboardEvent) {
    if (this.composing || e.isComposing) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); this.travel(s.entryId, e.shiftKey ? 'redo' : 'undo'); return; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); this.travel(s.entryId, 'redo'); return; }
    if (e.key === 'Escape') { s.el.blur(); getSelection()?.removeAllRanges(); return; }
    const pages = this.host.pages(s.entryId);
    if (!pages) return;
    const range = pages[s.page]!;
    const body = this.host.body(s.entryId) ?? '';
    const [from, to] = this.selection(s);
    const collapsed = from === to;
    const visibleEnd = range.start + readSurface(s.el).length;
    const last = s.page === pages.length - 1;
    const go = (offset: number, x?: number) => { e.preventDefault(); this.moveTo(s.entryId, offset, x); };

    if (e.key === 'PageDown') { if (!last) go(pages[s.page + 1]!.start); return; }
    if (e.key === 'PageUp') { if (s.page) go(pages[s.page - 1]!.start); return; }
    if (mod && e.key === 'Home') return go(0);
    if (mod && e.key === 'End') return go(body.length);
    if (!collapsed || e.shiftKey || mod || e.altKey) return;
    if (e.key === 'Backspace' && from === range.start && from > 0) { e.preventDefault(); this.replace(s.entryId, before(body, from), from, ''); return; }
    if (e.key === 'Delete' && from >= visibleEnd && !last) { e.preventDefault(); this.replace(s.entryId, from, after(body, from), ''); return; }
    // The space a line wraps on is invisible, so stepping over it should already land overleaf.
    if (e.key === 'ArrowRight' && !last && after(body, from) >= range.end) return go(pages[s.page + 1]!.start);
    if (e.key === 'ArrowLeft' && from === range.start && from > 0) return go(before(body, from));
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const at = caretRect();
    const box = s.el.getBoundingClientRect();
    if (!at) return;
    const x = (at.left - box.left) / box.width;
    const middle = at.top + at.height / 2;
    if (e.key === 'ArrowDown' && !last && s.el.lastElementChild!.getBoundingClientRect().bottom - middle < at.height * 1.1) return go(pages[s.page + 1]!.start, x);
    if (e.key === 'ArrowUp' && middle - box.top < at.height * 1.1) {
      if (s.page === 0) { e.preventDefault(); this.host.focusTitle(s.entryId); return; }
      return go(range.start - 1, x);
    }
  }

  forget() { this.histories.clear(); this.pending = null; this.surfaces.clear(); }
}
