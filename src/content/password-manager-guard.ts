// password-manager-guard.ts — warns when the user is about to type a password on a dangerous page
import type { LinkScanResult } from '../shared/types';
import { createNote } from './note';

function warn(result: LinkScanResult): void {
  if (document.getElementById('shieldai-pw-guard')) return;
  const note = createNote({
    id: 'shieldai-pw-guard', score: result.threatScore, reasons: result.reasons.slice(0, 2),
    what: `page. Do not type your password on ${window.location.hostname}.`,
    actions: [
      { label: 'Go back', main: true, run: () => window.history.back() },
      { label: 'I know the risk', run: () => note.remove() },
    ],
    position: 'top:16px;left:50%;transform:translateX(-50%);width:min(460px,calc(100vw - 32px));',
  });
  document.getElementById('shieldai-banner')?.remove(); // says the same thing
  document.body.append(note);
}

function attachGuard(input: HTMLInputElement): void {
  if (input.dataset.shieldaiGuarded === '1') return;
  input.dataset.shieldaiGuarded = '1';
  input.addEventListener(
    'focus',
    () => {
      chrome.runtime
        .sendMessage({ type: 'SCAN_URL', url: window.location.href })
        .then((r: LinkScanResult) => {
          if (r?.threatScore >= 70) warn(r);
        })
        .catch(() => {});
    },
    { passive: true, once: true },
  );
}

export function initPasswordManagerGuard(): void {
  const attachAll = () => document.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach(attachGuard);
  attachAll();
  new MutationObserver(attachAll).observe(document.documentElement, { childList: true, subtree: true });
}
