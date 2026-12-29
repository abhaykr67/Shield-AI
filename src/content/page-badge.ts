// page-badge.ts — the small shield in the corner. Clicking it explains the score of this page.
import { adviceFor } from '../analyzers/tactics';
import type { LinkScanResult } from '../shared/types';
import { levelFor, VERDICT } from '../shared/verdict';
import { createNote, shadowHost, shield } from './note';

const CSS = `
:host { all: initial; }
button {
  display: grid; place-items: center; width: 34px; height: 34px; padding: 0; border-radius: 50%; cursor: pointer;
  background: #fff; border: 1px solid #cfd8d3; box-shadow: 0 2px 8px rgba(10, 25, 18, .2); opacity: 1; transition: opacity .3s;
}
button.quiet { opacity: .45; }
button:hover, button:focus-visible { opacity: 1; }
button:focus-visible { outline: 2px solid #0b5d45; outline-offset: 2px; }
svg { width: 20px; height: 20px; }
.safe svg { fill: #1b7f4b; } .caution svg { fill: #b86e00; } .danger svg { fill: #b3261e; }
`;

export function injectPageBadge(result: LinkScanResult | null): void {
  document.getElementById('shieldai-badge')?.remove();
  const score = result?.threatScore ?? null;
  const level = levelFor(score ?? 0);
  const { host, root } = shadowHost(CSS, 'position:fixed;bottom:16px;left:16px;z-index:2147483647;');
  host.id = 'shieldai-badge';

  const button = document.createElement('button');
  button.className = level;
  button.title = `ShieldAI: ${score === null ? 'Not checked' : VERDICT[level]}`;
  button.setAttribute('aria-label', button.title);
  button.append(shield());
  button.addEventListener('click', () => {
    const open = document.getElementById('shieldai-page-note');
    if (open) return open.remove();
    const reasons = result?.reasons ?? [];
    document.body.append(createNote({
      id: 'shieldai-page-note', score, reasons, closable: true, advice: adviceFor(score ?? 0, reasons),
      what: level === 'safe' ? 'on this page address. Still check who runs the site before you pay or log in.' : 'page',
      position: 'left:16px;bottom:58px;width:min(360px,calc(100vw - 32px));',
    }));
  });
  root.append(button);
  document.body.append(host);
  if (level === 'safe') setTimeout(() => button.classList.add('quiet'), 4000);
}
