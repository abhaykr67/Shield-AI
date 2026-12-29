// verdict.ts — the words and colours for a score, the same everywhere
export type Level = 'safe' | 'caution' | 'danger';

export const levelFor = (score: number): Level => (score >= 70 ? 'danger' : score >= 40 ? 'caution' : 'safe');
// "Safe" would promise too much: we only know that we found nothing
export const VERDICT: Record<Level, string> = { safe: 'No warning signs', caution: 'Be careful', danger: 'Dangerous' };
