import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hash53, linkHash } from '../../src/shared/site';
import { cleanDomain, isTrusted } from '../../src/shared/trusted';

const load = (file: string) => {
  const bytes = fs.readFileSync(`public/datasets/${file}`);
  return new Set(new Float64Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)));
};

describe('bundled phishing list', () => {
  const source: string[] = [
    ...JSON.parse(fs.readFileSync('data/phishing-urls.json', 'utf8')).map((e: { url: string }) => e.url),
    ...fs.readFileSync('data/openphish-feed.txt', 'utf8').split('\n').map((l) => l.trim()),
  ].filter((u) => URL.canParse(u));
  const links = load('phishing-links.bin');
  const hosts = load('phishing-hosts.bin');

  it('contains every link of the source data', () => {
    expect(source.length).toBeGreaterThan(10_000);
    expect(source.filter((u) => !links.has(linkHash(u)) || !hosts.has(hash53(new URL(u).hostname)))).toEqual([]);
  });

  it('matches no real page of the test samples', () => {
    const { legitimate } = JSON.parse(fs.readFileSync('tests/fixtures/links.json', 'utf8'));
    expect(legitimate.length).toBeGreaterThan(100);
    expect(legitimate.filter((u: string) => links.has(linkHash(u)))).toEqual([]);
  });

  it('ignores the scheme, a trailing slash and the #fragment', () => {
    expect(linkHash('http://a.test/x/#y')).toBe(linkHash('https://a.test/x'));
    expect(linkHash('https://a.test/x')).not.toBe(linkHash('https://a.test/X'));
  });
});

describe('trusted sites', () => {
  it('accepts addresses and domains, and rejects other text', () => {
    expect(['https://www.Example.com/a', 'example.com', 'not a site', ''].map(cleanDomain)).toEqual([
      'example.com', 'example.com', null, null,
    ]);
  });

  it('covers subdomains but not lookalike names', () => {
    expect(isTrusted('https://mail.example.com/', ['example.com'])).toBe(true);
    expect(isTrusted('https://badexample.com/', ['example.com'])).toBe(false);
    expect(isTrusted('https://example.com.evil.xyz/', ['example.com'])).toBe(false);
  });
});
