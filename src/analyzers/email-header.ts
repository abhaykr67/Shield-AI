// email-header.ts — checks who an email claims to be from
import type { ThreatReason } from '../shared/types';
import { siteOf } from '../shared/site';
import { brandIn, brandName, lookalikeBrand, toLatin } from './brands';

export interface SenderCheck {
  score: number;
  reasons: ThreatReason[];
}

const FREE_MAIL = /^(gmail|googlemail|yahoo|outlook|hotmail|live|aol|icloud|proton|protonmail|yandex|mail|gmx|rediffmail)\./;
const OFFICIAL_ROLE = /\b(support|security|billing|service|help\s*desk|customer care|bank|admin\w*|account|kyc)\b/i;

/** `from` is "Display Name <user@domain>" or just an address; `isPopular` says whether a domain is well known. */
export function checkSender(from: string, isPopular: (domain: string) => boolean): SenderCheck {
  const address = (from.match(/<([^>]+)>/)?.[1] ?? from).trim().toLowerCase();
  const name = toLatin(from.replace(/<[^>]*>/, '').replace(/["']/g, '').trim());
  const host = address.split('@')[1] ?? '';
  const reasons: ThreatReason[] = [];
  if (!host) return { score: 0, reasons };

  const site = siteOf(host);
  const popular = isPopular(site.domain);
  let score = 0;
  const add = (points: number, code: string, label: string, description: string) => {
    score += points;
    reasons.push({ code, label, severity: 'high', description });
  };

  const lookalike = popular ? null : lookalikeBrand(host);
  const brand = name.includes('@') ? null : brandIn(name);
  const brandOwnsHost = brand !== null && (site.label.includes(brand) || (popular && !FREE_MAIL.test(site.domain)));
  if (lookalike) {
    add(50, 'SENDER_LOOKALIKE', `Sender imitates "${brandName(lookalike)}"`, `The address ends in ${site.domain}, which only looks like ${brandName(lookalike)}.`);
  } else if (brand && !brandOwnsHost) {
    add(45, 'SENDER_BRAND', `Sender is not "${brandName(brand)}"`, `It says "${name}", but was sent from ${site.domain}.`);
  } else if (FREE_MAIL.test(site.domain) && OFFICIAL_ROLE.test(name)) {
    add(20, 'SENDER_FREE_MAIL', 'Official name, free mail address', `"${name}" writes from a personal ${site.domain} address.`);
  }
  return { score, reasons };
}
