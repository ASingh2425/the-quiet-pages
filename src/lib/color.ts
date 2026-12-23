type RGB = [number, number, number];
export const parseHex = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const toHex = (c: RGB) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, t: number) => {
  const x = parseHex(a), y = parseHex(b);
  return toHex(x.map((v, i) => v + (y[i]! - v) * t) as RGB);
};
export function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Shifts an ink toward light or dark only as far as needed to stay readable on the paper. */
export function readableInk(ink: string, paper: string, target = 5.5): string {
  const toward = luminance(paper) > 0.18 ? '#0d0906' : '#fbf3e2';
  for (let t = 0; t <= 1; t += 0.05) {
    const c = mix(ink, toward, t);
    if (contrast(c, paper) >= target) return c;
  }
  return toward;
}
