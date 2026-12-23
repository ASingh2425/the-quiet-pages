import { memo } from 'react';
import type { InteriorTheme } from '@/types/journal';

function Fern() {
  const fronds = Array.from({ length: 17 }, (_, i) => i);
  return (
    <svg className="fern" viewBox="0 0 160 230" aria-hidden="true">
      <path d="M20 226 C 60 170 92 100 126 12" fill="none" stroke="currentColor" strokeWidth="1.6" />
      {fronds.map((i) => {
        const t = i / 17;
        const x = 20 + 40 * 3 * t * (1 - t) ** 2 + 72 * 3 * t * t * (1 - t) + 106 * t ** 3 + 0;
        const y = 226 - 56 * 3 * t * (1 - t) ** 2 - 126 * 3 * t * t * (1 - t) - 214 * t ** 3;
        const s = Math.sin((t * 0.86 + 0.14) * Math.PI) * 1.05 + 0.12;
        return [-1, 1].map((side) => (
          <path key={`${i}${side}`} transform={`translate(${x} ${y}) rotate(${-62 + side * 58}) scale(${s})`} fill="currentColor"
            d="M0 0 C 8 -5 13 -8 18 -5 C 22 -9 28 -9 31 -4 C 36 -7 42 -5 46 0 C 42 4 36 5 31 3 C 27 7 22 7 18 4 C 12 7 7 4 0 0Z" />
        ));
      })}
    </svg>
  );
}

/** Printed or aged detail that belongs to an interior theme. */
export const PageOrnament = memo(function PageOrnament({ theme, side }: { theme: InteriorTheme; side: 'left' | 'right' }) {
  return (
    <div className={`ornament ornament-${theme} on-${side}`} aria-hidden="true">
      {theme === 'botanical' && <Fern />}
      {(theme === 'soft-blush' || theme === 'midnight') && <span className="frame" />}
    </div>
  );
});
