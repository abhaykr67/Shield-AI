// content-script.ts — injected into every page
import { adviceFor } from '../analyzers/tactics';
import { whenAgreed } from '../shared/consent';
import { getSettings } from '../shared/storage';
import type { LinkScanResult } from '../shared/types';
import { initClipboardMonitor } from './clipboard-monitor';
import { scanImages } from './image-scanner';
import { initLinkTooltips, markLink } from './link-marks';
import { injectPageBadge } from './page-badge';
import { mailSite, startMailScanner } from './mail-scanner';
import { createNote } from './note';
import { initPasswordManagerGuard } from './password-manager-guard';
import { startWhatsAppScanner } from './whatsapp-scanner';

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
  const settings = await getSettings();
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
      markLink(a as HTMLAnchorElement, result, settings);
    } catch { /* skip */ }
  }
  chrome.runtime.sendMessage({ type: 'LINK_STATS_UPDATE', stats: { ...linkStatsCache } }).catch(() => {});
}

async function init() {
  // Guard: skip extension pages
  if (window.location.protocol === 'chrome-extension:' || window.location.protocol === 'chrome:') return;

  await whenAgreed();
  const settings = await getSettings();

  if (settings.enableClipboardMonitor) initClipboardMonitor();
  if (settings.enablePasswordGuard) initPasswordManagerGuard();
  if (settings.showLinkTooltips) initLinkTooltips();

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
  if (pageResult?.threatScore >= 40 && settings.protectionMode !== 'passive') showWarningBanner(pageResult);

  injectPageBadge(typeof pageResult?.threatScore === 'number' ? pageResult : null);

  // Scan all links automatically on load
  window.addEventListener('load', () => {
    setTimeout(() => scanAllLinksAndUpdate(), 2000);
  });
  // Also run immediately for already-loaded pages
  if (document.readyState === 'complete') {
    setTimeout(() => scanAllLinksAndUpdate(), 2000);
  }

  const mail = mailSite(settings);
  if (mail) startMailScanner(mail, settings);
  if (window.location.hostname === 'web.whatsapp.com') {
    if (settings.scanWhatsApp) startWhatsAppScanner(settings);
    return; // the scanner above checks the images in messages; the rest are profile pictures
  }

  void scanImages(document, settings);
}

function showWarningBanner(result: LinkScanResult) {
  if (document.getElementById('shieldai-banner')) return;
  document.body.append(createNote({
    id: 'shieldai-banner', score: result.threatScore, what: 'page', reasons: result.reasons, folded: true, closable: true,
    advice: adviceFor(result.threatScore, result.reasons),
    position: 'top:16px;left:50%;transform:translateX(-50%);width:min(560px,calc(100vw - 32px));',
  }));
}

init().catch(console.error);
