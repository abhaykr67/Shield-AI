// threat-feed.ts — known phishing links: a bundled list plus live feeds refreshed every six hours
import { hash53, linkHash } from '../shared/site';
import { siteInfo } from './site-lists';

const FEED_URLS = [
  'https://openphish.com/feed.txt',
  'https://raw.githubusercontent.com/mitchellkrogza/Phishing.Database/master/phishing-links-NEW-today.txt',
];
const STORAGE_KEY = 'liveFeed';

interface Feed {
  links: Set<number>;
  hosts: Set<number>;
}

let feed: Promise<Feed> | null = null;

async function bundled(file: string): Promise<Float64Array> {
  const res = await fetch(chrome.runtime.getURL(`datasets/${file}`));
  return new Float64Array(await res.arrayBuffer());
}

function getFeed(): Promise<Feed> {
  feed ??= (async () => {
    const [links, hosts, stored] = await Promise.all([
      bundled('phishing-links.bin'),
      bundled('phishing-hosts.bin'),
      chrome.storage.local.get(STORAGE_KEY),
    ]);
    const live = stored[STORAGE_KEY] ?? { links: [], hosts: [] };
    return { links: new Set([...links, ...live.links]), hosts: new Set([...hosts, ...live.hosts]) };
  })();
  return feed;
}

async function download(url: string): Promise<string[]> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return [];
    return (await res.text()).split('\n').map((l) => l.trim()).filter((l) => /^https?:/.test(l) && URL.canParse(l));
  } catch {
    return [];
  }
}

/** Returns how many live links were loaded; 0 means every feed was unreachable and the old data was kept. */
export async function refreshThreatFeeds(): Promise<{ links: number }> {
  const urls = (await Promise.all(FEED_URLS.map(download))).flat();
  if (urls.length > 0) {
    const links = [...new Set(urls.map(linkHash))];
    const hosts = [...new Set(urls.map((u) => hash53(new URL(u).hostname)))];
    await chrome.storage.local.set({ [STORAGE_KEY]: { links, hosts } });
    feed = null;
  }
  // Lists stored by older versions
  await chrome.storage.local.remove(['threatHosts', 'threatUrls', 'feedsUpdatedAt']);
  return { links: urls.length };
}

/** Whether this exact link, or another link on the same site, is known phishing. */
export async function checkFeeds(url: string): Promise<'link' | 'site' | null> {
  const { links, hosts } = await getFeed();
  const { hostname } = new URL(url);
  if (links.has(linkHash(url))) return 'link';
  // One bad page does not make all of t.me or surveymonkey.com bad
  if (hosts.has(hash53(hostname)) && !(await siteInfo(hostname)).popular) return 'site';
  return null;
}
