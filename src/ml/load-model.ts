// load-model.ts — loads the bundled models and scores with them. A missing model scores 0.
import type { LinearModel } from './linear-model';
import { predictText } from './text-model';
import { predictUrl } from './url-model';

const loaded = new Map<string, Promise<LinearModel>>();

function load(file: string): Promise<LinearModel> {
  let model = loaded.get(file);
  if (!model) {
    model = (async () => {
      const { bias, scale, weights } = await (await fetch(chrome.runtime.getURL(`models/${file}`))).json();
      return { bias, scale, weights: Int8Array.from(atob(weights), (c) => c.charCodeAt(0)) };
    })();
    loaded.set(file, model);
    model.catch(() => loaded.delete(file));
  }
  return model;
}

async function score(file: string, predict: (model: LinearModel, input: string) => number, input: string): Promise<number> {
  try {
    return predict(await load(file), input);
  } catch (e) {
    console.warn('[ShieldAI] Model unavailable:', file, e);
    return 0;
  }
}

/** P(phishing) from 0 to 1 */
export const classifyUrl = (url: string) => score('url-model.json', predictUrl, url);
/** P(scam) from 0 to 1 */
export const classifyText = (text: string) => score('text-model.json', predictText, text);
