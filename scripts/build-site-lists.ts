// Builds the site lists shipped with the extension: npm run lists
//   popular-sites.bin  hashes of the 100,000 most visited sites (Tranco)
//   shared-hosts.json  popular hosts where strangers can post content, such as docs.google.com or bit.ly
//   phishing-links.bin hashes of known phishing links (PhishTank and OpenPhish), and phishing-hosts.bin of their hosts
//   site-builders.json popular sites that give each user a subdomain, such as weebly.com
import fs from 'node:fs';
import { hash32, hash53, linkHash, siteOf } from '../src/shared/site';

const popular = new Set<number>();
for (const line of fs.readFileSync('data/top-1m-domains.csv', 'utf8').split('\n').slice(0, 100_000)) {
  const domain = line.split(',')[1]?.trim();
  if (!domain) continue;
  const site = siteOf(domain);
  if (!site.hosted) popular.add(hash32(site.domain));
}

const links = new Map<string, number>();
const subdomains = new Map<string, Set<string>>();
const phishing: string[] = [
  ...JSON.parse(fs.readFileSync('data/phishing-urls.json', 'utf8')).map((e: { url: string }) => e.url),
  ...fs.readFileSync('data/openphish-feed.txt', 'utf8').split('\n').map((l) => l.trim()),
].filter((u) => URL.canParse(u));

for (const url of phishing) {
  const host = new URL(url).hostname;
  const { domain } = siteOf(host);
  if (!popular.has(hash32(domain))) continue;
  links.set(host, (links.get(host) ?? 0) + 1);
  if (host.split('.').length === domain.split('.').length + 1 && !host.startsWith('www.')) {
    subdomains.set(domain, (subdomains.get(domain) ?? new Set()).add(host));
  }
}
// Big companies also have many subdomains, but they run those themselves
const COMPANIES = new Set(['google.com', 'adobe.com', 'microsoft.com', 'office.com', 'yahoo.com', 'amazon.com', 'facebook.com']);
const builders = [...subdomains].filter(([d, hosts]) => hosts.size >= 5 && !COMPANIES.has(d)).map(([d]) => d).sort();
const shared = [...links]
  .filter(([host, n]) => n >= 3 && !(builders.includes(siteOf(host).domain) && host !== siteOf(host).domain))
  .map(([host]) => host)
  .sort();

const writeHashes = (file: string, hashes: number[]) =>
  fs.writeFileSync(`public/datasets/${file}`, Buffer.from(Float64Array.from(new Set(hashes)).sort().buffer));
writeHashes('phishing-links.bin', phishing.map(linkHash));
writeHashes('phishing-hosts.bin', phishing.map((u) => hash53(new URL(u).hostname)));
fs.writeFileSync('public/datasets/popular-sites.bin', Buffer.from(Uint32Array.from(popular).sort().buffer));
fs.writeFileSync('public/datasets/shared-hosts.json', JSON.stringify(shared));
fs.writeFileSync('public/datasets/site-builders.json', JSON.stringify(builders));
console.log(`${phishing.length} phishing links, ${popular.size} popular sites, ${shared.length} shared hosts, ${builders.length} site builders`);
