import type { ExtensionSettings } from './types';

export const DEFAULT_SETTINGS: ExtensionSettings = {
  protectionMode: 'standard',
  enableMLScanning: true,
  highlightSuspiciousLinks: true,
  showLinkTooltips: true,
  scanGmail: true,
  scanOutlook: true,
  scanWhatsApp: true,
  enableQRScanning: true,
  enableOCRScanning: true,
  enableClipboardMonitor: true,
  enablePasswordGuard: true,
  privacyMode: false,
  expandShortLinks: false,
  enableVirusTotal: false,
  virusTotalApiKey: '',
  enableGoogleSafeBrowsing: false,
  safeBrowsingApiKey: '',
  allowlistDomains: [],
};

export const URL_SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 'goo.gl', 't.co', 'ow.ly', 'buff.ly', 'rebrand.ly', 'short.link', 'cutt.ly', 'is.gd',
  'tiny.cc', 'adf.ly', 'bc.co', 'rb.gy', 't.ly', 'shorturl.at', 'did.li', 'qrco.de',
]);
