// email-merge.ts — combines text, sender and link results for one email
// Static imports only: Vite's dynamic-import helper needs a DOM, which service workers do not have.
import { checkSender } from '../analyzers/email-header';
import { combineEmailScores, linkEvidence } from '../analyzers/email-score';
import { levelOf } from '../analyzers/link-scanner';
import { analyzeText } from '../analyzers/text-threat-classifier';
import { siteOf } from '../shared/site';
import { scanUrl } from './scan-orchestrator';
import { siteInfo } from './site-lists';

export async function scanEmail(message: any): Promise<any> {
  const { from = '', subject = '', body = '', links = [] } = message;

  const textResult = analyzeText(`${subject}\n${body}`);
  const senderHost = from.match(/@([^\s>]+)/)?.[1] ?? '';
  const senderPopular = senderHost ? (await siteInfo(siteOf(senderHost).domain)).popular : false;
  const senderResult = checkSender(from, () => senderPopular);
  const linkResults = await Promise.all([...new Set<string>(links)].slice(0, 20).map((url) => scanUrl(url)));

  const worstLink = linkResults.sort((a, b) => linkEvidence(b) - linkEvidence(a))[0];
  const linkScore = worstLink ? linkEvidence(worstLink) : 0;
  const threatScore = combineEmailScores(textResult.overallScore, senderResult.score, linkScore);

  return {
    threatScore,
    threatLevel: levelOf(threatScore),
    textResult,
    senderResult,
    linkResults,
    reasons: [...senderResult.reasons, ...(worstLink && linkScore >= 40 ? worstLink.reasons : [])],
    tactics: textResult.tactics,
  };
}
