import { useEffect, useState, type ReactNode } from 'react';
import { getConsent, onConsentChange, type Consent } from '../../shared/consent';
import { Shield } from './Verdict';

/** null while it is being read */
export function useConsent(): Consent | null {
  const [consent, setConsent] = useState<Consent | null>(null);
  useEffect(() => {
    const stop = onConsentChange(setConsent);
    void getConsent().then(setConsent);
    return stop;
  }, []);
  return consent;
}

/** Shows its content only after the user has agreed on the welcome page. */
export function ConsentGate({ children }: { children: ReactNode }) {
  const consent = useConsent();
  if (consent === null) return null;
  if (consent === 'agreed') return children;
  return (
    <main className="mx-auto w-[400px] space-y-3 p-6">
      <h1 className="flex items-center gap-2 text-xl font-semibold"><Shield className="h-6 w-6 text-muted" /> ShieldAI is off</h1>
      <p className="text-sm">It checks nothing until you have seen what it reads and agreed to it.</p>
      <button type="button" className="btn-main w-full" onClick={() => void chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') })}>
        See what ShieldAI reads
      </button>
    </main>
  );
}
