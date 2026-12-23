export function toISODate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
/** Parses YYYY-MM-DD as a local date, so an entry never slips a day across time zones. */
export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}
const long = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const short = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const month = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
export const formatLong = (iso: string) => long.format(fromISODate(iso));
export const formatShort = (iso: string) => short.format(fromISODate(iso));
export const formatMonth = (date: Date) => month.format(date);
export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return 'Still awake';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
/** Six Monday-first weeks covering the month, as ISO dates. */
export function monthGrid(year: number, monthIndex: number): string[] {
  const lead = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => toISODate(new Date(year, monthIndex, 1 - lead + i)));
}
