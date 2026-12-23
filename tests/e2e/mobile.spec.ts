import { expect, type Page, test } from '@playwright/test';
import { makeOwner, openBook, prose, signIn, still } from './helpers';

async function swipe(page: Page, from: number, to: number, y = 400) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from, y }] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from + ((to - from) * i) / 8, y }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('one page at a time, swiped, written on and customised by touch', async ({ page }) => {
  const owner = await makeOwner([{ title: 'Pocket', body: prose(5), tags: ['walks'] }]);
  await page.goto('/');
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await openBook(page, owner);
  await expect(page.locator('.half')).toHaveCount(1);
  await swipe(page, 330, 60); await still(page);
  await expect(page.locator('.page-label')).toHaveText('Page 1');
  await swipe(page, 330, 60); await still(page);
  await expect(page.locator('.page-label')).toHaveText('Page 2');
  await swipe(page, 60, 340); await still(page);
  await expect(page.locator('.page-label')).toHaveText('Page 1');
  await page.locator('.half .writing').tap();
  await expect(page.locator('.half .writing')).toBeFocused();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' By touch.');
  await still(page);
  await expect(page.locator('.save-state')).toHaveText('Saved');
  expect((await (await signIn(owner)).from('journal_entries').select('body').single()).data!.body).toBe(`${prose(5)} By touch.`);
  await page.getByRole('button', { name: 'Customise' }).tap();
  await page.getByRole('button', { name: 'Botanical' }).tap();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Close', exact: true }).tap();
  await page.getByRole('button', { name: 'Calendar' }).tap();
  await expect(page.locator('.toc-open')).toHaveCount(1);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
