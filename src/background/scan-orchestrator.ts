// scan-orchestrator.ts — runs inside service worker, NO DOM access allowed
import { levelOf, scoreLink } from '../analyzers/link-scanner';
import { classifyUrl } from '../ml/phishing-url-classifier';
import { getSettings } from '../shared/storage';
import { isAllowlisted } from './allowlist-manager';
import { logThreat } from './db';
import { checkVirusTotal } from './link-reputation';
import { blockDangerousUrl } from './mv3-blocker';
import { siteInfo } from './site-lists';
import { checkFeeds } from './threat-feed';

const scanCache = new Map<string, { result: any; ts: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const CACHE_LIMIT = 5000;

export async function scanUrl(url: string): Promise<any> {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url) || !URL.canParse(url)) {
    return { url, threatScore: 0, threatLevel: 'safe', reasons: [] };
  }
  if (await isAllowlisted(url)) {
    return { url, threatScore: 0, threatLevel: 'safe', reasons: [{ code: 'ALLOWLISTED', label: 'Allowlisted', severity: 'low' }] };
  }

  const cached = scanCache.get(url);
  if (cached && Date.now() - cached.ts < CACHE_TTL) return cached.result;

  const settings = await getSettings();
  const [mlScore, feed, site, virusTotal] = await Promise.all([
    settings.enableMLScanning ? classifyUrl(url) : 0,
    checkFeeds(url),
    siteInfo(new URL(url).hostname),
    settings.privacyMode ? null : checkVirusTotal(url),
  ]);

  const { score, reasons } = scoreLink(url, { ...site, mlScore, feed, virusTotal });
  const result = {
    url, threatScore: score, threatLevel: levelOf(score), reasons, mlScore, feedMatch: feed !== null, vtResult: virusTotal,
  };

  if (scanCache.size >= CACHE_LIMIT) scanCache.clear();
  scanCache.set(url, { result, ts: Date.now() });

  if (score > 30) await logThreat(result);
  if (score >= 70) {
    // On shared hosts only this one link is blocked, never everyone else's pages
    await blockDangerousUrl(url, score, site.popular).catch((e) => console.warn('[ShieldAI] Could not block', url, e));
  }
  return result;
}
