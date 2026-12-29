// scan-orchestrator.ts — runs inside service worker, NO DOM access allowed
import { levelOf, scoreLink } from '../analyzers/link-scanner';
import { classifyUrl } from '../ml/load-model';
import { URL_SHORTENERS } from '../shared/constants';
import { getSettings } from '../shared/storage';
import { isTrusted } from '../shared/trusted';
import type { LinkScanResult } from '../shared/types';
import { unwrap } from '../shared/unwrap';
import { logThreat } from './db';
import { checkSafeBrowsing, checkVirusTotal, expandShortLink } from './link-reputation';
import { blockDangerousUrl } from './mv3-blocker';
import { siteInfo } from './site-lists';
import { checkFeeds } from './threat-feed';

const scanCache = new Map<string, { result: LinkScanResult; ts: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const CACHE_LIMIT = 5000;

/** Call when settings change, since they affect scores. */
export const clearScanCache = () => scanCache.clear();

export async function scanUrl(url: string, followShortLinks = true): Promise<LinkScanResult> {
  const safe: LinkScanResult = { url, threatScore: 0, threatLevel: 'safe', reasons: [], mlScore: 0 };
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url) || !URL.canParse(url)) return safe;

  const inner = unwrap(url);
  if (inner) return { ...(await scanUrl(inner, followShortLinks)), url };

  const settings = await getSettings();
  if (isTrusted(url, settings.allowlistDomains)) {
    return { ...safe, reasons: [{ code: 'TRUSTED', label: 'You trust this site', severity: 'low', description: 'Remove it in Settings to scan it again.' }] };
  }

  const cached = scanCache.get(url);
  if (cached && Date.now() - cached.ts < CACHE_TTL) return cached.result;

  const online = !settings.privacyMode;
  const { hostname } = new URL(url);
  const [mlScore, feed, site, virusTotal, safeBrowsing] = await Promise.all([
    settings.enableMLScanning ? classifyUrl(url) : 0,
    checkFeeds(url),
    siteInfo(hostname),
    online ? checkVirusTotal(url, settings) : null,
    online ? checkSafeBrowsing(url, settings) : false,
  ]);
  let { score, reasons } = scoreLink(url, { ...site, mlScore, feed, virusTotal, safeBrowsing });

  if (followShortLinks && online && settings.expandShortLinks && URL_SHORTENERS.has(hostname.replace(/^www\./, ''))) {
    const target = await expandShortLink(url);
    const end = target && (await scanUrl(target, false));
    if (end && end.threatScore > score) {
      score = end.threatScore;
      reasons = [
        { code: 'LEADS_TO', label: `Leads to ${new URL(end.url).hostname}`, severity: 'high', description: `This short link opens ${end.url}` },
        ...end.reasons,
      ];
    }
  }

  const result: LinkScanResult = { url, threatScore: score, threatLevel: levelOf(score), reasons, mlScore };
  if (scanCache.size >= CACHE_LIMIT) scanCache.clear();
  scanCache.set(url, { result, ts: Date.now() });

  if (score > 30) await logThreat(result);
  if (score >= 70) {
    // On shared hosts only this one link is blocked, never everyone else's pages
    await blockDangerousUrl(url, score, site.popular).catch((e) => console.warn('[ShieldAI] Could not block', url, e));
  }
  return result;
}
