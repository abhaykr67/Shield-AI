import { siteOf } from './site';

/** "https://www.Example.com/a" and "example.com" both become "example.com"; null if it is not a site. */
export function cleanDomain(input: string): string | null {
  const text = input.trim().toLowerCase();
  const url = /^https?:\/\//.test(text) ? text : `https://${text}`;
  if (!text || !URL.canParse(url)) return null;
  const host = new URL(url).hostname.replace(/^www\./, '');
  return host.includes('.') ? host : null;
}

export function isTrusted(url: string, trusted: string[]): boolean {
  const host = new URL(url).hostname;
  return trusted.some((d) => host === d || host.endsWith(`.${d}`));
}

/** What "Trust this site" should add: the owner's whole site, but only one user's page on shared platforms. */
export const trustDomainOf = (url: string) => siteOf(new URL(url).hostname).domain;
