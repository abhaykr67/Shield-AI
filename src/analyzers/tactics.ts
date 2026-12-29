// tactics.ts — says in plain words what a message is trying to do, and what to do about it
import type { ThreatReason } from '../shared/types';

interface Tactic {
  label: string;
  why: string;
  severity: ThreatReason['severity'];
}

const t = (severity: ThreatReason['severity'], label: string, why: string): Tactic => ({ severity, label, why });

const TACTICS: Record<string, Tactic> = {
  'otp-theft': t('critical', 'Asks for your OTP', 'An OTP lets the other person take money or your account. No bank or company asks for it.'),
  'upi-pin-scam': t('critical', 'Asks for your UPI PIN to receive money', 'You only enter a UPI PIN to pay. You never need it to receive money.'),
  'digital-arrest-scam': t('critical', '"Digital arrest" scam', 'Digital arrest does not exist in Indian law. Police do not arrest people or take money over a call.'),
  'malware-app': t('critical', 'Sends an app file (.apk)', 'Apps from messages can read your SMS and empty your account. Install apps only from the Play Store.'),
  'call-forwarding-scam': t('critical', 'Asks you to dial a forwarding code', 'Codes like *21* send your calls, and the OTPs in them, to someone else.'),
  sextortion: t('critical', 'Threatens to share private pictures', 'This is blackmail. Paying usually leads to more demands.'),
  'remote-access-scam': t('critical', 'Wants to control your screen', 'Screen sharing apps let a stranger see your bank details and OTPs.'),
  'tech-support-scam': t('high', 'Fake technical support', 'Companies do not contact you about a virus on your device.'),
  'advance-fee-scam': t('critical', 'Pay first to get your money', 'Real prizes, loans and profits never need a tax or fee paid to a person first.'),
  'gift-card-scam': t('high', 'Asks for gift cards', 'Gift card codes are untraceable. No real company or boss asks to be paid this way.'),
  'gift-card-demand': t('high', 'Asks for gift cards', 'Gift card codes are untraceable. No real company or boss asks to be paid this way.'),
  'invoice-fraud': t('high', 'New bank details for a payment', 'Call the company on a number you already have before you pay.'),
  'invoice-scam': t('medium', 'Unexpected invoice', 'Pay only for things you remember ordering.'),
  'investment-scam': t('high', 'Promises high or certain profit', 'No real investment can guarantee profit. Check the adviser on the SEBI website.'),
  'job-scam': t('high', 'Easy money for simple work', 'Task and work from home scams pay a little at first, then ask for a deposit.'),
  'credential-request': t('high', 'Asks you to verify or log in', 'Open the real app or type the address yourself instead of using the message.'),
  'personal-info-request': t('high', 'Asks for personal or bank details', 'Aadhaar, PAN and card details can be used to open loans or steal money.'),
  'payment-request': t('medium', 'Asks for money', 'Confirm with the person or company another way before you pay.'),
  'fear-threat': t('medium', 'Threatens a loss or legal trouble', 'Scams scare you so that you act before you think.'),
  'reward-bait': t('medium', 'Offers a prize, refund or loan', 'If you must pay or share details to get money, it is a scam.'),
  'romance-scam': t('medium', 'Pretends to be someone close', 'Call the person on their old number first.'),
  'authority-impersonation': t('low', 'Speaks as a bank, company or office', 'Anyone can claim this in a message.'),
  'urgency-pressure': t('low', 'Rushes you', 'A real company gives you time to check.'),
  secrecy: t('high', 'Tells you to keep it secret', 'Scammers do not want anyone near you to warn you.'),
};
const ORDER = { critical: 0, high: 1, medium: 2, low: 3 };

/** `quotes` maps each tactic to the words that gave it away. */
export function explainTactics(quotes: Map<string, string>): ThreatReason[] {
  const seen = new Set<string>();
  // The clearer reason is enough
  const codeTheft = quotes.has('otp-theft') || quotes.has('upi-pin-scam');
  return [...quotes]
    .filter(([tactic]) => !(codeTheft && tactic === 'credential-request'))
    .map(([tactic, quote]) => {
      const { label, why, severity } = TACTICS[tactic] ?? t('medium', tactic.replace(/-/g, ' '), '');
      return { code: `TEXT_${tactic.toUpperCase().replace(/-/g, '_')}`, label, severity, description: why, quote };
    })
    .sort((a, b) => ORDER[a.severity] - ORDER[b.severity])
    .filter((r) => !seen.has(r.label) && seen.add(r.label));
}

/** The one thing to do next; null when there is nothing to worry about. */
export function adviceFor(score: number, reasons: ThreatReason[], kind: 'site' | 'message' = 'site'): string | null {
  if (score < 40) return null;
  const has = (code: string) => reasons.some((r) => r.code === code);
  if (has('TEXT_SEXTORTION')) return 'Do not pay or reply. Keep the messages as proof and report it: call 1930 or visit cybercrime.gov.in (India).';
  if (has('TEXT_CALL_FORWARDING_SCAM')) return 'Do not dial the code. If you already did, dial ##002# to cancel all call forwarding.';
  if (has('TEXT_MALWARE_APP') || has('PROGRAM_FILE')) return 'Do not open the file. If you installed it, turn off mobile data and Wi-Fi, then call your bank.';
  if (kind === 'site') {
    return score >= 70
      ? 'Do not log in, pay or type any details on this site. If you already lost money in India, call 1930 right away.'
      : 'Check the address carefully before you log in or pay. If unsure, open the official app instead.';
  }
  if (score >= 70) return 'Do not click, pay or reply. If you already lost money in India, call 1930 right away.';
  return 'Check with the company or person another way, using a number or address you already know.';
}
