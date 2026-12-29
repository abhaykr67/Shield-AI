// Guards detection quality. links.json holds links from sites the model was never trained on:
// phishing that was live on 29 December 2026, and real pages. messages.json is written by hand.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkSender } from '../../src/analyzers/email-header';
import { scoreLink } from '../../src/analyzers/link-scanner';
import { scoreText } from '../../src/analyzers/text-rules';
import { predictUrl } from '../../src/ml/url-model';
import { hash32, siteOf } from '../../src/shared/site';

const json = (path: string) => JSON.parse(fs.readFileSync(path, 'utf8'));
const { bias, scale, weights } = json('public/models/url-model.json');
const model = { bias, scale, weights: new Int8Array(Buffer.from(weights, 'base64')) };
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
  ])('flags %s', (url) => expect(score(url)).toBeGreaterThanOrEqual(40));
  it.each([
    'https://www.amazon.co.uk/', 'https://www.bankofbaroda.co.in/', 'https://www.onlinesbi.sbi/', 'https://github.com/login',
    'https://accounts.zoho.com/signin?update=account', 'https://pineapplesupport.org/',
  ])('trusts %s', (url) => expect(score(url)).toBeLessThan(40));
});

describe('messages', () => {
  const messages = json('tests/fixtures/messages.json');
  it.each(messages.scam)('flags: %s', (text: string) => expect(scoreText(text).score).toBeGreaterThanOrEqual(40));
  it.each(messages.legitimate)('trusts: %s', (text: string) => expect(scoreText(text).score).toBeLessThan(40));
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
