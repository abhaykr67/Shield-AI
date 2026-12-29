import { expect, test } from './fixtures';

const PHISHING_EMAIL = `
  <h2 class="hP">Account suspended</h2>
  <div class="adn ads"><span class="gD" email="help@paypa1-secure.xyz"></span>
  <div class="a3s aiL">URGENT: your account will be suspended. Enter your password now
  <a href="http://192.168.1.9/login/verify">verify</a></div></div>`;

const dangerousUrl = (port: number, host = 'evil') =>
  `http://paypal.secure-login.${host}.xyz:${port}/account/verify`;

test('Gmail: a phishing email is flagged as dangerous', async ({ ext }) => {
  await ext.context.route('https://mail.google.com/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<body></body>' }),
  );
  const gmail = await ext.context.newPage();
  await gmail.goto('https://mail.google.com/mail/');
  await expect(gmail.locator('#shieldai-badge')).toBeVisible();
  await gmail.evaluate((html) => document.body.insertAdjacentHTML('beforeend', html), PHISHING_EMAIL);
  await expect(gmail.locator('#shieldai-gmail-badge')).toContainText(/DANGER \(\d+\/100\)/, { timeout: 20_000 });
});

test('pasting a crafted link does not run code in the page', async ({ ext }) => {
  const site = await ext.context.newPage();
  await site.goto(`http://safe.test:${ext.port}/`);
  await expect(site.locator('#shieldai-badge')).toBeVisible();
  await site.evaluate(() => {
    const data = new DataTransfer();
    data.setData('text', 'http://1.2.3.4/<img src=x onerror="window.pwned=1">');
    document.getElementById('text')!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
  });
  const toast = site.locator('#shieldai-paste-toast');
  await expect(toast).toContainText('<img src=x');
  await expect(toast.locator('img')).toHaveCount(0);
  expect(await site.evaluate(() => (window as any).pwned)).toBeUndefined();
  await toast.getByRole('button').click();
  await expect(toast).toHaveCount(0);
});

test('URL model scores phishing links high and normal links low, also in parallel', async ({ ext }) => {
  const scan = (url: string) => ext.send({ type: 'SCAN_URL', url });
  const [bad, good, ...rest] = await Promise.all([
    scan('http://paypal-verify.login-secure.xyz/account'),
    scan('https://www.example.org/about/news'),
    ...Array.from({ length: 8 }, (_, i) => scan(`http://paypal-verify${i}.login-secure.xyz/account`)),
  ]);
  expect(bad.mlScore).toBeGreaterThan(0.8);
  expect(good.mlScore).toBeLessThan(0.5);
  for (const r of rest) expect(r.mlScore).toBeGreaterThan(0.8);

  await ext.setSettings({ enableMLScanning: false });
  expect((await scan('http://paypal-other.login-secure.xyz/account')).mlScore).toBe(0);
});

test('country versions of real sites are not mistaken for brand impersonation', async ({ ext }) => {
  const scan = async (url: string) => (await ext.send({ type: 'SCAN_URL', url })).threatScore;
  for (const url of ['https://www.amazon.co.uk/', 'https://www.bankofbaroda.co.in/', 'https://google.com.co/']) {
    expect(await scan(url), url).toBeLessThan(40);
  }
  expect(await scan('https://paypal.com.evil-login.com/verify')).toBeGreaterThanOrEqual(70);
});

test('well-known shared sites are safe, but reported links on them are not', async ({ ext }) => {
  await ext.send({ type: 'REFRESH_FEEDS' });
  const scan = async (url: string) => (await ext.send({ type: 'SCAN_URL', url })).threatScore;
  for (const url of ['https://forms.gle/abc', 'https://t.me/durov', 'https://www.surveymonkey.com/', 'https://linktr.ee/x']) {
    expect(await scan(url), url).toBeLessThan(40);
  }
  const reported: string = await ext.page.evaluate(async () => {
    const { threatUrls } = await chrome.storage.local.get('threatUrls');
    return 'https://' + threatUrls.find((u: string) => u.startsWith('forms.gle/'));
  });
  expect(await scan(reported)).toBeGreaterThanOrEqual(70);
});

test('privacy mode sends nothing to VirusTotal', async ({ ext }) => {
  const requests: string[] = [];
  await ext.context.route('https://www.virustotal.com/**', (r) => {
    requests.push(r.request().url());
    return r.fulfill({ json: { data: { attributes: { last_analysis_stats: { malicious: 5, harmless: 60 } } } } });
  });
  const vt = { enableVirusTotal: true, virusTotalApiKey: 'test' };
  await ext.setSettings({ ...vt, privacyMode: true });
  expect((await ext.send({ type: 'SCAN_URL', url: 'https://example.org/private' })).threatScore).toBe(0);
  expect(requests).toHaveLength(0);
  await ext.setSettings(vt);
  expect((await ext.send({ type: 'SCAN_URL', url: 'https://example.org/public' })).threatScore).toBeGreaterThanOrEqual(70);
  expect(requests).toHaveLength(1);
});

test('Gmail: a normal email is safe, and a fake sender name is explained', async ({ ext }) => {
  const mail = (name: string, email: string, body: string) =>
    `<h2 class="hP">Hello</h2><div class="adn ads"><span class="gD" name="${name}" email="${email}"></span><div class="a3s aiL">${body}</div></div>`;
  await ext.context.route('https://mail.google.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }));
  const badge = async (html: string) => {
    const tab = await ext.context.newPage();
    await tab.goto('https://mail.google.com/mail/');
    await expect(tab.locator('#shieldai-badge')).toBeVisible();
    await tab.evaluate((h) => document.body.insertAdjacentHTML('beforeend', h), html);
    return tab.locator('#shieldai-gmail-badge');
  };
  await expect(await badge(mail('Asha', 'asha@example.org', 'I finished the report. Lunch tomorrow?'))).toContainText('SAFE');
  const fake = await badge(mail('PayPal', 'help@random-shop.xyz', 'Your account will be suspended. Verify your account now.'));
  await expect(fake).toContainText('DANGER');
  await expect(fake).toContainText('Sender is not "paypal"');
});

test('aggressive mode blocks every dangerous site until the user leaves the mode', async ({ ext }) => {
  await ext.setSettings({ protectionMode: 'aggressive' });
  const urls = [dangerousUrl(ext.port, 'one'), dangerousUrl(ext.port, 'two')];
  await Promise.all(urls.map((url) => ext.send({ type: 'SCAN_URL', url })));

  const tab = await ext.context.newPage();
  for (const url of urls) {
    await tab.goto(url).catch(() => {}); // a redirect to an extension page aborts goto
    await expect(tab.locator('h1')).toContainText('ShieldAI blocked this page');
    await expect(tab.locator('#target')).toHaveText(url);
  }

  await ext.setSettings({ protectionMode: 'standard' });
  await expect
    .poll(() => ext.page.evaluate(async () => (await chrome.declarativeNetRequest.getDynamicRules()).length))
    .toBe(0);
  await tab.goto(urls[0]!);
  await expect(tab.locator('h1')).toHaveText('Test site');
});

test('warning page: go back and proceed both work', async ({ ext }) => {
  await ext.setSettings({ protectionMode: 'aggressive' });
  const url = dangerousUrl(ext.port);
  const tab = await ext.context.newPage();
  await tab.goto(`http://safe.test:${ext.port}/`);

  // First visit: the page has not been scanned yet, so it is replaced after loading
  await tab.goto(url).catch(() => {});
  await expect(tab.locator('#target')).toHaveText(url, { timeout: 15_000 });
  await expect(tab.locator('#score')).toHaveText(/^\d+$/);
  await tab.getByRole('button', { name: 'Go back' }).click();
  await expect(tab).toHaveURL(`http://safe.test:${ext.port}/`);

  await tab.goto(url).catch(() => {});
  await tab.getByRole('button', { name: 'I understand the risk' }).click();
  await expect(tab.locator('h1')).toHaveText('Test site');
  await expect(tab.locator('#shieldai-banner')).toBeVisible();
  await expect(tab).toHaveURL(url);
});

test('only the warning page can unblock a site', async ({ ext }) => {
  expect(await ext.send({ type: 'PROCEED_ANYWAY', url: dangerousUrl(ext.port) })).toEqual({ error: 'Not allowed' });
});

test('banner and password warning buttons work under a strict page policy', async ({ ext }) => {
  const url = 'http://paypal.secure-login.strict.xyz/account/verify';
  await ext.context.route(url, (r) =>
    r.fulfill({
      contentType: 'text/html',
      headers: { 'content-security-policy': "script-src 'none'" },
      body: '<form><input id="pw" type="password"></form>',
    }),
  );
  const tab = await ext.context.newPage();
  await tab.goto(url);
  const banner = tab.locator('#shieldai-banner');
  await banner.getByRole('button').click();
  await expect(banner).toHaveCount(0);

  await tab.locator('#pw').focus();
  const guard = tab.locator('#shieldai-pw-guard');
  await guard.getByRole('button', { name: 'I know the risk' }).click();
  await expect(guard).toHaveCount(0);
});

test('History tab lists threats, reports open, and Clear Log clears only the log', async ({ ext }) => {
  const url = dangerousUrl(ext.port);
  await ext.send({ type: 'REFRESH_FEEDS' });
  await ext.send({ type: 'SCAN_URL', url });

  const popup = await ext.context.newPage();
  popup.on('dialog', (d) => d.accept());
  await popup.goto(`chrome-extension://${ext.id}/popup.html`);
  await popup.getByRole('button', { name: 'History', exact: true }).click();
  await expect(popup.locator('li')).toContainText([url]);

  const report = ext.context.waitForEvent('page');
  await popup.getByRole('button', { name: 'HTML report' }).click();
  await expect((await report).locator('body')).toContainText('paypal.secure-login');

  await popup.getByRole('button', { name: 'Settings', exact: true }).click();
  const exported = popup.waitForEvent('popup');
  await popup.getByRole('button', { name: /Export Report/ }).click();
  await expect((await exported).locator('body')).toContainText('paypal.secure-login');

  await popup.getByRole('button', { name: /Clear Log/ }).click();
  await expect.poll(() => ext.send({ type: 'GET_THREAT_LOG' })).toEqual([]);
  const feed = await ext.page.evaluate(
    async () => (await chrome.storage.local.get('threatUrls')).threatUrls.length,
  );
  expect(feed).toBeGreaterThan(1000);
});
