import { describe, expect, it } from 'vitest';
import { contrast, readableInk } from '@/lib/color';
import { monthGrid } from '@/lib/dates';
import { EditHistory } from '@/lib/history';
import { pageOfOffset, paragraphsOf, splitLines } from '@/lib/pagination';
import { passwordProblem, takeEmailLink } from '@/lib/security';
import { INKS, INTERIORS } from '@/lib/themes';

describe('pagination', () => {
  it('fills the shorter first page, then full pages, covering every character once', () => {
    const pages = splitLines(25, 6, 10, (l) => l * 4, 100);
    expect(pages).toEqual([{ start: 0, end: 24 }, { start: 24, end: 64 }, { start: 64, end: 100 }]);
  });
  it('places a boundary caret on the later page', () => {
    const pages = [{ start: 0, end: 24 }, { start: 24, end: 64 }];
    expect(pageOfOffset(pages, 23)).toBe(0);
    expect(pageOfOffset(pages, 24)).toBe(1);
    expect(pageOfOffset(pages, 64)).toBe(1);
  });
  it('knows when a paragraph runs over the page', () => {
    const body = 'one two\nthree';
    expect(paragraphsOf(body, { start: 0, end: 4 })).toEqual([{ text: 'one ', continued: false, flows: true }]);
    expect(paragraphsOf(body, { start: 4, end: 8 })).toEqual([{ text: 'two', continued: true, flows: false }]);
    expect(paragraphsOf('a\n', { start: 0, end: 2 }).map((p) => p.text)).toEqual(['a', '']);
  });
});

describe('undo', () => {
  it('undoes typing by word and restores deletions', () => {
    const h = new EditHistory();
    let body = '';
    for (const ch of 'ab cd') { h.record(body.length, '', ch, body.length); body += ch; }
    body = h.undo(body)!.body; expect(body).toBe('ab ');
    body = h.redo(body)!.body; expect(body).toBe('ab cd');
    h.record(0, 'ab ', '', 3); body = 'cd';
    expect(h.undo(body)).toEqual({ body: 'ab cd', caret: 3 });
  });
});

describe('inks', () => {
  it('stay readable on every paper', () => {
    for (const i of Object.values(INTERIORS)) for (const ink of INKS) {
      expect(contrast(readableInk(ink.value, i.paper), i.paper)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('security helpers', () => {
  it('rejects weak passwords and accepts phrases', () => {
    for (const bad of ['short', 'password12', 'aaaaaaaaaaaa', 'anvesha-1234']) expect(passwordProblem(bad, 'anvesha@x.com')).not.toBeNull();
    expect(passwordProblem('three lamps by the river', 'anvesha@x.com')).toBeNull();
  });
  it('strips tokens from the address bar and never treats a confirmation link as a login', () => {
    let replaced = '';
    const history = { replaceState: (_: unknown, __: string, url: string) => { replaced = url; } } as unknown as History;
    const link = takeEmailLink({ pathname: '/', search: '', hash: '#access_token=abc&refresh_token=d&type=signup' } as Location, history);
    expect(link).toEqual({ kind: 'confirmed' });
    expect(replaced).toBe('/');
  });
});

it('calendar grid starts on Monday', () => {
  expect(monthGrid(2026, 11)[0]).toBe('2026-11-30');
  expect(monthGrid(2026, 11)).toHaveLength(42);
});
