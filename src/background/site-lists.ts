// site-lists.ts — bundled lists of well-known sites (built by scripts/build-site-lists.ts)
import { hash32, siteOf } from '../shared/site';

interface Lists {
  popular: Set<number>;
  shared: Set<string>;
  builders: Set<string>;
}

let lists: Promise<Lists> | null = null;

const get = (path: string) => fetch(chrome.runtime.getURL(`datasets/${path}`));

function load(): Promise<Lists> {
  lists ??= (async () => {
    const [popular, shared, builders] = await Promise.all([
      get('popular-sites.bin').then((r) => r.arrayBuffer()),
      get('shared-hosts.json').then((r) => r.json()),
      get('site-builders.json').then((r) => r.json()),
    ]);
    return { popular: new Set(new Uint32Array(popular)), shared: new Set(shared), builders: new Set(builders) };
  })();
  return lists;
}

export interface SiteInfo {
  /** One of the 100,000 most visited sites, and run by its owner */
  popular: boolean;
  /** On a platform where anyone can open a site */
  hosted: boolean;
  /** A popular host where strangers can post content */
  shared: boolean;
}

export async function siteInfo(hostname: string): Promise<SiteInfo> {
  const { popular, shared, builders } = await load();
  const site = siteOf(hostname);
  const onBuilder = builders.has(site.domain) && hostname.replace(/^www\./, '') !== site.domain;
  return {
    popular: popular.has(hash32(site.domain)) && !onBuilder,
    hosted: site.hosted || onBuilder,
    shared: shared.has(hostname),
  };
}
