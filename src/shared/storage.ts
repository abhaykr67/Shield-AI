import { DEFAULT_SETTINGS } from './constants';
import type { ExtensionSettings } from './types';

export async function getSettings(): Promise<ExtensionSettings> {
  try {
    const { settings } = await chrome.storage.sync.get('settings');
    return { ...DEFAULT_SETTINGS, ...(settings as Partial<ExtensionSettings> | undefined) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(s: Partial<ExtensionSettings>): Promise<void> {
  await chrome.storage.sync.set({ settings: { ...(await getSettings()), ...s } });
}
