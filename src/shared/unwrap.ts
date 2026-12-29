// unwrap.ts — mail and chat services wrap links in their own address; this returns the real one
const WRAPPERS: Array<[RegExp, string[]]> = [
  [/\.safelinks\.protection\.outlook\.com$/, ['url']],
  [/^(www\.)?google\.[a-z.]{2,6}$/, ['q', 'url']],
  [/^(l|lm)\.(facebook|instagram)\.com$/, ['u']],
];

/** The wrapped link, or null if this is an ordinary link. */
export function unwrap(url: string): string | null {
  const { hostname, pathname, searchParams } = new URL(url);
  const names = WRAPPERS.find(([host]) => host.test(hostname))?.[1];
  if (!names || (hostname.includes('google.') && pathname !== '/url')) return null;
  const inner = names.map((n) => searchParams.get(n)).find((v) => v && /^https?:\/\//i.test(v) && URL.canParse(v));
  return inner ?? null;
}
