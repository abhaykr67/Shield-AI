export interface ExtensionSettings {
  /** passive: badge only; standard: warnings; aggressive: also block dangerous pages */
  protectionMode: 'passive' | 'standard' | 'aggressive';
  enableMLScanning: boolean;
  highlightSuspiciousLinks: boolean;
  showLinkTooltips: boolean;
  scanGmail: boolean;
  scanOutlook: boolean;
  scanWhatsApp: boolean;
  enableQRScanning: boolean;
  enableOCRScanning: boolean;
  enableClipboardMonitor: boolean;
  enablePasswordGuard: boolean;
  /** Turns off every online lookup below */
  privacyMode: boolean;
  expandShortLinks: boolean;
  enableVirusTotal: boolean;
  virusTotalApiKey: string;
  enableGoogleSafeBrowsing: boolean;
  safeBrowsingApiKey: string;
  /** Sites the user trusts; never flagged */
  allowlistDomains: string[];
}

export type ThreatLevel = 'safe' | 'suspicious' | 'dangerous';

export interface ThreatReason {
  code: string;
  label: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  /** The words or link that gave it away */
  quote?: string;
}

export interface LinkScanResult {
  url: string;
  threatScore: number;
  threatLevel: ThreatLevel;
  reasons: ThreatReason[];
  mlScore: number;
}

export interface EmailScanResult {
  threatScore: number;
  threatLevel: ThreatLevel;
  reasons: ThreatReason[];
  /** What to do next; null when nothing is wrong */
  advice: string | null;
  tactics: string[];
  linkResults: LinkScanResult[];
}

export interface ThreatLogEntry {
  id: number;
  timestamp: string;
  url?: string;
  threatScore: number;
  threatLevel: ThreatLevel;
  categories: string[];
}
