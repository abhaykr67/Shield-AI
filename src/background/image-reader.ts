// image-reader.ts — finds scam text and QR codes in images. Reading happens in offscreen.html,
// because service workers cannot run OCR and websites may forbid it on their own pages.
import { analyzeText } from '../analyzers/text-threat-classifier';
import { scanUrl } from './scan-orchestrator';

let opening: Promise<void> | null = null;

async function openReader(): Promise<void> {
  if (opening) return opening; // it exists already, but cannot answer until it has loaded
  const open = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT] });
  if (open.length > 0) return opening ?? undefined;
  opening ??= chrome.offscreen
    .createDocument({
      url: 'offscreen.html',
      reasons: [chrome.offscreen.Reason.WORKERS],
      justification: 'Reads text and QR codes in images on this device to detect scams',
    })
    .finally(() => (opening = null));
  await opening;
}

export async function scanImage(message: { src: string; ocr: boolean; qr: boolean }): Promise<{ score: number; label: string } | null> {
  if (!/^(https?:|data:image\/)/.test(message.src)) return null;
  await openReader();
  const found = await chrome.runtime.sendMessage({
    target: 'offscreen', src: message.src, ocr: message.ocr, qr: message.qr,
  });

  if (/^https?:\/\//i.test(found?.qr ?? '')) {
    const { threatScore } = await scanUrl(found.qr);
    if (threatScore >= 40) return { score: threatScore, label: 'QR code leads to a suspicious link' };
  }
  const { overallScore } = analyzeText(found?.text ?? '');
  return overallScore >= 40 ? { score: overallScore, label: 'Suspicious text in image' } : null;
}
