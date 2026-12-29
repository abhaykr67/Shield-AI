// clipboard-monitor.ts — checks a link when the user pastes it
import { adviceFor } from '../analyzers/tactics';
import type { LinkScanResult } from '../shared/types';
import { createNote } from './note';

function warn(url: string, result: LinkScanResult): void {
  document.getElementById('shieldai-paste-toast')?.remove();
  const toast = createNote({
    id: 'shieldai-paste-toast', score: result.threatScore, reasons: result.reasons.slice(0, 2), closable: true,
    what: `link pasted: ${url.length > 60 ? `${url.slice(0, 60)}…` : url}`, advice: adviceFor(result.threatScore, result.reasons),
    position: 'right:20px;bottom:20px;width:min(360px,calc(100vw - 40px));',
  });
  document.body.append(toast);
  setTimeout(() => toast.remove(), 12_000);
}

export function initClipboardMonitor(): void {
  document.addEventListener(
    'paste',
    (e) => {
      const text = e.clipboardData?.getData('text')?.trim() ?? '';
      if (!/^https?:\/\//i.test(text)) return;
      chrome.runtime
        .sendMessage({ type: 'SCAN_URL', url: text })
        .then((r: LinkScanResult) => {
          if (r?.threatScore >= 40) warn(text, r);
        })
        .catch(() => {});
    },
    true,
  );
}
