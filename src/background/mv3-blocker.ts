// mv3-blocker.ts — aggressive mode: sends dangerous pages to warning.html via declarativeNetRequest
import { scanUrl } from './scan-orchestrator';
import { getSettings } from '../shared/storage';
import { createQueue } from '../shared/serial';
import { getRegistrableDomain } from '../shared/utils';

const PROCEED_KEY = 'shieldai_proceed_hosts';
const DANGEROUS_SCORE = 70;
const MAX_RULES = 900; // Chrome allows 1000 regex rules

const NEVER_BLOCK = new Set([
  'google.com', 'bing.com', 'microsoft.com', 'apple.com',
  'amazon.com', 'facebook.com', 'youtube.com', 'twitter.com',
  'x.com', 'instagram.com', 'linkedin.com', 'github.com',
  'wikipedia.org', 'reddit.com', 'yahoo.com',
]);

// Anyone can publish on these hosts, so only the exact link is blocked, never the whole site.
const SHARED_HOSTS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'rb.gy', 'is.gd', 'cutt.ly',
  't.me', 'wa.me', 'forms.gle', 'linktr.ee', 'about.me', 'telegra.ph', '1drv.ms',
  'vk.com', 'padlet.com', 'issuu.com', 'airtable.com', 'dropbox.com', 'evernote.com',
  'jotform.com', 'surveymonkey.com',
]);

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** The pattern to block for a URL, or null if it must never be blocked. */
export function blockPattern(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(parsed.protocol)) return null;
  if (NEVER_BLOCK.has(getRegistrableDomain(parsed.hostname) ?? '')) return null;

  if (SHARED_HOSTS.has(parsed.hostname.replace(/^www\./, ''))) {
    parsed.hash = '';
    return `^${escapeRegex(parsed.href)}$`;
  }
  return `^https?:\\/\\/([^\\/@]+\\.)?${escapeRegex(parsed.hostname)}(:\\d+)?\\/.*`;
}

const warningUrl = (score: number, target: string) =>
  chrome.runtime.getURL(`warning.html?score=${score}#${target}`);

async function getProceedHosts(): Promise<string[]> {
  const data = await chrome.storage.session.get(PROCEED_KEY);
  return (data[PROCEED_KEY] as string[] | undefined) ?? [];
}

// Rule changes run one at a time; parallel scans would otherwise pick the same rule id.
const enqueue = createQueue();

export function blockDangerousUrl(url: string, score: number): Promise<void> {
  return enqueue(async () => {
    if ((await getSettings()).protectionMode !== 'aggressive') return;
    const regexFilter = blockPattern(url);
    if (!regexFilter) return;
    if ((await getProceedHosts()).includes(new URL(url).hostname)) return;

    const existing = await chrome.declarativeNetRequest.getDynamicRules();
    if (existing.some((r) => r.condition.regexFilter === regexFilter)) return;

    const { isSupported, reason } = await chrome.declarativeNetRequest.isRegexSupported({ regex: regexFilter });
    if (!isSupported) throw new Error(`Cannot block ${url}: ${reason}`);

    const ids = existing.map((r) => r.id).sort((a, b) => a - b);
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ids.slice(0, Math.max(0, ids.length - MAX_RULES + 1)),
      addRules: [
        {
          id: (ids[ids.length - 1] ?? 0) + 1,
          priority: 1,
          action: {
            type: chrome.declarativeNetRequest.RuleActionType.REDIRECT,
            redirect: { regexSubstitution: warningUrl(score, '\\0') },
          },
          condition: {
            regexFilter,
            resourceTypes: [
              chrome.declarativeNetRequest.ResourceType.MAIN_FRAME,
              chrome.declarativeNetRequest.ResourceType.SUB_FRAME,
            ],
          },
        },
      ],
    });
  });
}

/** Called when the user leaves aggressive mode. */
export function clearBlockRules(): Promise<void> {
  return enqueue(async () => {
    const existing = await chrome.declarativeNetRequest.getDynamicRules();
    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: existing.map((r) => r.id) });
  });
}

/** "I understand the risk": lets the host through until the browser restarts. */
export function proceedAnyway(url: string): Promise<void> {
  return enqueue(async () => {
    const hosts = new Set(await getProceedHosts()).add(new URL(url).hostname);
    await chrome.storage.session.set({ [PROCEED_KEY]: [...hosts] });

    const existing = await chrome.declarativeNetRequest.getDynamicRules();
    const matching = existing.filter((r) => new RegExp(r.condition.regexFilter ?? '$^').test(url));
    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: matching.map((r) => r.id) });
  });
}

/** Warning page address if this already-open page should be replaced by it, otherwise null. */
export async function getInterstitialUrl(url: string): Promise<string | null> {
  if ((await getSettings()).protectionMode !== 'aggressive' || !blockPattern(url)) return null;
  if ((await getProceedHosts()).includes(new URL(url).hostname)) return null;
  const result = await scanUrl(url);
  return result.threatScore >= DANGEROUS_SCORE ? warningUrl(result.threatScore, url) : null;
}
