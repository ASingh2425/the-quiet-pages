import type { MotionValue } from 'framer-motion';
import { type ReactNode, useLayoutEffect, useRef } from 'react';

interface Props {
  pageW: number;
  pageH: number;
  single: boolean;
  /** 0: the leaf lies on the right. 1: it lies on the left. */
  progress: MotionValue<number>;
  /** Real pages, drawn on the two sides of the turning leaf. */
  front: ReactNode;
  back: ReactNode;
  /** The page still lying under the leaf, which the turn has not uncovered yet. */
  still?: { side: 'left' | 'right'; page: ReactNode };
}

/** Overlap between neighbouring strips, in pixels. */
const SEAM = 0.35;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * One curved leaf of paper. The page is cut into narrow vertical strips, each hinged to the one before,
 * so it bends as it turns: the outer edge is lifted first and, on the way down, trails behind.
 * Every strip carries its slice of the actual journal page and is lit by its own angle to the lamp.
 */
export function PageFlip({ pageW, pageH, single, progress, front, back, still }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const source = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const [frontPage, backPage] = Array.from(source.current!.children) as HTMLElement[];
    const sheet = root.current!.querySelector<HTMLElement>('.turning-leaf')!;
    const castLeft = root.current!.querySelector<HTMLElement>('.cast-left');
    const castRight = root.current!.querySelector<HTMLElement>('.cast-right')!;
    const n = single ? 9 : 13;
    const w = pageW / n;
    const strips: { el: HTMLElement; front: HTMLElement; back: HTMLElement }[] = [];
    sheet.replaceChildren();
    let parent = sheet;
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div');
      el.className = 'strip';
      Object.assign(el.style, { left: i ? `${w}px` : '0', width: `${w}px`, height: `${pageH}px` });
      const make = (page: HTMLElement, side: string, offset: number) => {
        const face = document.createElement('div');
        face.className = `face ${side}`;
        // Neighbouring strips overlap by a hair so no seam shows between them.
        face.style.width = `${w + (i < n - 1 ? SEAM : 0)}px`;
        const copy = page.cloneNode(true) as HTMLElement;
        Object.assign(copy.style, { left: `${offset}px`, width: `${pageW}px`, height: `${pageH}px` });
        const shade = document.createElement('div');
        shade.className = 'shade';
        face.append(copy, shade);
        el.append(face);
        return shade;
      };
      strips.push({
        el,
        front: make(frontPage!, 'face-front', -i * w),
        back: make(backPage!, 'face-back', -(pageW - (i + 1) * w - (i < n - 1 ? SEAM : 0))),
      });
      parent.append(el);
      parent = el;
    }

    const angles = new Array<number>(n).fill(0);
    const draw = (e: number) => {
      const t = clamp(e, 0, 1);
      const bend = 1.22 * Math.sin(2 * Math.PI * t) + 0.16 * Math.sin(Math.PI * t);
      let previous = 0, x = 0;
      strips.forEach((s, i) => {
        const u = (i + 0.5) / n;
        const angle = clamp(Math.PI * t + bend * (u - 0.4), 0, Math.PI);
        s.el.style.transform = `rotateY(${((previous - angle) * 180) / Math.PI}deg)`;
        previous = angle;
        x += Math.cos(angle) / n;
        angles[i] = angle;
      });
      // Lamp above and to the left. Paper facing away from it falls into shade; each strip blends into the next.
      const lit = (a: number) => 0.35 * Math.sin(a) + 0.94 * Math.cos(a);
      strips.forEach((s, i) => {
        const inner = (angles[i]! + angles[Math.max(0, i - 1)]!) / 2;
        const outer = (angles[i]! + angles[Math.min(n - 1, i + 1)]!) / 2;
        const dim = (a: number, side: 1 | -1) => clamp((0.94 - side * lit(a)) * (side === 1 ? 0.5 : 0.36), 0, 0.5).toFixed(3);
        s.front.style.background = `linear-gradient(90deg, rgb(42 20 7 / ${dim(inner, 1)}), rgb(42 20 7 / ${dim(outer, 1)}))`;
        s.back.style.background = `linear-gradient(90deg, rgb(42 20 7 / ${dim(outer, -1)}), rgb(42 20 7 / ${dim(inner, -1)}))`;
      });
      const lift = Math.sin(Math.PI * t);
      castRight.style.opacity = String(lift * 0.85);
      castRight.style.transform = `scaleX(${clamp(x + 0.3 * lift, 0.04, 1)})`;
      if (castLeft) {
        castLeft.style.opacity = String(lift * 0.8);
        castLeft.style.transform = `scaleX(${clamp(-x + 0.24 * lift, 0.04, 1)})`;
      }
    };
    draw(progress.get());
    return progress.on('change', draw);
    // The leaf is a snapshot of two pages: it is built once per turn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flip" ref={root} aria-hidden="true" inert style={{ width: single ? pageW : pageW * 2, height: pageH }}>
      <div ref={source} hidden><div className="face-page">{front}</div><div className="face-page">{back}</div></div>
      {still && <div className="still" style={{ left: still.side === 'right' && !single ? pageW : 0, width: pageW, height: pageH }}>{still.page}</div>}
      {!single && <div className="cast cast-left" style={{ width: pageW, left: 0 }} />}
      <div className="cast cast-right" style={{ width: pageW, left: single ? 0 : pageW }} />
      <div className="turning-leaf" style={{ left: single ? 0 : pageW }} />
    </div>
  );
}
