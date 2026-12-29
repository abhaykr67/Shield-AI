import { useCallback, useEffect, useState } from 'react';
import { Dashboard } from './components/Dashboard';
import { QuickScan } from './components/QuickScan';
import { ThreatLog } from './components/ThreatLog';
import { SettingsPanel } from './components/SettingsPanel';
import { Shield } from './components/Verdict';
import type { ExtensionSettings, ThreatLogEntry } from '../shared/types';
import { DEFAULT_SETTINGS } from '../shared/constants';
import { getSettings, saveSettings } from '../shared/storage';

const TABS = [['home', 'This page'], ['scan', 'Check'], ['history', 'History'], ['settings', 'Settings']] as const;
type Tab = (typeof TABS)[number][0];

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [logs, setLogs] = useState<ThreatLogEntry[]>([]);

  const refresh = useCallback(async () => {
    const s = await getSettings();
    setSettings(s);
    const l = await chrome.runtime.sendMessage({ type: 'GET_THREAT_LOG' }).catch(() => []);
    setLogs(Array.isArray(l) ? l.slice(0, 100) : []);
  }, []);

  useEffect(() => {
    void refresh();
    const id = setInterval(() => void refresh(), 5000);
    return () => clearInterval(id);
  }, [refresh]);

  async function updateSettings(p: Partial<ExtensionSettings>) {
    await saveSettings(p);
    setSettings((prev) => ({ ...prev, ...p }));
  }

  return (
    <div className="flex min-h-[540px] w-[400px] flex-col">
      <header className="border-b border-line bg-card px-4 pt-3">
        <h1 className="flex items-center gap-2 text-[15px] font-semibold">
          <Shield className="h-5 w-5 text-brand" /> ShieldAI
        </h1>
        <nav className="mt-2 flex gap-5">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => setTab(id)}
              className={`-mb-px border-b-2 pb-2 pt-1 text-[13px] font-medium ${
                tab === id ? 'border-brand text-ink' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>
      <main className="flex-1 p-4">
        {tab === 'home' && <Dashboard logs={logs} />}
        {tab === 'scan' && <QuickScan />}
        {tab === 'history' && <ThreatLog entries={logs} />}
        {tab === 'settings' && <SettingsPanel settings={settings} onChange={updateSettings} />}
      </main>
    </div>
  );
}
