import type { ReactNode } from 'react';
import { useConsent } from '../popup/components/ConsentGate';
import { Shield } from '../popup/components/Verdict';
import { saveConsent } from '../shared/consent';

const POLICY = 'https://github.com/abhaykr67/Shield-AI/blob/main/PRIVACY.md';

// Keep in step with PRIVACY.md. If ShieldAI starts to read or send something new, raise CONSENT_VERSION too.
const READS = [
  ['Web pages you visit', 'The address, the links and the images on every page, to find phishing.'],
  ['Emails you open in Gmail and Outlook on the web', 'The sender, subject, text, links and images, to find scams and fake senders.'],
  ['Messages you receive in WhatsApp Web', 'The text, links, file names and images in the chats you open, and whether the sender is a saved contact.'],
  ['Links you paste', 'Other text you paste into a page is ignored.'],
] as const;

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-5">
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function Welcome() {
  const consent = useConsent();
  if (consent === null) return null;

  return (
    <main className="mx-auto max-w-2xl px-6 py-10 text-[15px] leading-relaxed">
      <Shield className="h-12 w-12 text-brand" />
      <h1 className="mt-3 text-3xl font-semibold leading-tight">Choose whether ShieldAI may check what you open</h1>
      <p className="mb-6 mt-2">
        ShieldAI warns you about phishing and scams. To do that, it has to read the pages, emails and messages you open. It stays off until you agree.
      </p>

      <Part title="What it reads">
        <dl className="space-y-3">
          {READS.map(([what, why]) => (
            <div key={what}>
              <dt className="font-semibold">{what}</dt>
              <dd className="text-muted">{why}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3">It never reads what you type in password fields. It looks at your browsing history only if you click "Check my history".</p>
      </Part>

      <Part title="Where it goes">
        <p>
          Unless you turn on the extra checks below, everything is checked on your device. ShieldAI has no server, and the developer never sees your data. A list of past warnings, with the full links, stays in this browser until you clear it.
        </p>
      </Part>

      <Part title="What it loads from the internet">
        <p>
          ShieldAI downloads public lists of phishing links every six hours. It may also load an image again from its own website to read it, without your cookies.
        </p>
        <p className="mt-3">
          Three extra checks can send links, including the addresses of pages you visit, to VirusTotal, Google or the owner of a short link. They are off unless you turn them on in Settings.
        </p>
      </Part>

      <div className="border-t border-line pt-5">
        <div aria-live="polite">
          {consent === 'agreed' && (
            <p className="rounded-xl border border-safe/40 bg-safe/10 p-4">
              <strong className="font-semibold text-safe">ShieldAI is on.</strong> Reload any tabs that were already open. Click the ShieldAI icon in the toolbar to see results and settings.
            </p>
          )}
          {consent === 'declined' && (
            <p className="mb-4 rounded-xl border border-line bg-card p-4">
              <strong className="font-semibold">ShieldAI is off</strong> and reads nothing. You can agree here later, or remove ShieldAI from Chrome.
            </p>
          )}
        </div>
        {consent !== 'agreed' && (
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn-main px-5" onClick={() => void saveConsent(true)}>Agree and turn on</button>
            {consent === 'not-asked' && (
              <button type="button" className="btn px-5 !text-sm" onClick={() => void saveConsent(false)}>Not now</button>
            )}
          </div>
        )}
        <p className="mt-4 text-sm text-muted">
          You can turn off Gmail, Outlook, WhatsApp and other checks separately in Settings. Read the full{' '}
          <a className="text-brand underline" href={POLICY} target="_blank" rel="noreferrer">privacy policy</a>.
        </p>
      </div>
    </main>
  );
}
