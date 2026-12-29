// link-scanner.ts — turns everything known about a link into one explained score. No I/O, so it is easy to test.
import type { LinkScanResult, ThreatReason } from '../shared/types';
import { URL_SHORTENERS } from '../shared/constants';
import { siteOf } from '../shared/site';
import { brandIn, brandName, lookalikeBrand } from './brands';

export interface LinkSignals {
  /** P(phishing) from the URL model, 0 to 1 */
  mlScore: number;
  /** One of the most visited sites */
  popular: boolean;
  /** On a website builder or free host, where anyone can open a site */
  hosted: boolean;
  /** A popular host where strangers can post content (docs.google.com, bit.ly) */
  shared: boolean;
  /** Known phishing: this exact link, or another link on the same site */
  feed: 'link' | 'site' | null;
  virusTotal: { positives: number; total: number } | null;
  /** Listed by Google Safe Browsing */
  safeBrowsing: boolean;
}

const SUSPICIOUS_TLD = /\.(xyz|top|click|loan|work|gq|ml|cf|tk|ga|buzz|icu|cam|cfd|sbs|rest|lol|cyou|bond)$/;
const ACCOUNT_WORDS =
  /log-?in|sign-?in|verif|account|password|secur|update|confirm|kyc|suspend|unlock|billing|wallet|support|refund|claim|reward|appeal/i;
// "parivahan-gov-in.site", "pmkisan.gov.in.claim.top"
const GOV_IN_NAME = /(^|[.-])(gov|govin|nic-in|gov-in)([.-]|$)/;
const PROGRAM_FILE = /\.(exe|scr|msi|bat|cmd|vbs|ps1|apk|jar|hta)$/i;

// Model probability to points. 40 is "suspicious" and 70 is "dangerous".
const CURVE = [[0, 0], [0.5, 15], [0.7, 40], [0.9, 58], [0.97, 70], [1, 80]] as const;
function modelPoints(p: number): number {
  const i = Math.max(1, CURVE.findIndex(([x]) => p <= x));
  const [x0, y0] = CURVE[i - 1]!;
  const [x1, y1] = CURVE[i]!;
  return y0 + ((p - x0) / (x1 - x0)) * (y1 - y0);
}

export function levelOf(score: number): LinkScanResult['threatLevel'] {
  return score >= 70 ? 'dangerous' : score >= 40 ? 'suspicious' : 'safe';
}

export function scoreLink(url: string, signals: LinkSignals): { score: number; reasons: ThreatReason[] } {
  const reasons: ThreatReason[] = [];
  let score = 0;
  const add = (points: number, severity: ThreatReason['severity'], code: string, label: string, description: string) => {
    score += points;
    reasons.push({ code, label, severity, description });
  };

  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, '');
  const site = siteOf(host);
  const pathAndQuery = decodeSafely(u.pathname + u.search);

  if (signals.feed === 'link') {
    add(90, 'critical', 'FEED_LINK', 'Reported phishing link', 'This exact link is on a phishing blocklist.');
  } else if (signals.feed === 'site') {
    add(82, 'critical', 'FEED_SITE', 'Reported phishing site', 'Other links on this site are on a phishing blocklist.');
  }

  if (signals.safeBrowsing) {
    add(85, 'critical', 'SAFE_BROWSING', 'Reported by Google Safe Browsing', 'Google lists this link as dangerous.');
  }

  const vt = signals.virusTotal;
  if (vt && vt.positives > 0) {
    add(vt.positives >= 3 ? 75 : 30, vt.positives >= 3 ? 'critical' : 'medium', 'VIRUSTOTAL',
      `VirusTotal: ${vt.positives} detections`, `${vt.positives} of ${vt.total} security vendors flagged this link.`);
  }

  if (u.username) {
    add(40, 'high', 'HIDDEN_HOST', 'Misleading address', `The real site is ${host}, not the name before the @ sign.`);
  }

  if (signals.popular) {
    // The site itself is trustworthy, but on shared hosts the page may not be
    if (signals.shared) {
      const brand = brandIn(pathAndQuery);
      if (brand && ACCOUNT_WORDS.test(pathAndQuery) && !site.label.includes(brand)) {
        add(50, 'high', 'BRAND_IN_PATH', `Uses the name "${brandName(brand)}"`, `Anyone can publish on ${host}. This page is not run by ${brandName(brand)}.`);
      }
      if (URL_SHORTENERS.has(host)) {
        add(10, 'low', 'URL_SHORTENER', 'Shortened link', 'The real destination is hidden until you open it.');
      }
    }
    return { score: Math.min(100, Math.round(score)), reasons };
  }

  const points = modelPoints(signals.mlScore);
  score += points;
  if (points >= 40) {
    reasons.push({
      code: 'ML_PHISH', label: 'Address resembles known phishing', severity: points >= 58 ? 'high' : 'medium',
      description: `The link model gives this address a ${Math.round(signals.mlScore * 100)}% phishing likelihood.`,
    });
  }

  if (site.isIp) {
    add(35, 'high', 'IP_HOST', 'Number instead of a name', 'Real companies use a domain name, not a raw IP address.');
  } else {
    const lookalike = lookalikeBrand(host);
    const brand = brandIn(host);
    // paypal.com.cy or google.github.io: the brand is the site's whole name, so it is probably theirs
    const ownName = brand !== null && site.label === brand;
    if (lookalike) {
      add(50, 'critical', 'LOOKALIKE', `Imitates "${brandName(lookalike)}"`, `The address is written to look like ${brandName(lookalike)}, but it is ${site.domain}.`);
    } else if (brand && !ownName) {
      const account = ACCOUNT_WORDS.test(host + pathAndQuery);
      if (account || !signals.hosted) {
        add(account ? 45 : 25, 'high', 'BRAND_ELSEWHERE', `Uses the name "${brandName(brand)}"`, `This site is ${site.domain}, which does not belong to ${brandName(brand)}.`);
      }
    }
    if (GOV_IN_NAME.test(host) && !/(^|\.)(gov|nic)(\.|$)/.test(site.suffix) && !/^(gov|nic)$/.test(site.label)) {
      add(45, 'critical', 'FAKE_GOV', 'Pretends to be a government site', `Real Indian government sites end in .gov.in or .nic.in. This one is ${site.domain}.`);
    }
    if (ownName && !signals.hosted) {
      add(15, 'medium', 'UNCONFIRMED_BRAND', `Unconfirmed "${brandName(brand)}" address`, `${site.domain} is not a well-known ${brandName(brand)} address.`);
    }
    if (SUSPICIOUS_TLD.test(host)) {
      add(10, 'low', 'SUSPICIOUS_TLD', 'Often abused domain ending', `.${host.split('.').pop()} addresses are cheap and often used for scams.`);
    }
    if (signals.hosted && ACCOUNT_WORDS.test(host)) {
      add(12, 'medium', 'FREE_HOSTING', 'Account page on free hosting', 'Anyone can open a site here under any name.');
    }
  }

  if (/\.apk$/i.test(u.pathname)) {
    add(40, 'high', 'PROGRAM_FILE', 'Downloads an Android app', 'Install apps only from the Play Store. Apps from links can read your SMS and OTPs.');
  } else if (PROGRAM_FILE.test(u.pathname)) {
    add(20, 'medium', 'PROGRAM_FILE', 'Downloads a program', 'Only run programs from sites you trust.');
  }
  if (u.protocol === 'http:') {
    add(3, 'low', 'NOT_HTTPS', 'Not encrypted', 'Anything you type on this page can be read by others.');
  }

  // The model cannot say what it saw, so reasons that can come first
  const order = { critical: 0, high: 1, medium: 2, low: 4 };
  const rank = (r: ThreatReason) => (r.code === 'ML_PHISH' ? 3 : order[r.severity]);
  reasons.sort((a, b) => rank(a) - rank(b));
  return { score: Math.min(100, Math.round(score)), reasons };
}

function decodeSafely(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
