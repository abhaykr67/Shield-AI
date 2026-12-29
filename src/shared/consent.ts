// consent.ts — ShieldAI reads nothing until the user agrees on the welcome page (welcome.html)

/** Raise this when ShieldAI starts to handle data in a new way, and update the welcome page: everyone is asked again. */
export const CONSENT_VERSION = 1;
const KEY = 'consent';

export type Consent = 'agreed' | 'declined' | 'not-asked';

function read(value: { version?: number; agreed?: boolean } | undefined): Consent {
  if (value?.version !== CONSENT_VERSION) return 'not-asked';
  return value.agreed === true ? 'agreed' : 'declined';
}

// Stored per browser, not synced: agreeing on one computer does not turn ShieldAI on elsewhere
export async function getConsent(): Promise<Consent> {
  return read((await chrome.storage.local.get(KEY))[KEY]);
}

export const saveConsent = (agreed: boolean): Promise<void> =>
  chrome.storage.local.set({ [KEY]: { version: CONSENT_VERSION, agreed, at: new Date().toISOString() } });

/** Returns a function that stops listening. */
export function onConsentChange(callback: (consent: Consent) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && changes[KEY]) callback(read(changes[KEY].newValue));
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}

/** Resolves once the user has agreed, at once if they already have. */
export function whenAgreed(): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = onConsentChange((consent) => consent === 'agreed' && done());
    const done = () => {
      stop();
      resolve();
    };
    getConsent().then((consent) => consent === 'agreed' && done(), reject);
  });
}
