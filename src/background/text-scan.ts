// text-scan.ts — message scoring with the text model
import { plain, SHORT_MESSAGE } from '../analyzers/text-rules';
import { analyzeText, type TextAnalysis } from '../analyzers/text-threat-classifier';
import { classifyText } from '../ml/load-model';
import { getSettings } from '../shared/storage';

export async function scanText(text: unknown): Promise<TextAnalysis> {
  if (typeof text !== 'string') return analyzeText('');
  const words = plain(text);
  // The model learned from SMS and chat messages, so it says little about long emails
  const useModel = words.length <= SHORT_MESSAGE && (await getSettings()).enableMLScanning;
  return analyzeText(text, useModel ? await classifyText(words) : 0);
}
