// link-marks.ts — outlines bad links and explains them on hover
import type { ExtensionSettings, LinkScanResult } from '../shared/types';
import { unwrap } from '../shared/unwrap';
import { levelFor, VERDICT } from '../shared/verdict';

const flagged = new WeakMap<Element, LinkScanResult>();

export function markLink(a: HTMLAnchorElement, result: LinkScanResult, settings: ExtensionSettings): void {
  if (result.threatScore < 40) return;
  flagged.set(a, result);
  if (settings.highlightSuspiciousLinks && settings.protectionMode !== 'passive') {
    a.style.outline = `2px solid ${result.threatScore >= 70 ? '#b3261e' : '#b86e00'}`;
  }
}

export function initLinkTooltips(): void {
  const tip = document.createElement('div');
  tip.id = 'shieldai-link-tip';
  tip.style.cssText =
    'position:fixed;z-index:2147483646;max-width:320px;padding:8px 10px;border-radius:8px;font:12px/1.4 system-ui,sans-serif;color:#e9f0ec;background:#18211d;border:1px solid #33413a;pointer-events:none;display:none;';

  document.addEventListener('mouseover', (e) => {
    const a = (e.target as Element | null)?.closest?.('a[href]');
    const result = a && flagged.get(a);
    if (!result) {
      tip.style.display = 'none';
      return;
    }
    const title = document.createElement('strong');
    title.textContent = `${VERDICT[levelFor(result.threatScore)]}: ${new URL(unwrap(result.url) ?? result.url).hostname}`;
    const lines = result.reasons.slice(0, 3).map((r) => {
      const line = document.createElement('div');
      line.textContent = `• ${r.label}`;
      return line;
    });
    tip.replaceChildren(title, ...lines);
    document.documentElement.appendChild(tip);
    tip.style.left = `${Math.max(0, Math.min(window.innerWidth - 330, e.clientX + 12))}px`;
    tip.style.top = `${Math.max(0, Math.min(window.innerHeight - 100, e.clientY + 12))}px`;
    tip.style.display = 'block';
  }, true);
}
