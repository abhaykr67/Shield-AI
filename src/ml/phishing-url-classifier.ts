// phishing-url-classifier.ts — loads the bundled URL model
import { predictUrl, type UrlModel } from './url-model';

let model: Promise<UrlModel> | null = null;

async function load(): Promise<UrlModel> {
  const res = await fetch(chrome.runtime.getURL('models/url-model.json'));
  const { bias, scale, weights } = await res.json();
  return { bias, scale, weights: Int8Array.from(atob(weights), (c) => c.charCodeAt(0)) };
}

/** P(phishing) from 0 to 1. Returns 0 if the model is unavailable. */
export async function classifyUrl(url: string): Promise<number> {
  try {
    model ??= load();
    return predictUrl(await model, url);
  } catch (e) {
    console.warn('[ShieldAI] URL model unavailable:', e);
    return 0;
  }
}
