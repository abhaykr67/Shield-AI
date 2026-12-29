// phishing-url-classifier.ts
// Model: pirocheto/phishing-url-detection
// Input:  string[n] named "inputs" — the raw URLs
// Output: float32[n,2] named "probabilities" — index 1 = P(phishing)
import * as ort from 'onnxruntime-web';
import { createQueue } from '../shared/serial';

// The runtime rejects overlapping predictions ("Session already started")
const enqueue = createQueue();
let loading: Promise<ort.InferenceSession> | null = null;

function load(): Promise<ort.InferenceSession> {
  return ort.InferenceSession.create(chrome.runtime.getURL('models/phishing-url-model.onnx'), {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  });
}

/** P(phishing) from 0 to 1. Returns 0 if the model is unavailable. */
export async function classifyUrl(url: string): Promise<number> {
  try {
    loading ??= load();
    const session = await loading;
    const { probabilities } = await enqueue(() =>
      session.run({ inputs: new ort.Tensor('string', [url], [1]) }),
    );
    return Number(probabilities!.data[1]);
  } catch (e) {
    console.warn('[ShieldAI] URL model unavailable:', e);
    return 0;
  }
}
