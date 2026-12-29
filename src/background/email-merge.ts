// email-merge.ts — combines text, sender and link results for one email or chat message
// Static imports only: Vite's dynamic-import helper needs a DOM, which service workers do not have.
import { checkSender } from '../analyzers/email-header';
import { combineEmailScores, linkEvidence } from '../analyzers/email-score';
import { levelOf } from '../analyzers/link-scanner';
import { adviceFor } from '../analyzers/tactics';
import { siteOf } from '../shared/site';
import type { EmailScanResult, ThreatReason } from '../shared/types';
import { scanUrl } from './scan-orchestrator';
import { siteInfo } from './site-lists';
import { scanText } from './text-scan';

const LINK_IN_TEXT = /\bhttps?:\/\/[^\s<>"')\]]+/gi;

export async function scanEmail(message: { from?: string; subject?: string; body?: string; links?: string[] }): Promise<EmailScanResult> {
  const { from = '', subject = '', body = '', links = [] } = message;

  const text = await scanText(subject ? `${subject}\n${body}` : body);
  const senderHost = from.match(/@([^\s>]+)/)?.[1] ?? '';
  const senderPopular = senderHost ? (await siteInfo(siteOf(senderHost).domain)).popular : false;
  const sender = checkSender(from, () => senderPopular);
  const urls = new Set([...links, ...(body.match(LINK_IN_TEXT) ?? [])]);
  const linkResults = await Promise.all([...urls].slice(0, 20).map((url) => scanUrl(url)));

  const worst = [...linkResults].sort((a, b) => linkEvidence(b) - linkEvidence(a))[0];
  const linkScore = worst ? linkEvidence(worst) : 0;
  const threatScore = combineEmailScores(text.overallScore, sender.score, linkScore);

  const order = { critical: 0, high: 1, medium: 2, low: 4 };
  const rank = (r: ThreatReason) => (r.code === 'ML_PHISH' ? 3 : order[r.severity]);
  const reasons = [
    ...sender.reasons,
    ...(worst && linkScore >= 40 ? worst.reasons.map((r) => ({ ...r, quote: shorten(worst.url) })) : []),
    ...text.reasons,
  ].sort((a, b) => rank(a) - rank(b));

  return { threatScore, threatLevel: levelOf(threatScore), reasons, advice: adviceFor(threatScore, reasons, 'message'), tactics: text.tactics, linkResults };
}

const shorten = (url: string) => (url.length > 60 ? `${url.slice(0, 57)}...` : url);
