// mail-scanner.ts — checks opened emails in Gmail and Outlook on the web
import type { EmailScanResult, ExtensionSettings, LinkScanResult } from '../shared/types';
import { scanImages } from './image-scanner';
import { markLink } from './link-marks';
import { createNote } from './note';

interface MailSite {
  /** The bodies of all opened emails */
  bodies: () => HTMLElement[];
  /** "Name <address>", or "" if the page does not show it */
  sender: (body: HTMLElement) => string;
  subject: () => string;
}

const GMAIL: MailSite = {
  bodies: () => [...document.querySelectorAll<HTMLElement>('.a3s.aiL')],
  sender: (body) => {
    // .gD is the sender; other [email] elements can be the user or other recipients
    const s = body.closest('.adn')?.querySelector('.gD[email]') ?? document.querySelector('.gD[email]');
    return s ? `${s.getAttribute('name') ?? ''} <${s.getAttribute('email')}>` : '';
  },
  subject: () => document.querySelector('h2.hP')?.textContent ?? '',
};

const OUTLOOK: MailSite = {
  // Outlook has no documented structure, so there is more than one way to find the message.
  bodies: () => {
    const find = (selector: string) =>
      // Not a message being written, and not a part of another match
      [...document.querySelectorAll<HTMLElement>(selector)].filter((b, _, all) => !b.isContentEditable && !all.some((o) => o !== b && o.contains(b)));
    const known = find('[id^="UniqueMessageBody"], [aria-label="Message body"]');
    return known.length ? known : find('[role="main"] [role="document"]');
  },
  sender: (body) => {
    // The header is near the body: go up until a "Name<address>" shows up outside the message itself
    for (let box = body.parentElement, i = 0; box && i < 8; box = box.parentElement, i++) {
      for (const e of box.querySelectorAll<HTMLElement>('span, button, div[title]')) {
        if (body.contains(e) || body.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) continue;
        for (const text of [e.textContent, e.title, e.getAttribute('aria-label')]) {
          const m = text && text.length < 300 && text.match(/^(?:From:?\s*)?([^<>]*)<([^<>\s]+@[^<>\s]+\.[^<>\s]+)>/i);
          if (m) return `${m[1]!.trim()} <${m[2]}>`;
        }
      }
    }
    return '';
  },
  subject: () => document.querySelector('[role="main"] [role="heading"]')?.textContent ?? '',
};

export function mailSite(settings: ExtensionSettings, host = window.location.hostname): MailSite | null {
  if (host === 'mail.google.com') return settings.scanGmail ? GMAIL : null;
  if (/^outlook\.(live\.com|office\.com|office365\.com|cloud\.microsoft)$/.test(host)) return settings.scanOutlook ? OUTLOOK : null;
  return null;
}

export function startMailScanner(site: MailSite, settings: ExtensionSettings): void {
  const done = new WeakSet<HTMLElement>();
  const check = () => {
    for (const body of site.bodies()) {
      if (done.has(body) || !body.innerText.trim()) continue; // the text can arrive after the frame around it
      done.add(body);
      void scan(site, body, settings);
    }
  };
  new MutationObserver(check).observe(document.body, { childList: true, subtree: true });
  check();
}

async function scan(site: MailSite, body: HTMLElement, settings: ExtensionSettings): Promise<void> {
  const anchors = [...body.querySelectorAll<HTMLAnchorElement>('a[href]')].filter((a) => /^https?:/.test(a.href));
  const result = (await chrome.runtime
    .sendMessage({
      type: 'SCAN_EMAIL', from: site.sender(body), subject: site.subject(), body: body.innerText, links: anchors.map((a) => a.href),
    })
    .catch(() => null)) as EmailScanResult | null;

  // Never show an email we could not check as safe
  const score = typeof result?.threatScore === 'number' ? result.threatScore : null;
  const before = body.previousElementSibling;
  if (before?.classList.contains('shieldai-mail-note')) before.remove();
  body.before(createNote({
    className: 'shieldai-mail-note', score, reasons: result?.reasons, advice: result?.advice,
    what: score === null ? 'This email could not be checked. Reload the page to try again.' : score >= 40 ? 'email' : 'found in this email',
  }));
  if (!result || score === null) return;

  const links = new Map<string, LinkScanResult>(result.linkResults.map((r) => [r.url, r]));
  for (const a of anchors) {
    const r = links.get(a.href);
    if (r) markLink(a, r, settings);
  }
  void scanImages(body, settings);
}
