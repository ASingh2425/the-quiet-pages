import { memo } from 'react';
import type { CoverTheme } from '@/types/journal';

const Frame = ({ inset, r = 0, w = 1.6 }: { inset: number; r?: number; w?: number }) => (
  <rect x={inset} y={inset} width={500 - inset * 2} height={690 - inset * 2} rx={r} strokeWidth={w} />
);
const corners = (x: number, y: number) => [[x, y, 1, 1], [500 - x, y, -1, 1], [x, 690 - y, 1, -1], [500 - x, 690 - y, -1, -1]] as const;

/** A laurel sprig, drawn along a gentle curve. */
function Sprig({ x, y, flip = 1, size = 1 }: { x: number; y: number; flip?: number; size?: number }) {
  const leaves = Array.from({ length: 11 }, (_, i) => i);
  return (
    <g transform={`translate(${x} ${y}) scale(${flip * size} ${size})`}>
      <path d="M0 130 C 26 84 26 30 4 -22" fill="none" strokeWidth="2" />
      {leaves.map((i) => {
        const t = i / 11;
        const px = 26 * Math.sin(t * Math.PI) * 0.86 + 4 * t;
        const py = 118 - t * 138;
        const side = i % 2 ? 1 : -1;
        return <path key={i} d="M0 0 C 7 -9 20 -12 32 -8 C 24 2 12 6 0 0Z" stroke="none" fill="currentColor" transform={`translate(${px} ${py}) rotate(${side > 0 ? -28 : 208}) scale(${1 - t * 0.35} ${side * (1 - t * 0.35)})`} />;
      })}
    </g>
  );
}

function Tooling({ theme }: { theme: CoverTheme }) {
  switch (theme) {
    case 'classic-brown':
      return (
        <>
          <g className="blind"><Frame inset={62} w={9} /></g>
          <g className="gilt" fill="none" stroke="currentColor">
            <Frame inset={30} w={2.6} /><Frame inset={38} w={1} />
            {corners(38, 38).map(([x, y, sx, sy]) => (
              <g key={`${x}${y}`} transform={`translate(${x} ${y}) scale(${sx} ${sy})`} strokeWidth="1.8">
                <path d="M0 74 C 30 70 32 44 18 40 C 8 38 6 52 16 54 M74 0 C 70 30 44 32 40 18 C 38 8 52 6 54 16" />
                <path d="M6 6 C 34 14 50 34 62 62 C 38 52 16 34 6 6Z" fill="currentColor" stroke="none" />
                <circle cx="70" cy="70" r="3.4" fill="currentColor" stroke="none" />
              </g>
            ))}
            <path d="M170 420 C 200 402 224 402 250 420 C 276 438 300 438 330 420" strokeWidth="1.8" />
            <path d="M250 408 l9 12 -9 12 -9 -12Z" fill="currentColor" stroke="none" />
          </g>
        </>
      );
    case 'dark-walnut':
      return (
        <>
          <g className="blind"><Frame inset={34} w={7} /><Frame inset={52} w={3} />
            <path d="M52 190 H448 M52 500 H448" strokeWidth="5" />
            {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${74 + i * 44} 121 l22 -44 22 44 -22 44Z M${74 + i * 44} 569 l22 -44 22 44 -22 44Z`} strokeWidth="3" />).slice(0, 8)}
          </g>
          <g className="gilt" fill="none" stroke="currentColor"><path d="M150 232 H350 M150 458 H350" strokeWidth="1.6" /></g>
        </>
      );
    case 'midnight-navy':
      return (
        <g className="gilt" fill="none" stroke="currentColor">
          <Frame inset={28} w={2} />
          {Array.from({ length: 27 }, (_, i) => <g key={i} fill="currentColor" stroke="none"><circle cx={42 + i * 16} cy={42} r="1.7" /><circle cx={42 + i * 16} cy={648} r="1.7" /></g>)}
          {Array.from({ length: 37 }, (_, i) => <g key={i} fill="currentColor" stroke="none"><circle cx={42} cy={57 + i * 16} r="1.7" /><circle cx={458} cy={57 + i * 16} r="1.7" /></g>)}
          <g transform="translate(250 168)">
            {Array.from({ length: 8 }, (_, i) => <path key={i} transform={`rotate(${i * 45})`} d={i % 2 ? 'M0 -34 L5 -8 L0 0 L-5 -8Z' : 'M0 -60 L7 -9 L0 0 L-7 -9Z'} fill="currentColor" stroke="none" opacity={i % 2 ? 0.75 : 1} />)}
            <circle r="42" strokeWidth="1.2" /><circle r="69" strokeWidth="1.8" />
          </g>
          <path d="M190 520 H310" strokeWidth="1.4" />
        </g>
      );
    case 'forest-green':
      return (
        <>
          <g className="blind"><Frame inset={40} r={6} w={6} /></g>
          <g className="gilt" fill="none" stroke="currentColor">
            <Frame inset={28} w={1.8} />
            <Sprig x={250} y={530} size={1} /><Sprig x={250} y={530} flip={-1} size={1} />
            <Sprig x={250} y={186} size={0.62} /><Sprig x={250} y={186} flip={-1} size={0.62} />
          </g>
        </>
      );
    case 'vintage-burgundy':
      return (
        <>
          <g className="blind">
            <defs><pattern id="diaper" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H36M0 0V36" strokeWidth="3" stroke="currentColor" /><circle cx="18" cy="18" r="3" fill="currentColor" stroke="none" /></pattern></defs>
            <path fillRule="evenodd" fill="url(#diaper)" stroke="none" d="M60 60H440V630H60Z M250 200 C 350 200 410 270 410 345 C 410 420 350 490 250 490 C 150 490 90 420 90 345 C 90 270 150 200 250 200Z" />
          </g>
          <g className="gilt" fill="none" stroke="currentColor">
            <Frame inset={34} w={3} /><Frame inset={44} w={1.1} />
            <path strokeWidth="2.4" d="M250 200 C 350 200 410 270 410 345 C 410 420 350 490 250 490 C 150 490 90 420 90 345 C 90 270 150 200 250 200Z" />
            <path strokeWidth="1" d="M250 210 C 342 210 400 276 400 345 C 400 414 342 480 250 480 C 158 480 100 414 100 345 C 100 276 158 210 250 210Z" />
            {[[250, 190, 0], [250, 500, 180], [80, 345, 270], [420, 345, 90]].map(([x, y, a]) => <path key={a} transform={`translate(${x} ${y}) rotate(${a})`} d="M0 0 C -16 -8 -14 -26 0 -34 C 14 -26 16 -8 0 0Z" fill="currentColor" stroke="none" />)}
          </g>
        </>
      );
    case 'cream-linen':
      return <g className="label"><rect x="126" y="150" width="248" height="150" /><rect x="133" y="157" width="234" height="136" fill="none" strokeWidth="1.2" /></g>;
  }
}

const TITLE_Y: Record<CoverTheme, [number, number, number]> = {
  'classic-brown': [310, 372, 60], 'dark-walnut': [328, 392, 60], 'midnight-navy': [350, 412, 60],
  'forest-green': [316, 378, 58], 'vintage-burgundy': [334, 390, 52], 'cream-linen': [217, 260, 36],
};

/** The front board: leather or linen, with blind tooling, gilt and a stamped title. */
export const CoverArt = memo(function CoverArt({ theme }: { theme: CoverTheme }) {
  const [a, b, size] = TITLE_Y[theme];
  return (
    <div className={`cover-face cover-${theme}`}>
      <svg viewBox="0 0 500 690" preserveAspectRatio="none" aria-hidden="true">
        <Tooling theme={theme} />
        <g className="gilt cover-title" fill="currentColor" textAnchor="middle" fontSize={size}>
          <text x="250" y={a}>The Quiet</text><text x="250" y={b}>Pages</text>
        </g>
      </svg>
      <div className="hinge" />
      <div className="cover-light" />
    </div>
  );
});
