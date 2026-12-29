// email-merge.ts — combines text + header + link scan results for emails
// Static imports only: Vite's dynamic-import helper needs a DOM, which service workers do not have.
import { analyzeText } from '../analyzers/text-threat-classifier';
import { analyzeHeaders } from '../analyzers/email-header';
import { scanUrl } from './scan-orchestrator';

export async function scanEmail(message: any): Promise<any> {
  const { from = '', subject = '', body = '', headers = {}, links = [] } = message;

  const headerResult = analyzeHeaders(headers, from);
  const [textResult, ...linkResults] = await Promise.all([
    analyzeText(`${subject}\n${body}`),
    ...links.slice(0, 20).map((url: string) => scanUrl(url)),
  ]);

  const maxLinkScore = linkResults.reduce((max: number, r: any) => Math.max(max, r?.threatScore || 0), 0);
  const overallScore = Math.max(textResult.overallScore, headerResult.riskScore, maxLinkScore);

  return {
    threatScore: overallScore,
    threatLevel: overallScore >= 70 ? 'dangerous' : overallScore >= 40 ? 'suspicious' : 'safe',
    textResult,
    headerResult,
    linkResults,
    tactics: textResult.tactics,
  };
}
