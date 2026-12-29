import fs from 'node:fs';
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
  await expect(gmail.locator('.shieldai-mail-note')).toContainText(/Dangerous email.*Risk \d+\/100/s, { timeout: 20_000 });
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
  await toast.getByRole('button', { name: 'Close' }).click();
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
  const scan = async (url: string) => (await ext.send({ type: 'SCAN_URL', url })).threatScore;
  for (const url of ['https://forms.gle/abc', 'https://t.me/durov', 'https://www.surveymonkey.com/', 'https://linktr.ee/x']) {
    expect(await scan(url), url).toBeLessThan(40);
  }
  const list: Array<{ url: string }> = JSON.parse(fs.readFileSync('data/phishing-urls.json', 'utf8'));
  const reported = list.find((e) => e.url.startsWith('https://forms.gle/'))!.url;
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
    return tab.locator('.shieldai-mail-note');
  };
  await expect(await badge(mail('Asha', 'asha@example.org', 'I finished the report. Lunch tomorrow?'))).toContainText('No warning signs');
  const fake = await badge(mail('PayPal', 'help@random-shop.xyz', 'Your account will be suspended. Verify your account now.'));
  await expect(fake).toContainText('Dangerous');
  await expect(fake).toContainText('Sender is not "PayPal"');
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
  await expect(tab.locator('#reasons li').first()).toContainText('PayPal');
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
  await banner.getByText('Why?').click();
  await expect(banner.locator('li').first()).toContainText('PayPal');
  await banner.getByRole('button', { name: 'Close' }).click();
  await expect(banner).toHaveCount(0);

  await tab.locator('#pw').focus();
  const guard = tab.locator('#shieldai-pw-guard');
  await guard.getByRole('button', { name: 'I know the risk' }).click();
  await expect(guard).toHaveCount(0);
});

test('History tab lists threats, reports open, and Clear Log clears only the log', async ({ ext }) => {
  const url = dangerousUrl(ext.port);
  await ext.page.evaluate(() => chrome.storage.local.set({ liveFeed: { links: [1], hosts: [2] } }));
  await ext.send({ type: 'SCAN_URL', url });

  const popup = await ext.context.newPage();
  popup.on('dialog', (d) => d.accept());
  await popup.goto(`chrome-extension://${ext.id}/popup.html`);
  await popup.getByRole('button', { name: 'History', exact: true }).click();
  await expect(popup.locator('li')).toContainText(['paypal.secure-login.evil.xyz']);

  const report = ext.context.waitForEvent('page');
  await popup.getByRole('button', { name: 'Open report' }).click();
  await expect((await report).locator('body')).toContainText('paypal.secure-login');

  await popup.getByRole('button', { name: 'Settings', exact: true }).click();
  const exported = popup.waitForEvent('popup');
  await popup.getByRole('button', { name: 'Open report' }).click();
  await expect((await exported).locator('body')).toContainText('paypal.secure-login');

  await popup.getByRole('button', { name: 'Clear history' }).click();
  await expect.poll(() => ext.send({ type: 'GET_THREAT_LOG' })).toEqual([]);
  const { liveFeed } = await ext.page.evaluate(() => chrome.storage.local.get('liveFeed'));
  expect(liveFeed).toEqual({ links: [1], hosts: [2] });
});

test('reads scam text and QR codes in images from another domain, offline', async ({ ext }) => {
  test.slow(); // the first image loads the OCR engine
  const scan = (file: string, options: object) =>
    ext.send({ type: 'SCAN_IMAGE', src: `http://images.test:${ext.port}/${file}`, ...options });
  expect(await scan('qr-phishing.png', { qr: true, ocr: false })).toMatchObject({ label: 'QR code leads to a suspicious link' });
  // Proves reading works, so that null below means "nothing suspicious"
  expect(await scan('scam-text.png', { qr: true, ocr: true })).toMatchObject({ label: 'Suspicious text in image' });
  expect(await scan('normal-text.png', { qr: true, ocr: true })).toBeNull();

  const site = await ext.context.newPage();
  await site.goto(`http://shop.test:${ext.port}/scam-image`);
  await expect(site.locator('.shieldai-image-badge')).toContainText('Suspicious text in image', { timeout: 60_000 });
});

test('popup: trusting a site stops warnings, and can be undone', async ({ ext }) => {
  const url = dangerousUrl(ext.port);
  const site = await ext.context.newPage();
  await site.goto(url);
  await expect(site.locator('#shieldai-banner')).toBeVisible();

  // The popup reads the tab's address, which host permissions must allow without the "tabs" permission
  const tabUrls = await ext.page.evaluate(async () => (await chrome.tabs.query({})).map((t) => t.url));
  expect(tabUrls).toContain(url);

  // Open the popup as a page while the site stays the "active tab"
  const popup = await ext.context.newPage();
  await popup.addInitScript((tabUrl) => {
    chrome.tabs.query = ((_q: unknown, cb?: (t: unknown[]) => void) => {
      const tabs = [{ id: 1, url: tabUrl }];
      return cb ? cb(tabs) : Promise.resolve(tabs);
    }) as typeof chrome.tabs.query;
  }, url);
  await popup.goto(`chrome-extension://${ext.id}/popup.html`);
  await expect(popup.getByText('Dangerous', { exact: true }).first()).toBeVisible();
  await popup.getByRole('button', { name: 'Trust this site', exact: true }).click();
  await expect(popup.getByText('No warning signs')).toBeVisible();
  await site.reload();
  await expect(site.locator('#shieldai-badge')).toBeVisible();
  await expect(site.locator('#shieldai-banner')).toHaveCount(0);

  await popup.getByRole('button', { name: 'Stop trusting this site' }).click();
  await expect(popup.getByText('Dangerous', { exact: true }).first()).toBeVisible();
});

test('settings control outlines, tooltips and banners', async ({ ext }) => {
  await ext.context.route('http://paypal.secure-login.links.xyz/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<p style="margin-top:200px"><a href="https://paypa1.com/">pay</a> <a href="https://www.wikipedia.org/">wiki</a></p>' }),
  );
  const open = async (settings: object) => {
    await ext.setSettings(settings);
    const tab = await ext.context.newPage();
    await tab.goto('http://paypal.secure-login.links.xyz/verify');
    await expect(tab.locator('#shieldai-badge')).toBeVisible();
    return tab;
  };
  const outline = (tab: Awaited<ReturnType<typeof open>>) =>
    tab.locator('a').evaluateAll((links) => links.map((a) => (a as HTMLElement).style.outlineStyle));

  const standard = await open({});
  await expect.poll(() => outline(standard)).toEqual(['solid', '']);
  await standard.getByText('pay', { exact: true }).hover();
  await expect(standard.locator('#shieldai-link-tip')).toContainText('Imitates "PayPal"');
  await expect(standard.locator('#shieldai-banner')).toBeVisible();

  const passive = await open({ protectionMode: 'passive', showLinkTooltips: false });
  await passive.waitForTimeout(3000); // links are scanned 2 seconds after loading
  expect(await outline(passive)).toEqual(['', '']);
  await passive.getByText('pay', { exact: true }).hover();
  await expect(passive.locator('#shieldai-link-tip')).toHaveCount(0);
  await expect(passive.locator('#shieldai-banner')).toHaveCount(0);
});

test('Safe Browsing and short links are checked only when turned on', async ({ ext }) => {
  await ext.context.route('https://safebrowsing.googleapis.com/**', (r) =>
    r.fulfill({ json: r.request().postData()?.includes('listed') ? { matches: [{ threatType: 'SOCIAL_ENGINEERING' }] } : {} }),
  );
  const scan = (url: string) => ext.send({ type: 'SCAN_URL', url });
  expect((await scan('https://example.org/listed')).threatScore).toBe(0);
  await ext.setSettings({ enableGoogleSafeBrowsing: true, safeBrowsingApiKey: 'test' });
  expect((await scan('https://example.org/listed')).reasons[0].code).toBe('SAFE_BROWSING');
  expect((await scan('https://example.org/fine')).threatScore).toBe(0);

  await ext.context.route('https://bit.ly/abc', (r) =>
    r.fulfill({ status: 302, headers: { location: `http://paypal.secure-login.evil.xyz:${ext.port}/verify` } }),
  );
  expect((await scan('https://bit.ly/abc')).threatScore).toBeLessThan(40);
  await ext.setSettings({ expandShortLinks: true });
  const expanded = await scan('https://bit.ly/abc');
  expect(expanded.threatScore).toBeGreaterThanOrEqual(70);
  expect(expanded.reasons[0].label).toContain('Leads to paypal.secure-login.evil.xyz');
});

test('settings page saves trusted sites and explains an unreachable feed', async ({ ext }) => {
  const box = ext.page.getByRole('textbox', { name: 'Trusted sites' });
  await box.fill('https://www.Example.com/some/page\nnot a site\nshop.test');
  await box.blur();
  await expect(box).toHaveValue('example.com\nshop.test');
  const dialog = ext.page.waitForEvent('dialog');
  void ext.page.getByRole('button', { name: 'Refresh phishing list' }).click();
  const shown = await dialog;
  expect(shown.message()).toContain('previous list is still in use');
  await shown.accept();
});

test('WhatsApp: scams are explained in the chat, normal and sent messages are left alone', async ({ ext }) => {
  const bubble = (dir: 'in' | 'out', from: string, text: string) =>
    `<div role="row"><div class="message-${dir}"><div class="copyable-text" data-pre-plain-text="[10:42 am, 29/12/2026] ${from}: "><span class="selectable-text">${text}</span></div></div></div>`;
  const file = `<div role="row"><div class="message-in"><div><span title="e-challan.apk">e-challan.apk</span><span>APK</span></div></div></div>`;
  const scam = 'आपका SBI खाता आज बंद हो जाएगा। तुरंत OTP साझा करें।';
  await ext.context.route('https://web.whatsapp.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<div id="main"></div>' }));
  const chat = await ext.context.newPage();
  await chat.goto('https://web.whatsapp.com/');
  await expect(chat.locator('#shieldai-badge')).toBeVisible();
  const show = (html: string) => chat.evaluate((h) => (document.getElementById('main')!.innerHTML = h), html);
  await show([bubble('in', '+91 98765 43210', scam), bubble('in', 'Asha', 'Lunch at 1?'), bubble('out', 'Me', scam), file].join(''));

  const notes = chat.locator('.shieldai-chat-note');
  await expect(notes).toHaveCount(2);
  await expect(notes.nth(0)).toContainText('Asks for your OTP');
  await expect(notes.nth(0)).toContainText('Sender is not in your contacts');
  await expect(notes.nth(0)).toContainText('call 1930');
  await expect(notes.nth(1)).toContainText('Sends an app file (.apk)');
  await expect(chat.locator('.message-out .shieldai-chat-note')).toHaveCount(0);

  // WhatsApp rebuilds messages while scrolling
  await show(bubble('in', 'Ravi', scam));
  await expect(notes).toHaveCount(1);

  await ext.setSettings({ scanWhatsApp: false });
  await chat.reload();
  await expect(chat.locator('#shieldai-badge')).toBeVisible();
  await show(bubble('in', 'Ravi', scam));
  await chat.waitForTimeout(1500);
  await expect(notes).toHaveCount(0);
});

for (const [name, attributes] of [['by id', 'id="UniqueMessageBody_3"'], ['by label', 'aria-label="Message body"'], ['by role', 'role="document"']]) {
  test(`Outlook: finds the email ${name}, its sender and the real address of its links`, async ({ ext }) => {
    const mail = (from: string, body: string) => `
      <div role="main"><div role="heading">Your account</div>
        <div><div><span>${from}</span><div>To: <span>Me&lt;me@example.org&gt;</span></div></div>
        <div><div ${attributes}><p>${body}</p></div></div></div>
        <div contenteditable="true" aria-label="Message body">URGENT share your OTP now</div></div>`;
    await ext.context.route('https://outlook.live.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<div id="app"></div>' }));
    const tab = await ext.context.newPage();
    await tab.goto('https://outlook.live.com/mail/0/');
    await expect(tab.locator('#shieldai-badge')).toBeVisible();
    const show = (html: string) => tab.evaluate((h) => (document.getElementById('app')!.innerHTML = h), html);
    const notes = tab.locator('.shieldai-mail-note');

    const wrapped = `https://nam12.safelinks.protection.outlook.com/?url=${encodeURIComponent('http://paypal.secure-login.evil.xyz/verify')}&data=05`;
    await show(mail('PayPal&lt;help@random-shop.xyz&gt;', `Please read this. <a href="${wrapped}">Open</a>`));
    await expect(notes).toHaveCount(1);
    await expect(notes).toContainText('Dangerous email');
    await expect(notes).toContainText('Sender is not "PayPal"');
    await expect(notes).toContainText('This site is evil.xyz');

    await show(mail('Asha&lt;asha@example.org&gt;', 'I finished the report. Lunch tomorrow?'));
    await expect(notes).toContainText('No warning signs');
  });
}

test('popup: checks a pasted message and shows why', async ({ ext }) => {
  await ext.page.goto(`chrome-extension://${ext.id}/popup.html`);
  await ext.page.getByRole('button', { name: 'Check', exact: true }).click();
  await ext.page.getByRole('textbox').fill('Bijli connection aaj raat kat jayega. Turant call karein aur yeh app install karein: Bijli-Bill-Update.apk');
  await ext.page.getByRole('main').getByRole('button', { name: 'Check' }).click();
  await expect(ext.page.getByText('Dangerous', { exact: true })).toBeVisible();
  await expect(ext.page.getByRole('listitem').first()).toContainText('Sends an app file (.apk)');
  await expect(ext.page.getByText('Do not open the file.')).toBeVisible();
});
