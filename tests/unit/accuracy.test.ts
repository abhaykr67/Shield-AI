// Guards detection quality. links.json holds links from sites the model was never trained on:
// phishing that was live on 29 December 2026, and real pages. messages.json is written by hand.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { brandName } from '../../src/analyzers/brands';
import { checkSender } from '../../src/analyzers/email-header';
import { scoreLink } from '../../src/analyzers/link-scanner';
import { plain, scoreText } from '../../src/analyzers/text-rules';
import { analyzeText } from '../../src/analyzers/text-threat-classifier';
import { predictText } from '../../src/ml/text-model';
import { predictUrl } from '../../src/ml/url-model';
import { hash32, siteOf } from '../../src/shared/site';
import { unwrap } from '../../src/shared/unwrap';

const json = (path: string) => JSON.parse(fs.readFileSync(path, 'utf8'));
const load = (file: string) => {
  const { bias, scale, weights } = json(`public/models/${file}`);
  return { bias, scale, weights: new Int8Array(Buffer.from(weights, 'base64')) };
};
const model = load('url-model.json');
const textModel = load('text-model.json');
const scoreMessage = (text: string) => scoreText(text, predictText(textModel, plain(text))).score;
const popular = new Set(new Uint32Array(new Uint8Array(fs.readFileSync('public/datasets/popular-sites.bin')).buffer));
const shared = new Set(json('public/datasets/shared-hosts.json'));
const builders = new Set(json('public/datasets/site-builders.json'));

function score(url: string): number {
  const host = new URL(url).hostname;
  const site = siteOf(host);
  const onBuilder = builders.has(site.domain) && host.replace(/^www\./, '') !== site.domain;
  return scoreLink(url, {
    mlScore: predictUrl(model, url),
    popular: popular.has(hash32(site.domain)) && !onBuilder,
    hosted: site.hosted || onBuilder,
    shared: shared.has(host),
    feed: null, // blocklists are ignored: this measures links nobody has reported yet
    virusTotal: null,
    safeBrowsing: false,
  }).score;
}
const share = (scores: number[], min: number) => scores.filter((s) => s >= min).length / scores.length;

describe('links', () => {
  const links = json('tests/fixtures/links.json');
  it('flags most phishing that is not on any blocklist', () => {
    expect(share(links.phishing.map(score), 40)).toBeGreaterThan(0.72);
  });
  it('rarely flags real pages, and almost never calls them dangerous', () => {
    const real = links.legitimate.map(score);
    expect(share(real, 40)).toBeLessThan(0.02);
    expect(share(real, 70)).toBeLessThan(0.003);
  });
  it.each([
    'https://paypa1.com/', 'https://amaz0n-support.net/', 'https://xn--pypal-4ve.com/', 'https://arnazon-prime.shop/',
    'https://sites.google.com/view/paypal-login-verify', 'http://sbi-kyc-update.xyz/login', 'https://google.com@evil.site/',
    'https://parivahan-gov-in.site/challan', 'http://pmkisan.gov.in.claim-now.top/', 'https://my-files.example/invite.apk',
  ])('flags %s', (url) => expect(score(url)).toBeGreaterThanOrEqual(40));
  it.each([
    'https://www.amazon.co.uk/', 'https://www.bankofbaroda.co.in/', 'https://www.onlinesbi.sbi/', 'https://github.com/login',
    'https://accounts.zoho.com/signin?update=account', 'https://pineapplesupport.org/',
    'https://pmkisan.gov.in/', 'https://echallan.parivahan.gov.in/index', 'https://www.gov.uk/browse', 'https://uidai.gov.in/', 'https://governance.example.org/',
  ])('trusts %s', (url) => expect(score(url)).toBeLessThan(40));
});

it('writes brand names the way people do', () => {
  expect(['sbi', 'paypal', 'hdfcbank', 'netflix'].map(brandName)).toEqual(['SBI', 'PayPal', 'HDFC Bank', 'Netflix']);
  expect(checkSender('SBI Care <help@alerts.xyz>', () => false).reasons[0]!.label).toBe('Sender is not "SBI"');
});

describe('messages', () => {
  const messages = json('tests/fixtures/messages.json');
  it.each(messages.scam)('flags: %s', (text: string) => expect(scoreMessage(text)).toBeGreaterThanOrEqual(40));
  it.each(messages.legitimate)('trusts: %s', (text: string) => expect(scoreMessage(text)).toBeLessThan(40));

  it('explains what gave a message away, and what to do', () => {
    const { reasons, advice } = analyzeText('Your parcel is held. Share the OTP you received to release it.');
    expect(reasons[0]).toMatchObject({ label: 'Asks for your OTP', quote: expect.stringContaining('Share the OTP') });
    expect(analyzeText('Your account will be suspended today. Verify now').reasons.map((r) => r.quote)).toContain('Your account will be suspended today.');
    expect(advice).toContain('Do not click, pay or reply');
    expect(analyzeText('See you at lunch').advice).toBeNull();
  });
  it('sees through invisible characters and lookalike letters', () => {
    expect(scoreText('You are under dig\u200bital аrrest').score).toBeGreaterThanOrEqual(70);
  });
  it('stays fast on long and repetitive text', () => {
    const start = performance.now();
    for (const t of ['otp share '.repeat(2000), 'account '.repeat(2500), '₹1000 '.repeat(3000), 'a'.repeat(20_000)]) scoreText(t);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

describe('senders', () => {
  const check = (from: string, known = false) => checkSender(from, () => known).score;
  it('flags borrowed names and lookalike domains', () => {
    expect(check('PayPal <service@random-shop.xyz>')).toBeGreaterThanOrEqual(40);
    expect(check('Support <help@paypa1-secure.xyz>')).toBeGreaterThanOrEqual(40);
  });
  it('trusts real companies and people', () => {
    expect(check('PayPal <service@paypal.com>', true)).toBe(0);
    expect(check('Asha Rao <asha.rao@gmail.com>', true)).toBe(0);
  });
});

describe('wrapped links', () => {
  it.each([
    ['https://nam12.safelinks.protection.outlook.com/?url=http%3A%2F%2Fevil.xyz%2Fa&data=05', 'http://evil.xyz/a'],
    ['https://www.google.com/url?q=https://evil.xyz/&sa=D', 'https://evil.xyz/'],
    ['https://l.facebook.com/l.php?u=https%3A%2F%2Fevil.xyz%2F', 'https://evil.xyz/'],
  ])('finds the real link in %s', (url, real) => expect(unwrap(url)).toBe(real));
  it.each(['https://www.google.com/search?q=https://a.com', 'https://google.com.evil.xyz/url?q=https://a.com', 'https://example.com/?url=https://a.com'])(
    'leaves %s alone', (url) => expect(unwrap(url)).toBeNull());
});
