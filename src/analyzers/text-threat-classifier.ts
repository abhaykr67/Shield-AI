// text-threat-classifier.ts — result for a message or for text found in an image
import { brandIn } from './brands';
import { scoreText } from './text-rules';

export interface TextAnalysis {
  overallScore: number;
  tactics: string[];
  urgencyLevel: number;
  impersonatedEntities: string[];
  credentialRequest: boolean;
}

export function analyzeText(text: unknown): TextAnalysis {
  const { score, tactics } = typeof text === 'string' ? scoreText(text.slice(0, 20_000)) : { score: 0, tactics: [] };
  const brand = score > 0 ? brandIn(text as string) : null;
  return {
    overallScore: score,
    tactics,
    urgencyLevel: tactics.includes('urgency-pressure') ? Math.max(3, Math.round(score / 10)) : 0,
    impersonatedEntities: brand ? [brand] : [],
    credentialRequest: tactics.includes('credential-request'),
  };
}
