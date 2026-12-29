// content-script.ts — injected into every page
import { initClipboardMonitor } from './clipboard-monitor';
import { GmailScanner } from './gmail-scanner';
import { initPasswordManagerGuard } from './password-manager-guard';

const linkStatsCache = { total: 0, suspicious: 0, danger: 0 };

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'GET_LINK_STATS') {
    sendResponse(linkStatsCache);
    return true;
  }
  if (message.type === 'SCAN_NOW') {
    scanAllLinksAndUpdate();
    sendResponse({ ok: true });
    return true;
  }
});

async function scanAllLinksAndUpdate() {
  const anchors = Array.from(document.querySelectorAll('a[href]')).slice(0, 100);
  linkStatsCache.total = anchors.length;
  linkStatsCache.suspicious = 0;
  linkStatsCache.danger = 0;
  for (const a of anchors) {
    const href = (a as HTMLAnchorElement).href;
    if (!href || !href.startsWith('http')) continue;
    try {
      const result = await chrome.runtime.sendMessage({ type: 'SCAN_URL', url: href });
      if (result?.threatScore >= 70) linkStatsCache.danger++;
      else if (result?.threatScore >= 40) linkStatsCache.suspicious++;
      applyLinkStyle(a as HTMLAnchorElement, result);
    } catch { /* skip */ }
  }
  chrome.runtime.sendMessage({ type: 'LINK_STATS_UPDATE', stats: { ...linkStatsCache } }).catch(() => {});
}

async function init() {
  // Guard: skip extension pages
  if (window.location.protocol === 'chrome-extension:' || window.location.protocol === 'chrome:') return;

  const settings = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }).catch(() => null);

  if (settings?.enableClipboardMonitor !== false) initClipboardMonitor();
  if (settings?.enablePasswordGuard !== false) initPasswordManagerGuard();

  // Scan current page URL
  const pageResult = await chrome.runtime.sendMessage({ type: 'SCAN_URL', url: window.location.href }).catch(() => null);
  if (pageResult?.threatScore >= 70) {
    // Aggressive mode swaps the page for the warning page
    const check = await chrome.runtime
      .sendMessage({ type: 'INTERSTITIAL_CHECK', url: window.location.href })
      .catch(() => null);
    if (check?.warningUrl) {
      window.location.replace(check.warningUrl);
      return;
    }
  }
  if (pageResult?.threatScore >= 40) showWarningBanner(pageResult);

  const { injectPageBadge } = await import('./page-badge');
  injectPageBadge(pageResult?.threatScore ?? 0);

  // Scan all links automatically on load
  window.addEventListener('load', () => {
    setTimeout(() => scanAllLinksAndUpdate(), 2000);
  });
  // Also run immediately for already-loaded pages
  if (document.readyState === 'complete') {
    setTimeout(() => scanAllLinksAndUpdate(), 2000);
  }

  // Gmail-specific
  if (window.location.hostname === 'mail.google.com' && settings?.scanGmail !== false) {
    
    new GmailScanner().start();
  }

  // QR scan (async, non-blocking)
  if (settings?.enableQRScanning !== false) {
    import('../analyzers/qr-code-scanner').then(m => m.scanPageForQRCodes()).catch(() => {});
  }

  // OCR scan (async, non-blocking)
  if (settings?.enableOCRScanning !== false) {
    import('../analyzers/ocr-scanner').then(m => m.scanAllImagesOnPage()).catch(() => {});
  }
}

function applyLinkStyle(a: HTMLAnchorElement, result: any) {
  const color = result.threatScore >= 70 ? '#ef4444' : result.threatScore >= 40 ? '#f59e0b' : null;
  if (!color) return;
  a.style.outline = `2px solid ${color}`;
  a.title = `ShieldAI: ${result.threatScore}/100 — ${(result.reasons || []).map((r: any) => r.label).join(', ')}`;
}

// Page and link data goes in as text, never as HTML: it is attacker-controlled.
function showWarningBanner(result: any) {
  if (document.getElementById('shieldai-banner')) return;
  const color = result.threatScore >= 70 ? '#ef4444' : '#f59e0b';
  const div = document.createElement('div');
  div.id = 'shieldai-banner';
  div.style.cssText = `position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#1e293b;border-bottom:2px solid ${color};color:#f1f5f9;padding:10px 16px;font-family:monospace;font-size:12px;display:flex;justify-content:space-between;align-items:center;`;

  const strong = document.createElement('strong');
  strong.style.color = color;
  strong.textContent = `Threat detected (${result.threatScore}/100)`;
  const text = document.createElement('span');
  const reasons = (result.reasons || []).slice(0, 2).map((r: any) => r.label).join(', ');
  text.append('🛡️ ShieldAI: ', strong, reasons ? ` — ${reasons}` : '');

  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '✕';
  close.style.cssText = 'background:none;border:none;color:#94a3b8;cursor:pointer;font-size:16px;';
  close.addEventListener('click', () => div.remove());

  div.append(text, close);
  document.body.prepend(div);
}

init().catch(console.error);
