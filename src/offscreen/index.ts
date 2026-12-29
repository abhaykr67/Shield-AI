// offscreen/index.ts — hidden page that reads text (OCR) and QR codes from images, fully offline
import jsQR from 'jsqr';
import { createWorker, type Worker } from 'tesseract.js';

const MAX_BYTES = 8_000_000;
const MAX_SIDE = 1600;
const IDLE_MS = 60_000;

let worker: Promise<Worker> | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;
let busy = 0;

const ocr = (path: string) => chrome.runtime.getURL(`ocr/${path}`);

function getWorker(): Promise<Worker> {
  worker ??= createWorker('eng', 1, {
    workerPath: ocr('worker.min.js'),
    corePath: ocr('tesseract-core-simd-lstm.wasm.js'),
    langPath: ocr(''),
    workerBlobURL: false,
    cacheMethod: 'none',
  });
  worker.catch(() => (worker = null)); // try again with the next image
  return worker;
}

async function loadImage(src: string): Promise<OffscreenCanvas | null> {
  const res = await fetch(src, { credentials: 'omit', cache: 'force-cache', signal: AbortSignal.timeout(10_000) });
  const blob = await res.blob();
  if (!res.ok || blob.size > MAX_BYTES || !blob.type.startsWith('image/')) return null;
  const image = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = new OffscreenCanvas(Math.round(image.width * scale), Math.round(image.height * scale));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; // transparent images are read as black otherwise
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

async function read(message: { src: string; ocr: boolean; qr: boolean }): Promise<{ text: string; qr: string }> {
  const canvas = await loadImage(message.src);
  if (!canvas) return { text: '', qr: '' };
  const { width, height } = canvas;
  if (message.qr) {
    const pixels = canvas.getContext('2d')!.getImageData(0, 0, width, height);
    const code = jsQR(pixels.data, width, height);
    if (code?.data) return { text: '', qr: code.data };
  }
  if (!message.ocr) return { text: '', qr: '' };
  const { data } = await (await getWorker()).recognize(await canvas.convertToBlob());
  return { text: data.text, qr: '' };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.target !== 'offscreen' || sender.tab) return;
  clearTimeout(idle);
  busy++;
  read(message)
    .catch((e) => {
      console.warn('[ShieldAI] Could not read image', e);
      return { text: '', qr: '' };
    })
    .then(sendResponse)
    .finally(() => {
      // Frees about 100 MB of memory when no images are being read
      if (--busy === 0) idle = setTimeout(() => window.close(), IDLE_MS);
    });
  return true;
});
