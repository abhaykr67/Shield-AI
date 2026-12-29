// text-sentiment.ts — DistilBERT sentiment model, bundled in public/models/sentiment and run offline
import { env, pipeline } from '@xenova/transformers';
import { createQueue } from '../shared/serial';

const MODEL = 'sentiment';

const enqueue = createQueue();
let loading: Promise<any> | null = null;

function load(): Promise<any> {
  env.allowRemoteModels = false;
  env.useBrowserCache = false;
  env.localModelPath = chrome.runtime.getURL('models/');
  env.backends.onnx.wasm.wasmPaths = chrome.runtime.getURL('ort/');
  env.backends.onnx.wasm.numThreads = 1;
  return pipeline('sentiment-analysis', MODEL, { quantized: true });
}

/** True when the model is confident the text is negative. False if the model is unavailable. */
export async function isNegativeText(text: string): Promise<boolean> {
  try {
    loading ??= load();
    const classify = await loading;
    const [top] = await enqueue<any[]>(() => classify(text.slice(0, 512)));
    return top.label === 'NEGATIVE' && top.score > 0.8;
  } catch (e) {
    console.warn('[ShieldAI] Text model unavailable:', e);
    return false;
  }
}
