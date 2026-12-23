import { useEffect, useLayoutEffect, useRef } from 'react';
import { type Editor, readSurface } from '@/lib/editor';
import { applyTextSpec, type PageRange, type Paragraph, paragraphsOf, renderParagraphs, type TextSpec } from '@/lib/pagination';

interface Props {
  editor: Editor;
  entryId: string;
  page: number;
  pageLabel: string;
  body: string;
  range: PageRange;
  spec: TextSpec;
  height: number;
}

const inEditor = (e: Event, el: HTMLElement) => e.target === el;

/** The part of a page you write on. It shows one slice of the entry; the Editor owns the text. */
export function WritingSurface({ editor, entryId, page, pageLabel, body, range, spec, height }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const drawn = useRef('');

  useLayoutEffect(() => {
    const el = ref.current!;
    applyTextSpec(el, spec);
    if (editor.composing === el) return;
    const paragraphs: Paragraph[] = paragraphsOf(body, range);
    const want = JSON.stringify([paragraphs, spec.indent * spec.fontSize]);
    const text = paragraphs.map((p) => p.text).join('\n');
    if (want !== drawn.current || readSurface(el) !== text) {
      editor.remember({ el, entryId, page });
      renderParagraphs(el, paragraphs, spec.indent * spec.fontSize);
      drawn.current = want;
    }
    el.dataset.start = String(range.start);
    el.dataset.end = String(range.end);
    el.toggleAttribute('data-empty', body.length === 0);
  });

  useLayoutEffect(() => editor.attach({ el: ref.current!, entryId, page }), [editor, entryId, page]);

  useEffect(() => {
    const el = ref.current!;
    const s = { el, entryId, page };
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
      const guarded = (e: HTMLElementEventMap[K]) => { if (inEditor(e, el)) fn(e); };
      el.addEventListener(type, guarded);
      return () => el.removeEventListener(type, guarded);
    };
    const off = [
      on('beforeinput', (e) => editor.beforeInput(s, e as InputEvent)),
      on('input', () => editor.sync(s)),
      on('keydown', (e) => editor.keyDown(s, e)),
      on('compositionstart', () => editor.composeBegin(s)),
      on('compositionend', () => { editor.composeEnd(s); drawn.current = ''; editor.settleSoon(); }),
    ];
    return () => off.forEach((fn) => fn());
  }, [editor, entryId, page]);

  return (
    <div ref={ref} className="page-text writing" style={{ height }} contentEditable suppressContentEditableWarning spellCheck
      role="textbox" aria-multiline="true" aria-label={pageLabel} data-placeholder="Begin writing" />
  );
}

/** The same text, drawn for a turning leaf. */
export function StillText({ body, range, spec }: { body: string; range: PageRange; spec: TextSpec }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    applyTextSpec(ref.current!, spec);
    renderParagraphs(ref.current!, paragraphsOf(body, range), spec.indent * spec.fontSize);
  });
  return <div ref={ref} className="page-text" />;
}
