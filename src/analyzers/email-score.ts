// email-score.ts — one score for a whole email. Evidence of different kinds adds up.
import type { ThreatReason } from '../shared/types';

// These only say that a link looks odd. Newsletter tracking links often do.
const WEAK = new Set(['ML_PHISH', 'SUSPICIOUS_TLD', 'NOT_HTTPS', 'URL_SHORTENER', 'FREE_HOSTING']);
const WEAK_LINK_LIMIT = 30;

/** What a link contributes to an email's score: odd looks alone are never enough to flag the email. */
export function linkEvidence(link: { threatScore: number; reasons: ThreatReason[] }): number {
  const strong = link.reasons.some((r) => !WEAK.has(r.code));
  return strong ? link.threatScore : Math.min(link.threatScore, WEAK_LINK_LIMIT);
}

export function combineEmailScores(text: number, sender: number, links: number): number {
  const [a, b, c] = [text, sender, links].sort((x, y) => y - x) as [number, number, number];
  // Small signals (below 15) are common in normal mail and are not added
  return Math.min(100, Math.round(a + (b >= 15 ? b * 0.6 : 0) + (c >= 15 ? c * 0.3 : 0)));
}
