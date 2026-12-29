// Trains the URL model: npm run train
//   data/legit-links.json      real pages linked from Hacker News and Wikipedia
//   tests/fixtures/links.json  benchmark links; their sites are left out of training so the test stays fair
// Phishing links come from PhishTank and home pages from Tranco (npm run setup).
import fs from 'node:fs';
import { hash32, siteOf } from '../src/shared/site';
import { MODEL_SIZE, predictUrl, urlFeatures, type UrlModel } from '../src/ml/url-model';

const read = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));
const site = (u: string) => siteOf(new URL(u).hostname).domain;
const valid = (u: string) => /^https?:/.test(u) && URL.canParse(u);
const [legitFile, excludeFile] = process.argv.slice(2);
const excluded = new Set<string>(excludeFile ? (Object.values(read(excludeFile)).flat() as string[]).filter(valid).map(site) : []);

/** At most `max` links per site, so a few busy sites do not dominate */
function sample(urls: string[], max: number): string[] {
  const seen = new Map<string, number>();
  return urls.filter((u) => {
    if (!valid(u) || u.length > 2000) return false;
    const s = site(u);
    const n = seen.get(s) ?? 0;
    seen.set(s, n + 1);
    return n < max && !excluded.has(s);
  });
}

const tranco = fs.readFileSync('data/top-1m-domains.csv', 'utf8').split('\n').map((l) => l.split(',')[1]?.trim()).filter(Boolean) as string[];
const every = (n: number, offset = 0) => tranco.filter((_, i) => i % n === offset);
const LOGIN = ['login', 'signin', 'account/login', 'users/sign_in', 'accounts/login?next=/', 'account/settings', 'verify-email', 'support/contact', 'help/billing', 'password/reset'];

// Newsletters link through tracking addresses full of random characters
let seed = 1;
const random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const token = () => Array.from({ length: 20 + Math.floor(random() * 100) }, () => CHARS[Math.floor(random() * 64)]).join('');
const TRACKING = [
  (d: string) => `https://click.${d}/ls/click?upn=${token()}`,
  (d: string) => `https://links.${d}/e/c/${token()}/${token()}`,
  (d: string) => `https://email.${d}/c/${token()}`,
  (d: string) => `https://go.${d}/r/?id=${token()}`,
  (d: string) => `https://${d}/unsubscribe?u=${token()}`,
  (d: string) => `https://trk.${d}/CL0/https:%2F%2F${d}%2Fblog/1/${token()}`,
];

const phish = sample(read('public/datasets/phishing-urls.json').map((e: any) => e.url ?? e), 3);
const legit = [
  ...sample(read(legitFile!), 3),
  ...sample(every(50).map((d) => `https://${d}/`), 1),
  // Real sites have sign-in pages too
  ...sample(every(100, 7).map((d, i) => `https://${d}/${LOGIN[i % LOGIN.length]}`), 1),
  ...sample(every(200, 13).map((d, i) => TRACKING[i % TRACKING.length]!(d)), 1),
];

const rows = [...phish.map((u) => ({ u, y: 1 })), ...legit.map((u) => ({ u, y: 0 }))].map((r) => ({
  ...r,
  f: urlFeatures(r.u),
  held: hash32(site(r.u)) % 10 === 0,
}));
const train = rows.filter((r) => !r.held);
const balance = legit.length / phish.length;
console.log(`phishing ${phish.length}, legitimate ${legit.length}, held out ${rows.length - train.length}`);

// Logistic regression, AdaGrad with a little L2
const w = new Float32Array(MODEL_SIZE);
const g = new Float32Array(MODEL_SIZE).fill(1e-3);
let bias = 0;
for (let epoch = 0; epoch < 8; epoch++) {
  for (let i = train.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [train[i], train[j]] = [train[j]!, train[i]!];
  }
  for (const { f, y } of train) {
    const norm = 1 / Math.sqrt(f.length);
    let z = bias;
    for (const i of f) z += w[i]! * norm;
    const err = (1 / (1 + Math.exp(-z)) - y) * (y ? balance : 1);
    bias -= 0.01 * err;
    for (const i of f) {
      const grad = err * norm + 2e-5 * w[i]!;
      g[i]! += grad * grad;
      w[i]! -= (0.15 * grad) / Math.sqrt(g[i]!);
    }
  }
}

const peak = w.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
const model: UrlModel = { bias, scale: peak / 127, weights: Int8Array.from(w, (x) => Math.round((x / peak) * 127)) };
fs.mkdirSync('public/models', { recursive: true });
fs.writeFileSync('public/models/url-model.json', JSON.stringify({ bias: model.bias, scale: model.scale, weights: Buffer.from(model.weights.buffer).toString('base64') }));

const rate = (y: number, t: number) => {
  const s = rows.filter((r) => r.held && r.y === y);
  return ((100 * s.filter((r) => predictUrl(model, r.u) >= t).length) / s.length).toFixed(1) + '%';
};
for (const t of [0.5, 0.7, 0.8, 0.9, 0.95]) console.log(`p >= ${t}: phishing ${rate(1, t)}, legitimate ${rate(0, t)}`);
