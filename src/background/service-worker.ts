/// <reference types="chrome"/>

import { refreshThreatFeeds } from './threat-feed';
import { clearScanCache, scanUrl } from './scan-orchestrator';
import { scanImage } from './image-reader';
import { scanText } from './text-scan';
import { scanEmail } from './email-merge';
import { getConsent, onConsentChange } from '../shared/consent';
import { getSettings, saveSettings } from '../shared/storage';
import { clearThreatLog, getThreatLog } from './db';
import { scanBrowserHistory } from './history-scanner';
import { generateThreatReport } from './report-generator';
import { clearBlockRules, getInterstitialUrl, proceedAnyway } from './mv3-blocker';

/** Marks the toolbar icon while ShieldAI is off, so that nobody thinks they are protected. */
async function showState(): Promise<void> {
  await chrome.action.setBadgeText({ text: (await getConsent()) === 'agreed' ? '' : 'OFF' });
}

async function start(): Promise<void> {
  chrome.alarms.create('refresh-feeds', { periodInMinutes: 360 });
  await refreshThreatFeeds();
}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await showState();
  const consent = await getConsent();
  if (consent === 'agreed') return start();
  // Blocking that an earlier version set up must stop too
  await clearBlockRules();
  if (consent === 'not-asked' && (reason === 'install' || reason === 'update')) {
    await chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
  }
});

chrome.runtime.onStartup.addListener(() => void showState()); // Chrome forgets the mark when it closes

onConsentChange((consent) => {
  void showState();
  if (consent === 'agreed') start().catch(console.error);
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'refresh-feeds' && (await getConsent()) === 'agreed') {
    refreshThreatFeeds().catch(console.error);
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !changes.settings) return;
  clearScanCache();
  const { oldValue, newValue } = changes.settings;
  const trustChanged = String(oldValue?.allowlistDomains ?? '') !== String(newValue?.allowlistDomains ?? '');
  if (newValue?.protectionMode !== 'aggressive' || trustChanged) clearBlockRules().catch(console.error);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.target) return; // for the offscreen page
  dispatch(message, sender)
    .then(sendResponse)
    .catch((err) => sendResponse({ error: String(err) }));
  return true; // keeps the message channel open for async response
});

async function dispatch(message: any, sender: chrome.runtime.MessageSender): Promise<any> {
  // Every check goes through here, so nothing is read or kept before the user agrees
  if ((await getConsent()) !== 'agreed') return { error: 'ShieldAI is off until the user agrees' };

  const type: string = message?.type ?? '';

  if (type === 'SCAN_URL') {
    return scanUrl(message.url);
  }
  if (type === 'SCAN_TEXT') {
    return scanText(message.text);
  }
  if (type === 'SCAN_IMAGE') {
    return scanImage(message);
  }
  if (type === 'SCAN_EMAIL') {
    return scanEmail(message);
  }
  if (type === 'GET_SETTINGS') {
    return getSettings();
  }
  if (type === 'SAVE_SETTINGS') {
    await saveSettings(message.settings);
    return { ok: true };
  }
  if (type === 'REFRESH_FEEDS') {
    return refreshThreatFeeds();
  }
  if (type === 'GET_THREAT_LOG') {
    return getThreatLog(message.filter);
  }
  if (type === 'CLEAR_THREAT_LOG') {
    await clearThreatLog();
    return { ok: true };
  }
  if (type === 'SCAN_HISTORY') {
    return scanBrowserHistory();
  }
  if (type === 'GENERATE_REPORT') {
    return generateThreatReport(message.dateRange);
  }
  if (type === 'OPEN_POPUP') {
    if (chrome.action?.openPopup) chrome.action.openPopup();
    return { ok: true };
  }
  if (type === 'INTERSTITIAL_CHECK') {
    return { warningUrl: await getInterstitialUrl(message.url) };
  }
  if (type === 'PROCEED_ANYWAY') {
    // Only our own warning page may unblock a site
    if (!sender.url?.startsWith(chrome.runtime.getURL('warning.html'))) return { error: 'Not allowed' };
    await proceedAnyway(message.url);
    return { ok: true };
  }

  return { error: 'Unknown message type: ' + type };
}
