// text-threat-classifier.ts — explained result for a message or for text found in an image
import type { ThreatReason } from '../shared/types';
import { adviceFor, explainTactics } from './tactics';
import { scoreText } from './text-rules';

export interface TextAnalysis {
  overallScore: number;
  tactics: string[];
  reasons: ThreatReason[];
  advice: string | null;
}

/** `modelScore` is P(scam) from the text model, or 0 without it. */
export function analyzeText(text: unknown, modelScore = 0): TextAnalysis {
  const { score, quotes } = scoreText(typeof text === 'string' ? text.slice(0, 20_000) : '', modelScore);
  const reasons = explainTactics(quotes);
  if (modelScore >= 0.87 && score >= 40) {
    reasons.push({
      code: 'TEXT_MODEL', label: 'Worded like known scams', severity: 'medium',
      description: 'The wording is close to scam messages that people have reported.',
    });
  }
  return { overallScore: score, tactics: [...quotes.keys()], reasons, advice: adviceFor(score, reasons, 'message') };
}
