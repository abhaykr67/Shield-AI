import { useEffect, useState } from 'react';
import { SettingsPanel } from '../popup/components/SettingsPanel';
import { Shield } from '../popup/components/Verdict';
import type { ExtensionSettings } from '../shared/types';
import { DEFAULT_SETTINGS } from '../shared/constants';
import { getSettings, saveSettings } from '../shared/storage';

export default function OptionsApp() {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    void getSettings().then(setSettings);
  }, []);

  async function onChange(p: Partial<ExtensionSettings>) {
    await saveSettings(p);
    setSettings((prev) => ({ ...prev, ...p }));
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-10">
      <h1 className="mb-6 flex items-center gap-2 text-2xl font-semibold"><Shield className="h-7 w-7 text-brand" /> ShieldAI settings</h1>
      <SettingsPanel settings={settings} onChange={onChange} />
    </div>
  );
}
