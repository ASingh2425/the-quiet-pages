import { expect, test } from '@playwright/test';
import { API, makeOwner, openBook, signIn, unlock } from './helpers';

const lastLink = async (to: string): Promise<string> => {
  let link = '';
  await expect.poll(async () => {
    const list = await (await fetch(`${API}/inbox/api/messages`)).json();
    const messages = (Array.isArray(list) ? list : list.messages) as Record<string, unknown>[];
    const mail = messages.map((m) => JSON.stringify(m)).find((m) => m.includes(to));
    link = mail?.match(/href=\\?"([^"\\]+)/)?.[1]?.replace(/&amp;/g, '&') ?? '';
    return link;
  }).not.toBe('');
  await fetch(`${API}/inbox/api/messages`, { method: 'DELETE' }).catch(() => {});
  // The local backend writes its verify links with the site's address; hosted Supabase uses the API's.
  return link.replace(/^https?:\/\/[^/]+(?=\/auth\/v1\/verify)/, API);
};

test.describe.configure({ mode: 'serial' });

test('create a journal, confirm the email, unlock it, then reset a forgotten password', async ({ page }) => {
  const email = `first-${crypto.randomUUID()}@example.com`;
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'A journal of your own' })).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByLabel('Type it again').fill('short');
  await page.getByRole('button', { name: 'Create my journal' }).click();
  await expect(page.getByRole('alert')).toContainText('at least 10');
  await page.getByLabel('Password', { exact: true }).fill('violets pressed at ninety');
  await page.getByLabel('Type it again').fill('violets pressed at ninety-one');
  await page.getByRole('button', { name: 'Create my journal' }).click();
  await expect(page.getByRole('alert')).toContainText('don’t match');
  await page.getByLabel('Type it again').fill('violets pressed at ninety');
  await page.getByRole('button', { name: 'Create my journal' }).click();
  await expect(page.getByRole('status')).toContainText('Your journal is ready');

  await page.getByLabel('Password').fill('violets pressed at ninety');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('alert')).toContainText('Confirm your email');

  await page.goto(await lastLink(email));
  await expect(page.getByText('Your email is confirmed')).toBeVisible();
  expect(page.url()).not.toMatch(/token/);
  await expect(page.getByRole('button', { name: 'Open the journal' })).toHaveCount(0);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('violets pressed at ninety');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('button', { name: 'Open the journal' })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Forgotten password' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Email me a link' }).click();
  await expect(page.getByRole('status')).toContainText('on its way');
  await page.goto(await lastLink(email));
  await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
  expect(page.url()).not.toMatch(/token/);
  await page.getByLabel('New password').fill('a different lamp entirely');
  await page.getByLabel('Type it again').fill('a different lamp entirely');
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page.getByText('Your password has been changed')).toBeVisible();
  await expect(signIn({ email, password: 'violets pressed at ninety' })).rejects.toBeTruthy();
  await unlock(page, { email, password: 'a different lamp entirely' });
});

test('shows and requests nothing private before the password', async ({ page }) => {
  const owner = await makeOwner([{ title: 'Hidden title', body: 'hidden words' }]);
  const requests: string[] = [];
  page.on('request', (r) => { if (r.url().startsWith(API)) requests.push(r.url()); });
  await page.goto('/');
  await page.waitForTimeout(800);
  expect(requests).toEqual([]);
  const existing = page.getByRole('button', { name: 'I already have a journal' });
  await existing.click();
  await page.getByLabel('Email').fill(owner.email);
  await page.getByLabel('Password').fill('the wrong password');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('alert')).toContainText('don’t match');
  expect(requests.some((u) => u.includes('/rest/'))).toBe(false);
  expect(await page.content()).not.toContain('Hidden title');
});

test('reload, lock and close all end the session and clear the page', async ({ page }) => {
  const owner = await makeOwner([{ title: 'Secret garden', body: 'the gate is behind the ivy' }]);
  const traces = () => page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }) + document.cookie);
  await openBook(page, owner);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.half').getByText('the gate is behind the ivy')).toBeVisible();
  expect(await traces()).not.toMatch(/token|eyJ|ivy|@example/);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'This journal is locked' })).toBeVisible();
  expect(await page.content()).not.toContain('ivy');

  await openBook(page, owner);
  await page.keyboard.press('ArrowRight');
  const revoked = page.waitForResponse((r) => r.url().includes('/auth/v1/logout'));
  await page.getByRole('button', { name: 'Lock', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'This journal is locked' })).toBeVisible();
  expect((await revoked).ok()).toBe(true);
  expect(await page.content()).not.toMatch(/ivy|Secret garden/);

  await openBook(page, owner);
  await page.getByRole('button', { name: 'Close book' }).click();
  await expect(page.getByRole('heading', { name: 'This journal is locked' })).toBeVisible();
  expect(await page.content()).not.toMatch(/ivy|Secret garden/);
});
