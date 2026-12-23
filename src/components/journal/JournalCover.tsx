import { type MotionValue, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import type { PointerEvent, ReactNode } from 'react';
import type { CoverTheme } from '@/types/journal';
import { CoverArt } from './CoverArt';
import { JournalSpine } from './JournalSpine';

interface Props {
  theme: CoverTheme;
  pageW: number;
  pageH: number;
  single: boolean;
  /** Number of written pages; a fuller journal is a thicker one. */
  pageCount: number;
  /** 0 closed, 1 open flat. */
  progress: MotionValue<number>;
  locked: boolean;
  onOpen?: () => void;
  /** What lies on the inside of the cover and on top of the page block. */
  inside: ReactNode;
  block: ReactNode;
}

/** The book as a solid object: boards, spine, page block and clasp, hinged at the spine. */
export function JournalCover({ theme, pageW, pageH, single, pageCount, progress, locked, onOpen, inside, block }: Props) {
  const reduced = useReducedMotion();
  const depth = 60 + Math.min(44, pageCount * 0.4);
  const px = useMotionValue(0), py = useMotionValue(0), press = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 90, damping: 16 }), sy = useSpring(py, { stiffness: 90, damping: 16 });
  const sp = useSpring(press, { stiffness: 380, damping: 22 });

  const flatten = useTransform(progress, [0, 0.55], [1, 0]);
  const rotateX = useTransform([flatten, sy], ([f, y]: number[]) => f! * (31 + y! * -6));
  const rotateY = useTransform([flatten, sx], ([f, x]: number[]) => f! * (19 + x! * 7));
  const rotateZ = useTransform(flatten, (f) => f * -5);
  // A closed book sits centred; its spine moves to the middle of the desk as it opens.
  const x = useTransform(progress, [0, 0.8], [single ? 0 : -pageW / 2, 0]);
  const z = useTransform(sp, (v) => v * -26);
  const cover = useTransform(progress, (p) => {
    const t = Math.min(1, Math.max(0, (p - 0.06) / 0.94));
    return -180 * (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  });
  const shade = useTransform(cover, (a) => Math.max(0, 0.62 * (1 - Math.abs(a) / 120)));
  const insideShade = useTransform(cover, (a) => Math.max(0, 0.55 * (1 - (Math.abs(a) - 90) / 90)));
  // The block's depth is drawn in as the view moves overhead, so the boards end where the open book has them.
  const settle = useTransform(progress, [0.2, 0.75], [1, 0.02]);
  const openShadow = useTransform(progress, [0.5, 1], [0, 1]);
  const shadow = useTransform(progress, [0, 0.6], [1, 0]);

  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (reduced || e.pointerType === 'touch') return;
    const b = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - b.left) / b.width * 2 - 1);
    py.set((e.clientY - b.top) / b.height * 2 - 1);
  };
  const box = { width: pageW, height: pageH };

  return (
    <div className="book3d" style={{ width: single ? pageW : pageW * 2, height: pageH }}>
      {!single && <motion.div className="open-shadow" style={{ opacity: openShadow }} />}
      <motion.div className="book3d-body" style={{ x, z, rotateX, rotateY, rotateZ }}>
        <motion.div className="desk-shadow" style={{ ...box, left: single ? 0 : pageW, z: -depth - 14, opacity: shadow }} />
        <div className="solid" style={{ left: single ? 0 : pageW, ...box }}>
          <motion.div className="book-block" style={{ scaleZ: settle }}>
            <div className="board back-board" style={{ transform: `translateZ(${-depth - 8}px)` }} />
            <div className="board-edge board-edge-bottom" style={{ transform: `translateZ(${-depth}px) rotateX(-90deg)` }} />
            <div className="board-edge board-edge-right" style={{ transform: `translateZ(${-depth}px) rotateY(90deg)` }} />
            <div className="block-side block-bottom" style={{ height: depth }} />
            <div className="block-side block-right" style={{ width: depth }} />
            <div className="spine-wrap" style={{ width: depth + 16 }}><JournalSpine /></div>
          </motion.div>
          <div className="block-top">{block}<motion.div className="under-cover" style={{ opacity: shade }} /></div>
          <motion.div className="leaf" style={{ rotateY: cover }}>
            <div className="leaf-side leaf-front"><CoverArt theme={theme} /></div>
            <div className="leaf-side leaf-back">
              <div className="leaf-back-page">{inside}</div>
              <motion.div className="under-cover" style={{ opacity: insideShade }} />
            </div>
            <div className="board-edge board-edge-bottom lid" />
            <div className="board-edge board-edge-right lid" />
            <motion.div className="clasp" aria-hidden="true" initial={false} style={{ z: 11 }} animate={locked ? { x: 0, opacity: 1, rotateY: 0 } : { x: 40, opacity: 0, rotateY: 70 }} transition={{ duration: reduced ? 0 : 0.7, ease: [0.5, 0, 0.2, 1] }}>
              <span className="clasp-strap" /><span className="clasp-plate"><i /></span>
            </motion.div>
          </motion.div>
        </div>
      </motion.div>
      {onOpen && (
        <button type="button" className="open-target" aria-label="Open the journal" style={{ left: single ? 0 : pageW / 2, ...box }}
          onPointerMove={onMove} onPointerLeave={() => { px.set(0); py.set(0); press.set(0); }}
          onPointerDown={() => press.set(1)} onPointerUp={() => press.set(0)} onClick={() => { px.set(0); py.set(0); onOpen(); }} />
      )}
    </div>
  );
}
