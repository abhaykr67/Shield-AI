import { expect, test } from './fixtures';

test.use({ agree: false });

const badge = 'chrome.action.getBadgeText({})';

test('nothing is read, kept or downloaded until the user agrees', async ({ ext }) => {
  const downloads: string[] = [];
  await ext.context.route(/openphish\.com|raw\.githubusercontent\.com/, (r) => {
    downloads.push(r.request().url());
    return r.fulfill({ body: 'https://reported.example/login' });
  });
  const url = `http://paypal.secure-login.evil.xyz:${ext.port}/account/verify`;
  const site = await ext.context.newPage();
  await site.goto(url);
  await site.locator('#pw').focus();
  await site.waitForTimeout(3500); // links are scanned 2 seconds after loading
  await expect(site.locator('[id^="shieldai"]')).toHaveCount(0);

  for (const message of [{ type: 'SCAN_URL', url }, { type: 'SCAN_EMAIL', body: 'Send your OTP' }, { type: 'SCAN_HISTORY' }, { type: 'REFRESH_FEEDS' }]) {
    expect(await ext.send(message)).toEqual({ error: 'ShieldAI is off until the user agrees' });
  }
  expect(await ext.page.evaluate(() => indexedDB.databases())).toEqual([]);
  expect(downloads).toEqual([]);
  expect(await ext.page.evaluate(badge)).toBe('OFF');

  // The open page is checked as soon as the user agrees, without a reload
  const welcome = ext.context.pages().find((p) => p.url().endsWith('/welcome.html'))!;
  await welcome.getByRole('button', { name: 'Agree and turn on' }).click();
  await expect(site.locator('#shieldai-banner')).toBeVisible();
  await expect.poll(() => downloads.length).toBe(2);
  await expect.poll(() => ext.page.evaluate(badge)).toBe('');
});

test('"Not now" keeps ShieldAI off, and the popup and settings lead back to the question', async ({ ext }) => {
  const welcome = ext.context.pages().find((p) => p.url().endsWith('/welcome.html'))!;
  await welcome.getByRole('button', { name: 'Not now' }).click();
  await expect(welcome.getByText('ShieldAI is off', { exact: true })).toBeVisible();
  await expect(ext.page.getByRole('heading', { name: 'ShieldAI is off' })).toBeVisible(); // the settings page

  const popup = await ext.context.newPage();
  await popup.goto(`chrome-extension://${ext.id}/popup.html`);
  const opened = ext.context.waitForEvent('page');
  await popup.getByRole('button', { name: 'See what ShieldAI reads' }).click();
  await (await opened).getByRole('button', { name: 'Agree and turn on' }).click();
  await expect(popup.getByRole('button', { name: 'This page' })).toBeVisible();
  await expect(ext.page.getByRole('textbox', { name: 'Trusted sites' })).toBeVisible();
});

test('agreeing to an older version of the welcome page is not enough', async ({ ext }) => {
  await ext.page.evaluate(() => chrome.storage.local.set({ consent: { version: 0, agreed: true } }));
  expect(await ext.send({ type: 'SCAN_URL', url: 'https://paypa1.com' })).toHaveProperty('error');
  await expect(ext.page.getByRole('heading', { name: 'ShieldAI is off' })).toBeVisible();
});
