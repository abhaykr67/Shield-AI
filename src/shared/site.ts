import { parse } from 'tldts';

export interface Site {
  /** What one owner controls: "amazon.co.uk", or "someone.pages.dev" on hosting platforms */
  domain: string;
  /** "amazon", "someone" */
  label: string;
  /** "co.uk", "pages.dev" */
  suffix: string;
  /** True on platforms such as pages.dev or blogspot.com, where anyone can open a site */
  hosted: boolean;
  isIp: boolean;
}

export function siteOf(hostname: string): Site {
  const p = parse(hostname, { allowPrivateDomains: true });
  const domain = p.domain ?? hostname;
  return {
    domain,
    label: p.domainWithoutSuffix ?? hostname,
    suffix: p.publicSuffix ?? '',
    hosted: p.isPrivate ?? false,
    isIp: p.isIp ?? false,
  };
}

/** 32-bit FNV-1a; used for the popular-site list and the URL model's features. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** 53-bit hash (cyrb53). With 57,000 links a false match is about 1 in 150 billion. */
export function hash53(s: string): number {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}

/** Identifies a link on a blocklist: http/https, a trailing slash and #fragments make no difference. */
export function linkHash(url: string): number {
  return hash53(url.replace(/^https?:\/\//i, '').replace(/#.*$/, '').replace(/\/$/, ''));
}
