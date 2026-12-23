import { expect, type Page, test } from '@playwright/test';
import { makeOwner, openBook, prose, signIn, still, unlock } from './helpers';

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
});
test.afterEach(() => expect(errors).toEqual([]));

/** What is on the visible pages, joined as the reader would read it. */
const visible = (page: Page) => page.locator('.half .writing').evaluateAll((els) => els.map((el) => Array.from(el.children, (c) => c.textContent).join('\n')));
const caret = (page: Page) => page.evaluate(() => {
  const s = getSelection()!;
  const el = (s.focusNode instanceof Element ? s.focusNode : s.focusNode?.parentElement)?.closest('.writing') as HTMLElement | null;
  if (!el) return null;
  const r = document.createRange(); r.selectNodeContents(el); r.setEnd(s.focusNode!, s.focusOffset);
  return { page: el.getAttribute('aria-label'), before: r.toString().slice(-20), focused: document.activeElement === el };
});
const saved = (page: Page) => expect(page.locator('.save-state')).toHaveText('Saved');
const fits = (page: Page) => page.locator('.half .writing').evaluateAll((els) => els.every((el) => el.scrollHeight <= el.clientHeight + 1));

test('write an entry that runs over several pages, and find it again', async ({ page }) => {
  const owner = await makeOwner();
  await openBook(page, owner);
  await page.locator('.title-page').getByRole('button', { name: 'Begin a new entry' }).click();
  await expect(page.getByLabel('Entry title').last()).toBeFocused();
  await page.keyboard.type('The longest winter');
  await page.keyboard.press('Enter');
  const text = prose(8);
  for (const line of text.split('\n').entries()) {
    if (line[0]) await page.keyboard.press('Enter');
    if (line[0] < 6) await page.keyboard.insertText(line[1]); else await page.keyboard.type(line[1]);
  }
  await still(page);
  await expect(page.locator('.page-label')).toHaveText('Pages 3 and 4');
  expect((await caret(page))?.focused).toBe(true);
  expect(await fits(page)).toBe(true);
  await saved(page);
  const { data } = await (await signIn(owner)).from('journal_entries').select('title,body');
  expect(data).toEqual([{ title: 'The longest winter', body: text }]);

  await openBook(page, owner);
  await page.keyboard.press('ArrowRight'); await still(page);
  const first = await visible(page);
  await page.keyboard.press('ArrowRight'); await still(page);
  const all = [...first, ...(await visible(page))].join('').replace(/\s/g, '');
  expect(all).toBe(text.replace(/\s/g, ''));
});

test('the caret crosses page boundaries in both directions', async ({ page }) => {
  const body = prose(8);
  const owner = await makeOwner([{ title: 'Long', body }]);
  await openBook(page, owner);
  await page.keyboard.press('ArrowRight'); await still(page);
  const [left, right] = await page.locator('.half .writing').all();
  await left!.click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Control+End'); await still(page);
  await expect(page.locator('.page-label')).toHaveText('Pages 3 and 4');
  await page.keyboard.type('!');
  await page.keyboard.press('Control+Home'); await still(page);
  await expect(page.locator('.page-label')).toHaveText('Pages 1 and 2');
  await page.keyboard.press('PageDown');
  expect((await caret(page))!.page).toContain('page 2 of');
  expect((await caret(page))!.before).toBe('');
  await page.keyboard.press('ArrowLeft');
  expect((await caret(page))!.page).toContain('page 1 of');
  await page.keyboard.press('ArrowRight');
  expect((await caret(page))!.page).toContain('page 2 of');
  await page.keyboard.press('ArrowUp');
  expect((await caret(page))!.page).toContain('page 1 of');
  await page.keyboard.press('ArrowDown');
  expect((await caret(page))!.page).toContain('page 2 of');
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowDown');
  await still(page);
  await expect(page.locator('.page-label')).toHaveText('Pages 3 and 4');
  await expect(right!).toBeVisible();
  await saved(page);
  const { data } = await (await signIn(owner)).from('journal_entries').select('body').single();
  expect(data!.body).toBe(`${body}!`);
});

test('editing at a page edge, undo, redo, paste and grapheme deletion keep the text exact', async ({ page }) => {
  const body = prose(8);
  const owner = await makeOwner([{ title: 'Edges', body }]);
  const db = await signIn(owner);
  const stored = async () => { await saved(page); return (await db.from('journal_entries').select('body').single()).data!.body as string; };
  await openBook(page, owner);
  await page.keyboard.press('ArrowRight'); await still(page);
  await page.locator('.half .writing').first().click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('PageDown');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('X');
  const edited = await stored();
  expect(edited.length).toBe(body.length);
  const at = [...edited].findIndex((c, i) => c !== body[i]);
  expect(edited[at]).toBe('X');
  expect(edited.slice(0, at) + body[at] + edited.slice(at + 1)).toBe(body);
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z');
  expect(await stored()).toBe(body);
  await page.keyboard.press('Control+Shift+z'); await page.keyboard.press('Control+Shift+z');
  expect(await stored()).toBe(edited);

  await page.keyboard.press('Control+Home');
  await page.evaluate((t) => {
    const d = new DataTransfer(); d.setData('text/plain', t); d.setData('text/html', '<b>no markup</b>');
    document.activeElement!.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertFromPaste', dataTransfer: d, bubbles: true, cancelable: true }));
  }, 'pasted\r\nlines 👩‍👩‍👧');
  expect((await stored()).startsWith('pasted\nlines 👩‍👩‍👧')).toBe(true);
  await still(page);
  await page.keyboard.press('Backspace');
  expect(await stored()).toBe(`pasted\nlines ${edited}`);
  expect(await page.locator('.writing b').count()).toBe(0);
});

test('input methods that compose text are kept', async ({ page }) => {
  const owner = await makeOwner([{ title: 'かな', body: 'start ' }]);
  await openBook(page, owner);
  await page.keyboard.press('ArrowRight'); await still(page);
  await page.locator('.half .writing').first().click();
  await page.keyboard.press('Control+End');
  const cdp = await page.context().newCDPSession(page);
  for (const text of ['に', 'にほ', 'にほん']) await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
  await cdp.send('Input.insertText', { text: '日本' });
  await page.keyboard.type(' done');
  await saved(page);
  const { data } = await (await signIn(owner)).from('journal_entries').select('body').single();
  expect(data!.body).toBe('start 日本 done');
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z');
  await expect(page.locator('.half .writing').first()).toHaveText('start');
});

test('typing straight through a page turn loses nothing', async ({ page }) => {
  const owner = await makeOwner([{ title: 'Flow', body: prose(5) }]);
  await openBook(page, owner);
  await page.keyboard.press('ArrowRight'); await still(page);
  await page.locator('.half .writing').first().click();
  await page.keyboard.press('Control+End');
  const more = Array.from({ length: 130 }, (_, i) => `w${i}`).join(' ');
  await page.keyboard.type(` ${more}`, { delay: 0 });
  await expect(page.locator('.page-label')).toHaveText('Pages 3 and 4');
  await still(page);
  await saved(page);
  const { data } = await (await signIn(owner)).from('journal_entries').select('body').single();
  expect(data!.body).toBe(`${prose(5)} ${more}`);
});

test('changing appearance reflows pages without touching the words, and persists', async ({ page }) => {
  const body = prose(8);
  const owner = await makeOwner([{ title: 'Same words', body }]);
  await openBook(page, owner);
  await page.keyboard.press('ArrowRight'); await still(page);
  await page.locator('.half .writing').first().click();
  await page.keyboard.press('Control+End'); await page.keyboard.type(' end.');
  await still(page);
  await page.getByRole('button', { name: 'Customise' }).click();
  await expect(page.locator('.studio')).toBeInViewport({ ratio: 0.98 });
  await page.getByRole('button', { name: 'Midnight', exact: true }).click();
  await page.getByRole('button', { name: 'Grid' }).click();
  await page.getByRole('tab', { name: 'Type' }).click();
  for (const f of ['Libre Baskerville', 'Playfair Display', 'Inter', 'Cormorant Garamond']) { await page.getByRole('button', { name: f }).click(); await page.waitForTimeout(250); expect(await fits(page)).toBe(true); }
  await page.getByRole('slider', { name: 'Size' }).focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await page.getByRole('slider', { name: 'Paragraph indent' }).focus();
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Justified' }).click();
  expect(await fits(page)).toBe(true);
  await page.getByRole('tab', { name: 'Ink' }).click();
  await page.getByRole('button', { name: 'Burgundy' }).click();
  await page.getByRole('tab', { name: 'Cover' }).click();
  await page.getByRole('button', { name: 'Forest green' }).click();
  await page.getByRole('button', { name: 'Lock', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'This journal is locked' })).toBeVisible();
  const db = await signIn(owner);
  expect((await db.from('journal_entries').select('body').single()).data!.body).toBe(`${body} end.`);
  expect((await db.from('journal_preferences').select('*').single()).data).toMatchObject({ cover_theme: 'forest-green', interior_theme: 'midnight', paper_style: 'grid', font_family: 'Cormorant Garamond', font_size: 23, paragraph_indent: 1, text_align: 'justify', ink_colour: '#6b1f2c' });
  await openBook(page, owner);
  await expect(page.locator('.desk')).toHaveAttribute('data-interior', 'midnight');
});

test('an outage is shown, words are kept, and locking will not silently drop them', async ({ page, context }) => {
  const owner = await makeOwner([{ title: 'Storm', body: 'Before.' }]);
  await openBook(page, owner);
  await page.keyboard.press('ArrowRight'); await still(page);
  await page.locator('.half .writing').first().click();
  await page.keyboard.press('Control+End');
  await context.setOffline(true);
  await page.keyboard.type(' During the outage.');
  await expect(page.locator('.save-state')).toContainText('Not saved');
  await page.getByRole('button', { name: 'Lock', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toContainText('aren’t saved yet');
  await page.getByRole('button', { name: 'Keep it open' }).click();
  await expect(page.locator('.half .writing').first()).toHaveText('Before. During the outage.');
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Lock', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'This journal is locked' })).toBeVisible();
  expect((await (await signIn(owner)).from('journal_entries').select('body').single()).data!.body).toBe('Before. During the outage.');
});

test('words typed a moment before locking are saved', async ({ page }) => {
  const owner = await makeOwner([{ title: 'Quick', body: 'One' }]);
  await openBook(page, owner);
  await page.keyboard.press('ArrowRight'); await still(page);
  await page.locator('.half .writing').first().click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' two');
  await page.getByRole('button', { name: 'Close book' }).click();
  await expect(page.getByRole('heading', { name: 'This journal is locked' })).toBeVisible();
  expect((await (await signIn(owner)).from('journal_entries').select('body').single()).data!.body).toBe('One two');
});

test('contents: search, filters, calendar, open, date change and delete', async ({ page }) => {
  const owner = await makeOwner([
    { title: 'Café morning', body: 'Coffee by the window.', entry_date: '2026-11-03', mood: 'calm', tags: ['coffee'] },
    { title: 'Long walk', body: 'Found a violet.', entry_date: '2026-12-10', mood: 'joyful', tags: ['walks'] },
    { title: 'Night train', body: 'Slept badly.', entry_date: '2026-12-11', mood: 'tired', tags: ['walks', 'travel'] },
  ]);
  await openBook(page, owner);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const rows = page.locator('.toc-open');
  await expect(rows).toHaveCount(3);
  const box = page.getByRole('searchbox');
  await expect(box).toBeFocused();
  await box.fill('cafe'); await expect(rows).toHaveCount(1);
  await box.fill('VIOLET'); await expect(rows).toHaveCount(1); await expect(page.locator('mark')).toHaveText('violet');
  await box.fill('');
  await page.getByRole('button', { name: 'walks', exact: true }).click(); await expect(rows).toHaveCount(2);
  await page.getByRole('button', { name: 'tired', exact: true }).click(); await expect(rows).toHaveCount(1);
  await page.getByRole('button', { name: 'Clear filters' }).click(); await expect(rows).toHaveCount(3);
  await page.getByLabel('From').fill('2026-12-01'); await expect(rows).toHaveCount(2);
  await page.getByLabel('From').fill('');
  await page.getByRole('button', { name: /December 10, 2026, 1 entry/ }).click(); await expect(rows).toHaveCount(1);
  await rows.first().click(); await still(page);
  await expect(page.getByLabel('Entry title').first()).toHaveValue(/Long walk|Café/);
  await expect(page.locator('.half .writing', { hasText: 'Found a violet' })).toBeVisible();

  await page.getByRole('button', { name: 'Contents' }).click();
  await page.getByRole('button', { name: 'Delete Long walk' }).click();
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(rows).toHaveCount(3);
  await page.getByRole('button', { name: 'Delete Long walk' }).click();
  await page.getByRole('button', { name: 'Delete entry' }).click();
  await expect(rows).toHaveCount(2);
  expect((await (await signIn(owner)).from('journal_entries').select('title').order('entry_date')).data).toEqual([{ title: 'Café morning' }, { title: 'Night train' }]);
  await page.keyboard.press('Escape');
});

test('mood, tags and date are edited on the page', async ({ page }) => {
  const owner = await makeOwner([{ title: 'Meta', body: 'x', entry_date: '2026-12-10' }]);
  await openBook(page, owner);
  await page.keyboard.press('ArrowRight'); await still(page);
  await page.getByRole('button', { name: 'Add a mood' }).click();
  await page.getByRole('button', { name: 'hopeful' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Add tags' }).click();
  await page.getByLabel('New tag').fill('Spring, #garden');
  await page.keyboard.press('Enter'); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Date/ }).click();
  await page.getByRole('button', { name: /December 14, 2026/ }).click();
  await page.keyboard.press('Escape');
  await saved(page);
  expect((await (await signIn(owner)).from('journal_entries').select('mood,tags,entry_date').single()).data).toEqual({ mood: 'hopeful', tags: ['spring', 'garden'], entry_date: '2026-12-14' });
});

test('turn pages by corner, drag, keyboard and controls', async ({ page }) => {
  const owner = await makeOwner([{ title: 'One', body: prose(14) }]);
  await openBook(page, owner);
  const label = page.locator('.page-label');
  await page.getByRole('button', { name: 'Turn to the next page' }).click(); await still(page);
  await expect(label).toHaveText('Pages 1 and 2');
  await page.getByRole('button', { name: 'Next page', exact: true }).click(); await still(page);
  await expect(label).toHaveText('Pages 3 and 4');
  await page.getByRole('button', { name: 'Turn to the previous page' }).click(); await still(page);
  await expect(label).toHaveText('Pages 1 and 2');
  const box = (await page.locator('.corner-right').boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const drag = async (dx: number) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y, { steps: 6 }); await page.waitForTimeout(400); await page.mouse.move(x + dx, y, { steps: 6 }); await page.waitForTimeout(400); await page.mouse.up(); await still(page); };
  await drag(-90); await expect(label).toHaveText('Pages 1 and 2');
  await drag(-700); await expect(label).toHaveText('Pages 3 and 4');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await still(page);
  await expect(label).toHaveText('Pages 5 and 6');
});

test('a session that ends while writing asks for the password, then saves the words', async ({ page }) => {
  test.setTimeout(90_000);
  const owner = await makeOwner([{ title: 'Revoked', body: 'Kept' }]);
  let dead = true;
  // A token about to expire, whose renewal the server then refuses.
  await page.route('**/auth/v1/token?grant_type=password', async (r) => {
    const response = await r.fetch();
    const json = await response.json();
    if (dead) { json.expires_in = 14; json.expires_at = Math.floor(Date.now() / 1000) + 14; }
    await r.fulfill({ response, json });
  });
  await page.route('**/auth/v1/token?grant_type=refresh_token', (r) => r.fulfill({ status: 400, json: { code: 'refresh_token_not_found', error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' } }));
  await page.route('**/rest/v1/journal_entries**', (r) => (dead && r.request().method() === 'PATCH' ? r.abort() : r.continue()));
  await openBook(page, owner);
  await page.keyboard.press('ArrowRight'); await still(page);
  await page.locator('.half .writing').first().click();
  await page.keyboard.press('Control+End'); await page.keyboard.type(' safe');
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Your session has ended', { timeout: 40_000 });
  await dialog.getByLabel('Password').fill('not this one');
  await dialog.getByRole('button', { name: 'Save and carry on' }).click();
  await expect(dialog.getByRole('alert')).toContainText('don’t match');
  dead = false;
  await dialog.getByLabel('Password').fill(owner.password);
  await dialog.getByRole('button', { name: 'Save and carry on' }).click();
  await expect(dialog).toHaveCount(0);
  await saved(page);
  expect((await (await signIn(owner)).from('journal_entries').select('body').single()).data!.body).toBe('Kept safe');
});

test('a session that ends with everything saved simply locks the book', async ({ page }) => {
  test.setTimeout(90_000);
  const owner = await makeOwner([{ title: 'Quiet', body: 'All saved' }]);
  await page.route('**/auth/v1/token?grant_type=password', async (r) => {
    const response = await r.fetch();
    await r.fulfill({ response, json: { ...(await response.json()), expires_in: 14, expires_at: Math.floor(Date.now() / 1000) + 14 } });
  });
  await page.route('**/auth/v1/token?grant_type=refresh_token', (r) => r.fulfill({ status: 400, json: { code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' } }));
  await openBook(page, owner);
  await expect(page.getByRole('heading', { name: 'This journal is locked' })).toBeVisible({ timeout: 60_000 });
  expect(await page.content()).not.toContain('All saved');
});

test('two devices editing one entry keep both versions', async ({ page }) => {
  const owner = await makeOwner([{ title: 'Shared', body: 'Start' }]);
  await openBook(page, owner);
  await page.keyboard.press('ArrowRight'); await still(page);
  const db = await signIn(owner);
  await db.from('journal_entries').update({ body: 'Start, from the phone' }).eq('title', 'Shared');
  await page.locator('.half .writing').first().click();
  await page.keyboard.press('Control+End'); await page.keyboard.type(', from the laptop');
  await expect(page.getByText('Both versions are in your journal')).toBeVisible();
  await page.keyboard.type(' still typing');
  await saved(page);
  const { data } = await db.from('journal_entries').select('title,body').order('title');
  expect(data).toEqual([{ title: 'Shared', body: 'Start, from the laptop still typing' }, { title: 'Shared (other version)', body: 'Start, from the phone' }]);
});

test('reduced motion turns pages without animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const owner = await makeOwner([{ title: 'Calm', body: prose(8) }]);
  await unlock(page, owner);
  await page.getByRole('button', { name: 'Open the journal' }).click();
  await page.keyboard.press('ArrowRight');
  expect(await page.locator('.flip').count()).toBe(0);
  await expect(page.locator('.page-label')).toHaveText('Pages 1 and 2');
});
