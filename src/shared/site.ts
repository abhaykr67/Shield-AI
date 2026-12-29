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
