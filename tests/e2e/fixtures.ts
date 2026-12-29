import { test as base, chromium, expect, type BrowserContext, type Page } from '@playwright/test';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';

const DIST = path.resolve('dist');

interface Extension {
  context: BrowserContext;
  id: string;
  /** An extension page, for calling chrome.* APIs */
  page: Page;
  /** Port of a local site that answers for every *.test and *.xyz host */
  port: number;
  send: (message: object) => Promise<any>;
  setSettings: (settings: object) => Promise<void>;
}

// Each test gets its own browser profile. All other hosts are unreachable, so results
// never depend on the internet and nothing leaves the machine.
export const test = base.extend<{ ext: Extension; agree: boolean }>({
  /** Whether to agree on the welcome page before the test starts */
  agree: [true, { option: true }],
  ext: async ({ agree }, use) => {
    const server = http.createServer((req, res) => {
      if (req.url?.endsWith('.png')) {
        // Slow and without CORS headers, like many image servers
        res.setHeader('content-type', 'image/png');
        const image = fs.readFileSync(path.join('tests/fixtures', path.basename(req.url)));
        setTimeout(() => res.end(image), 1500);
        return;
      }
      res.setHeader('content-type', 'text/html');
      if (req.url === '/scam-image') {
        res.setHeader('content-security-policy', "default-src 'none'; img-src *");
        res.end(`<p><img src="http://images.test:${port}/scam-text.png"></p>`);
        return;
      }
      res.end('<title>Test site</title><h1>Test site</h1><input id="text"><form><input id="pw" type="password"></form>');
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as AddressInfo).port;

    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'shieldai-e2e-'));
    const context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      headless: true,
      args: [
        `--disable-extensions-except=${DIST}`,
        `--load-extension=${DIST}`,
        '--host-resolver-rules=MAP *.test 127.0.0.1, MAP *.xyz 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      ],
    });
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const id = worker.url().split('/')[2]!;
    const isWelcome = (p: Page) => p.url().endsWith('/welcome.html');
    await expect.poll(() => context.pages().some(isWelcome)).toBe(true);
    const welcome = context.pages().find(isWelcome)!;
    if (agree) {
      await welcome.getByRole('button', { name: 'Agree and turn on' }).click();
      await expect(welcome.getByText('ShieldAI is on.')).toBeVisible();
      await welcome.close();
    }
    const page = await context.newPage();
    await page.goto(`chrome-extension://${id}/options.html`);

    await use({
      context,
      id,
      page,
      port,
      send: (message) => page.evaluate((m) => chrome.runtime.sendMessage(m), message),
      setSettings: (settings) => page.evaluate((s) => chrome.storage.sync.set({ settings: s }), settings),
    });

    await context.close();
    server.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  },
});

export { expect };
