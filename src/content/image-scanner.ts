// image-scanner.ts — picks the images worth reading and marks the bad ones
import type { ExtensionSettings } from '../shared/types';
import { createNote } from './note';

const MAX_IMAGES = 12;
const MAX_OCR = 6; // reading text takes about a second per image
const seen = new Set<string>();

/** Resolves when the image has loaded, failed, or taken too long. */
function settled(img: HTMLImageElement): Promise<unknown> {
  if (img.complete) return Promise.resolve();
  return new Promise((resolve) => {
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
    setTimeout(resolve, 10_000);
  });
}

export async function scanImages(root: ParentNode, settings: ExtensionSettings): Promise<void> {
  if (!settings.enableOCRScanning && !settings.enableQRScanning) return;
  const all = [...root.querySelectorAll('img')];
  await Promise.all(all.map(settled)); // the size is unknown until an image has loaded
  const images = all.filter((img) => {
    const src = img.currentSrc || img.src;
    if (img.naturalWidth < 80 || img.naturalHeight < 40 || seen.has(src)) return false;
    seen.add(src);
    return true;
  });

  let ocrLeft = MAX_OCR;
  for (const img of images.slice(0, MAX_IMAGES)) {
    const ocr = settings.enableOCRScanning && img.naturalWidth >= 200 && ocrLeft-- > 0;
    const result = await chrome.runtime
      .sendMessage({ type: 'SCAN_IMAGE', src: img.currentSrc || img.src, ocr, qr: settings.enableQRScanning })
      .catch(() => null);
    if (!result?.score || !img.parentElement) continue;
    img.after(createNote({
      className: 'shieldai-image-badge', score: result.score, what: `image. ${result.label}.`, reasons: result.reasons, folded: true,
    }));
  }
}
