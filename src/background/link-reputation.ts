// link-reputation.ts — optional online lookups. The caller must skip these in privacy mode.
import type { ExtensionSettings } from '../shared/types';

export async function checkVirusTotal(url: string, settings: ExtensionSettings): Promise<{ positives: number; total: number } | null> {
  if (!settings.enableVirusTotal || !settings.virusTotalApiKey) return null;
  const headers = { 'x-apikey': settings.virusTotalApiKey };
  try {
    const id = btoa(unescape(encodeURIComponent(url))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    const res = await fetch(`https://www.virustotal.com/api/v3/urls/${id}`, { headers });
    if (!res.ok) return null; // also when VirusTotal has never seen the link
    const stats: Record<string, number> = (await res.json())?.data?.attributes?.last_analysis_stats ?? {};
    return {
      positives: (stats.malicious ?? 0) + (stats.suspicious ?? 0),
      total: Object.values(stats).reduce((a, b) => a + b, 0),
    };
  } catch {
    return null;
  }
}

/** True if Google Safe Browsing lists the link. */
export async function checkSafeBrowsing(url: string, settings: ExtensionSettings): Promise<boolean> {
  if (!settings.enableGoogleSafeBrowsing || !settings.safeBrowsingApiKey) return false;
  try {
    const key = encodeURIComponent(settings.safeBrowsingApiKey);
    const res = await fetch(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${key}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client: { clientId: 'shieldai', clientVersion: chrome.runtime.getManifest().version },
        threatInfo: {
          threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE'],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: [{ url }],
        },
      }),
    });
    return res.ok && ((await res.json()).matches?.length ?? 0) > 0;
  } catch {
    return false;
  }
}

/** Follows a short link such as bit.ly/x and returns where it ends, or null. */
export async function expandShortLink(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { method: 'HEAD', credentials: 'omit', signal: AbortSignal.timeout(5000) });
    return res.url && res.url !== url ? res.url : null;
  } catch {
    return null;
  }
}
