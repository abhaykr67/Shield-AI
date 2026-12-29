/**
 * npm run setup — downloads source data into data/. To fetch fresh copies, delete the old files first,
 * then run npm run lists to rebuild what the extension ships.
 * Requires Node.js 18+ and: npm i (includes unzipper devDependency).
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pipeline } from 'stream/promises';
import { createWriteStream } from 'fs';
import unzipper from 'unzipper';
import crypto from 'crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');

fs.mkdirSync(DATA_DIR, { recursive: true });

const downloads = [
  {
    name: 'PhishTank verified phishing URLs',
    url: 'https://data.phishtank.com/data/online-valid.json',
    dest: path.join(DATA_DIR, 'phishing-urls.json'),
    // Links to scammers' own Telegram bots contain access tokens, which GitHub reports as leaked secrets
    clean: (text) => JSON.stringify(JSON.parse(text).filter((e) => !/api\.telegram\.org\/bot/i.test(e.url))),
  },
  {
    name: 'OpenPhish community feed',
    url: 'https://openphish.com/feed.txt',
    dest: path.join(DATA_DIR, 'openphish-feed.txt'),
  },
  {
    name: 'Tranco Top 1M domains (source of the popular site list)',
    url: 'https://tranco-list.eu/top-1m.csv.zip',
    dest: path.join(DATA_DIR, 'top-1m-domains.csv'),
    unzip: true,
    zipEntry: 'top-1m.csv',
  },
];

async function fetchBuffer(url, options = {}, redirects = 0) {
  if (redirects > 8) throw new Error('Too many redirects');
  const res = await fetch(url, {
    redirect: 'manual',
    headers: { 'User-Agent': 'ShieldAI-setup/1.0' },
    ...options,
  });
  if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
    const next = new URL(res.headers.get('location'), url).href;
    return fetchBuffer(next, options, redirects + 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function downloadOnce(item) {
  const init = {};
  if (item.method === 'POST') {
    init.method = 'POST';
    init.headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
    init.body = item.body ?? '';
  }
  const buf = await fetchBuffer(item.url, init);
  if (item.expectedSha256) {
    const hash = crypto.createHash('sha256').update(buf).digest('hex');
    if (hash !== item.expectedSha256) {
      throw new Error(`Checksum mismatch for ${item.name}`);
    }
  }
  if (item.unzip) {
    const directory = await unzipper.Open.buffer(buf);
    const entry = directory.files.find(
      (f) =>
        f.path === item.zipEntry ||
        f.path.endsWith('/' + item.zipEntry) ||
        f.path.endsWith(item.zipEntry),
    );
    if (!entry) throw new Error(`Zip entry not found: ${item.zipEntry}`);
    const stream = entry.stream();
    await pipeline(stream, createWriteStream(item.dest));
  } else {
    fs.mkdirSync(path.dirname(item.dest), { recursive: true });
    fs.writeFileSync(item.dest, item.clean ? item.clean(buf.toString('utf8')) : buf);
  }
}

async function downloadWithRetry(item, attempts) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      await downloadOnce(item);
      return;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
  throw lastErr;
}

async function downloadAll() {
  for (const item of downloads) {
    if (fs.existsSync(item.dest)) {
      console.log(`✓ Already exists: ${path.relative(ROOT, item.dest)}`);
      continue;
    }
    process.stdout.write(`⬇ Downloading: ${item.name}… `);
    try {
      await downloadWithRetry(item, 3);
      const stat = fs.statSync(item.dest);
      console.log(`✓ Saved (${stat.size} bytes)`);
    } catch (e) {
      console.log(`FAILED: ${e.message}`);
    }
  }
  console.log('\n✅ Download pass complete.\n');
}

downloadAll().catch((e) => {
  console.error(e);
  process.exit(1);
});
