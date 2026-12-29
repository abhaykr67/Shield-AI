// whatsapp-scanner.ts — checks received messages in WhatsApp Web. Everything is checked on this device.
import type { EmailScanResult, ExtensionSettings } from '../shared/types';
import { scanImages } from './image-scanner';
import { markLink } from './link-marks';
import { createNote } from './note';

const NOTE = 'shieldai-chat-note';
// WhatsApp removes and rebuilds messages while scrolling, so results are kept by text
const results = new Map<string, Promise<EmailScanResult | null>>();

/** Received messages that are on the page. Sent ones are the user's own. */
function received(): HTMLElement[] {
  const byClass = [...document.querySelectorAll<HTMLElement>('.message-in')];
  if (byClass.length) return byClass;
  // Fallback for when WhatsApp renames its classes: ids start with "false_" for received messages
  return [...document.querySelectorAll<HTMLElement>('[data-id^="false_"]')];
}

function textOf(message: HTMLElement): string {
  const text = message.querySelector<HTMLElement>('[data-pre-plain-text]')?.innerText ?? '';
  // Files have no message text, only a name: "e-challan.apk"
  const names = [...message.querySelectorAll<HTMLElement>('[title]')].map((e) => e.title).filter((t) => /\.\w{2,4}\b/.test(t));
  const all = text || names.length ? [text, ...names].join('\n') : message.innerText;
  return all.trim().slice(0, 5000);
}

/** "[10:42 am, 29/12/2026] +91 98765 43210: " means that the sender is not a saved contact. */
function unknownNumber(message: HTMLElement): boolean {
  const info = message.querySelector('[data-pre-plain-text]')?.getAttribute('data-pre-plain-text') ?? '';
  return /\]\s*\+[\d\s()-]{8,}:/.test(info);
}

function scan(text: string, links: string[]): Promise<EmailScanResult | null> {
  const key = `${text}\n${links.join('\n')}`;
  let result = results.get(key);
  if (!result) {
    result = chrome.runtime.sendMessage({ type: 'SCAN_EMAIL', body: text, links }).catch(() => null);
    if (results.size > 2000) results.clear();
    results.set(key, result!);
  }
  return result!;
}

async function check(message: HTMLElement, settings: ExtensionSettings): Promise<void> {
  void scanImages(message, settings);
  const anchors = [...message.querySelectorAll<HTMLAnchorElement>('a[href]')].filter((a) => /^https?:/.test(a.href));
  const text = textOf(message);
  if (text.length < 8 && !anchors.length) return;

  const result = await scan(text, anchors.map((a) => a.href));
  if (!result || !(result.threatScore >= 40) || !message.isConnected || message.querySelector(`.${NOTE}`)) return;
  for (const a of anchors) {
    const r = result.linkResults.find((l) => l.url === a.href);
    if (r) markLink(a, r, settings);
  }
  const note = createNote({
    className: NOTE, score: result.threatScore, what: 'message', advice: result.advice,
    reasons: [
      ...result.reasons.slice(0, 3),
      ...(unknownNumber(message)
        ? [{ code: 'UNKNOWN_NUMBER', label: 'Sender is not in your contacts', severity: 'low' as const, description: 'Be extra careful with requests from new numbers.' }]
        : []),
    ],
  });
  note.style.maxWidth = '460px';
  message.append(note);
}

export function startWhatsAppScanner(settings: ExtensionSettings): void {
  const seen = new WeakMap<HTMLElement, string>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    timer = undefined;
    for (const message of received()) {
      const text = textOf(message);
      if (seen.get(message) === text) continue; // edited messages and reused elements are checked again
      message.querySelector(`.${NOTE}`)?.remove();
      seen.set(message, textOf(message));
      void check(message, settings);
    }
  };
  // Wait for a pause: a chat opens with many changes at once
  new MutationObserver(() => (timer ??= setTimeout(run, 400))).observe(document.body, { childList: true, subtree: true });
  run();
}
