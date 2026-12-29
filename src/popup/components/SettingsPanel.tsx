import { useEffect, useState, type ReactNode } from 'react';
import { cleanDomain } from '../../shared/trusted';
import type { ExtensionSettings } from '../../shared/types';

type Toggle = { [K in keyof ExtensionSettings]: ExtensionSettings[K] extends boolean ? K : never }[keyof ExtensionSettings];

const MODES = {
  passive: 'Passive: score badge only',
  standard: 'Standard: warn on pages and links',
  aggressive: 'Aggressive: also block dangerous pages',
} as const;

const DETECTION: Array<[Toggle, string]> = [
  ['enableMLScanning', 'Link model (runs on this device)'],
  ['highlightSuspiciousLinks', 'Outline suspicious links'],
  ['showLinkTooltips', 'Explain suspicious links on hover'],
  ['scanGmail', 'Scan Gmail'],
  ['enableQRScanning', 'Read QR codes in images'],
  ['enableOCRScanning', 'Read text in images'],
  ['enableClipboardMonitor', 'Check links you paste'],
  ['enablePasswordGuard', 'Warn before typing a password'],
];

const buttonClass = 'rounded-lg border border-slate-700 bg-slate-800 p-2.5 text-[11px] text-slate-300 hover:bg-slate-700';
const inputClass = 'rounded border border-slate-600 bg-slate-900 px-2 py-1.5 font-mono text-xs';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-2.5 border-t border-slate-800 pt-3">
      <legend className="pr-2 text-xs font-medium text-slate-400">{title}</legend>
      {children}
    </fieldset>
  );
}

/** Saves when the field loses focus: Chrome limits how often synced settings may be written. */
function useDraft(value: string, save: (v: string) => void) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return {
    value: draft,
    onChange: (e: { target: { value: string } }) => setDraft(e.target.value),
    onBlur: () => draft !== value && save(draft),
  };
}

export function SettingsPanel({
  settings,
  onChange,
}: {
  settings: ExtensionSettings;
  onChange: (p: Partial<ExtensionSettings>) => void;
}) {
  const vtKey = useDraft(settings.virusTotalApiKey, (v) => onChange({ virusTotalApiKey: v.trim() }));
  const sbKey = useDraft(settings.safeBrowsingApiKey, (v) => onChange({ safeBrowsingApiKey: v.trim() }));
  const trusted = useDraft(settings.allowlistDomains.join('\n'), (v) =>
    onChange({ allowlistDomains: [...new Set(v.split('\n').map(cleanDomain).filter((d) => d !== null))] }),
  );

  const toggle = (key: Toggle, label: string, disabled = false) => (
    <label key={key} className={`flex items-center justify-between gap-2 ${disabled ? 'opacity-50' : ''}`}>
      <span>{label}</span>
      <input type="checkbox" checked={settings[key]} disabled={disabled} onChange={(e) => onChange({ [key]: e.target.checked })} />
    </label>
  );

  async function refreshFeeds() {
    const r = await chrome.runtime.sendMessage({ type: 'REFRESH_FEEDS' });
    alert(r?.links ? `Loaded ${r.links} new phishing links.` : 'Could not reach the phishing feeds. The previous list is still in use.');
  }

  async function scanHistory() {
    if (!(await chrome.permissions.request({ permissions: ['history'] }))) return;
    const r = await chrome.runtime.sendMessage({ type: 'SCAN_HISTORY' });
    alert(r?.error ? 'Could not read your history.' : `Checked ${r.scannedCount} links from the last 30 days.\n${r.threatsFound} are known phishing.`);
  }

  async function exportReport() {
    const r = await chrome.runtime.sendMessage({ type: 'GENERATE_REPORT', dateRange: { from: '', to: '' } });
    const w = window.open('', '_blank');
    if (w) {
      w.document.write(r.html);
      w.document.close();
    }
  }

  async function clearLog() {
    if (!confirm('Clear all threat logs?')) return;
    const r = await chrome.runtime.sendMessage({ type: 'CLEAR_THREAT_LOG' });
    alert(r?.ok ? 'Cleared.' : 'Could not clear the log.');
  }

  return (
    <div className="space-y-4 text-[13px]">
      <label className="flex flex-col gap-1">
        <span className="text-slate-400">Protection mode</span>
        <select
          className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5"
          value={settings.protectionMode}
          onChange={(e) => onChange({ protectionMode: e.target.value as ExtensionSettings['protectionMode'] })}
        >
          {Object.entries(MODES).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>

      <Section title="Detection">{DETECTION.map(([key, label]) => toggle(key, label))}</Section>

      <Section title="Trusted sites">
        <textarea
          aria-label="Trusted sites"
          className={`${inputClass} min-h-[60px] w-full`}
          placeholder="One site per line, for example example.com"
          {...trusted}
        />
        <p className="text-xs text-slate-400">These sites are never flagged or blocked.</p>
      </Section>

      <Section title="Online checks (off by default)">
        <p className="text-xs text-slate-400">These send the links you see to the named service.</p>
        {toggle('privacyMode', 'Privacy mode: turn all online checks off')}
        {toggle('expandShortLinks', 'Open short links in the background to see where they lead', settings.privacyMode)}
        {toggle('enableVirusTotal', 'VirusTotal', settings.privacyMode)}
        {settings.enableVirusTotal && (
          <input type="password" autoComplete="off" aria-label="VirusTotal API key" placeholder="VirusTotal API key" className={`${inputClass} w-full`} {...vtKey} />
        )}
        {toggle('enableGoogleSafeBrowsing', 'Google Safe Browsing', settings.privacyMode)}
        {settings.enableGoogleSafeBrowsing && (
          <input type="password" autoComplete="off" aria-label="Safe Browsing API key" placeholder="Safe Browsing API key" className={`${inputClass} w-full`} {...sbKey} />
        )}
      </Section>

      <Section title="Data">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={buttonClass} onClick={() => void refreshFeeds()}>Refresh phishing list</button>
          <button type="button" className={buttonClass} onClick={() => void scanHistory()}>Check my history</button>
          <button type="button" className={buttonClass} onClick={() => void exportReport()}>Export Report</button>
          <button type="button" className={`${buttonClass} !border-red-900 !text-red-400`} onClick={() => void clearLog()}>Clear Log</button>
        </div>
      </Section>
    </div>
  );
}
