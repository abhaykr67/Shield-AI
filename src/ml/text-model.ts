// text-model.ts — logistic regression over hashed words and word parts. Trained by scripts/train-text-model.ts.
// Knows English, Hindi and Hinglish scam wording best, and some other Indian languages in Latin letters.
import { hash32 } from '../shared/site';
import { predict, type LinearModel } from './linear-model';

export const TEXT_MODEL_SIZE = 1 << 17;

/** Links, numbers and handles become placeholders: the model should learn wording, not addresses. */
function words(text: string): string[] {
  return (
    text
      .toLowerCase()
      .replace(/\bhttps?:\/\/\S+|\bwww\.\S+/g, ' _link ')
      .replace(/\b[\w-]+\.apk\b/g, ' _apk ')
      .replace(/\S*@\S+/g, ' _handle ')
      .replace(/\b[\w-]+(?:\.[\w-]+)*\.(?:com|in|org|net|co|io|xyz|top|info|me|ly|invalid|example|online|site|shop)\b\S*/g, ' _link ')
      .replace(/(?:₹|\brs\.?|\binr)\s*[\dx][\d,.x]*/g, ' _money ')
      .replace(/\+?\d[\d\s-]{7,}\d/g, ' _phone ')
      .replace(/\d+/g, '0')
      .match(/_\w+|[\p{L}\p{M}]+|0|[!%]/gu) ?? []
  );
}

/** Positions of the features present in a text. */
export function textFeatures(text: string): number[] {
  const w = words(text).slice(0, 400);
  const f = new Set<string>();
  w.forEach((word, i) => {
    f.add('w' + word);
    f.add(`b${w[i - 1] ?? '^'} ${word}`);
    if (word[0] !== '_') for (let k = 0; k + 4 <= word.length + 2; k++) f.add('c' + `^${word}$`.slice(k, k + 4));
  });
  return [...f].map((s) => hash32(s) % TEXT_MODEL_SIZE);
}

/** P(scam), 0 to 1 */
export const predictText = (model: LinearModel, text: string): number => predict(model, textFeatures(text));
