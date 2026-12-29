// text-rules.ts — scores a message by what it does: asks for secrets or money, threatens, tempts, pretends, rushes.
// One tactic alone is normal in real mail. Scams combine them, so combinations carry most of the score.
import { toLatin } from './brands';
import { dropAdvice, INDIA_ACTION, INDIA_RULES, INDIA_SCRIPTS, OPT_OUT, REASSURING, type TextRule } from './india-rules';
import { NLP_PATTERNS } from './patterns';

export interface TextScore {
  score: number;
  /** Each tactic found, with the words that gave it away */
  quotes: Map<string, string>;
}

type Group = 'ask' | 'threat' | 'lure' | 'pose' | 'rush';

const GROUP_OF: Record<string, Group> = {
  'credential-request': 'ask', 'personal-info-request': 'ask', 'payment-request': 'ask', 'gift-card-demand': 'ask',
  'invoice-scam': 'ask', 'fear-threat': 'threat', 'tech-support-scam': 'threat', 'reward-bait': 'lure', 'job-scam': 'lure',
  'romance-scam': 'lure', 'investment-scam': 'lure', 'authority-impersonation': 'pose', 'urgency-pressure': 'rush',
};

const rule = (tactic: string, weight: number, re: RegExp): TextRule => ({ tactic, weight, re });

// Added to NLP_PATTERNS: wording seen in current phishing, and scams common in India
const MORE_PATTERNS = [
  rule('credential-request', 1, /\b(update|confirm|verify|validate|re-?confirm|review|provide)\b[^.!?]{0,30}\b(your|the)\b[^.!?]{0,25}\b(account|identity|information|details|password|billing|payment method|mailbox|records?|profile|credentials|pan|aadhaar|kyc)\b/i),
  rule('credential-request', 1, /\b(account|identity|information|details|billing|payment method|mailbox|records?|profile|password)\b[^.!?]{0,40}\b(needs? to be|must be|should be|has to be|is due for|to be)\s+(re-?)?(updated?|verified|confirmed|validated)\b/i),
  rule('credential-request', 0.9, /\b(update|verify|confirm|validate|re-?activate|re-?confirm|unlock|restore|upgrade)\b[^.!?]{0,15}\b(now|here|account|mailbox|quota|payment|access)\b/i),
  rule('credential-request', 1, /\b(share|send|tell|provide|enter|give)\b[^.!?]{0,25}\b(otp|pin|cvv|password|passcode|verification code)\b/i),
  rule('credential-request', 0.8, /\b(click|log ?in|sign ?in|tap)\b[^.!?]{0,40}\b(to|and)\s+(verify|confirm|update|unlock|restore|keep|continue|avoid|cancel|release|reactivate)\b/i),
  rule('fear-threat', 1, /\b(account|access|mailbox|e-?mail|card|number|sim|service|membership|profile|power|electricity)\b[^.!?]{0,45}\b(suspend\w*|block\w*|lock\w*|limited|restrict\w*|terminat\w*|deactivat\w*|disabled?|disconnect\w*|clos(e|ed|ure)|expir\w*)\b/i),
  rule('fear-threat', 1, /\b(suspend\w*|block\w*|lock(ed)?|restrict\w*|terminat\w*|deactivat\w*|de-activat\w*|clos(e|ing)|los(e|ing)|limit(ed)?)\b[^.!?]{0,35}\b(your|the)\b[^.!?]{0,20}\b(account|access|mailbox|e-?mail|card|service|profile|membership|messages)\b/i),
  rule('fear-threat', 0.9, /\b(data|information|details|records?)\b[^.!?]{0,40}\b(inaccurate|incomplete|incorrect|missing|outdated|not been (checked|verified))\b/i),
  rule('fear-threat', 0.9, /\b(unusual|suspicious|unauthori[sz]ed|irregular)\b[^.!?]{0,20}\b(activit\w+|sign-?in|log-?in|access|transactions?|attempts?)\b/i),
  rule('fear-threat', 0.8, /\b(package|parcel|shipment|delivery)\b[^.!?]{0,40}\b(waiting|on hold|held|failed|could not|incomplete|unpaid|suspended|returned)\b/i),
  rule('fear-threat', 0.9, /\b(unable|weren.t able|could not|couldn.t|failed)\b[^.!?]{0,40}\b(payment|billing|deliver\w*|charge|verify)\b|\bpayment\s+(failed|declined)\b/i),
  rule('fear-threat', 0.8, /\b(pending|undelivered|quarantined|held)\b[^.!?]{0,25}\b(messages?|e-?mails?|mails?)\b|\b(mailbox|storage|quota)\b[^.!?]{0,25}\b(full|exceeded|limit)\b/i),
  rule('fear-threat', 0.9, /\b(password|account|mailbox|e-?mail|storage|quota)\b[^.!?]{0,40}\b(will expire|expires?|has reached \d+%|is (low|almost full)|shut\s*down)\b/i),
  rule('fear-threat', 0.8, /\b(messages?|e-?mails?)\b[^.!?]{0,25}\b(queued|pending|undelivered|stuck|on hold|withheld)\b/i),
  rule('fear-threat', 0.8, /\b(payment|transaction|transfer)\b[^.!?]{0,25}\b(declined|reversal|reversed|rejected|on hold)\b/i),
  rule('urgency-pressure', 0.9, /\b(immediate(ly)?|urgent(ly)?|right now|tonight|as soon as possible|final (notice|warning|reminder)|last warning)\b/i),
  rule('urgency-pressure', 0.8, /\b(within|in|next)\s+\d+\s*(hours?|hrs?|minutes?)\b/i),
  rule('payment-request', 0.9, /\b(pay|send|transfer|deposit)\b[^.!?]{0,30}\b(fee|fine|duty|charges?|funds|amount|money|\d{4,})\b/i),
  rule('payment-request', 1, /\b(new|changed|updated)\b[^.!?]{0,20}\b(bank (details|account)|account (details|number))\b|\bbank details have changed\b/i),
  rule('payment-request', 1, /\bupi\s+pin\b/i),
  rule('gift-card-demand', 1, /\b(buy|purchase|get|need|pay with)\b[^.!?]{0,30}\bgift\s*cards?\b/i),
  rule('reward-bait', 1, /\b(won|winner|win)\b[^.!?]{0,40}\b(prize|lottery|lakhs?|crores?|rs\.?|cash|£|\$|reward|jackpot)|\bclaim\b[^.!?]{0,25}\b(prize|reward|refund|bonus)\b/i),
  rule('reward-bait', 0.8, /\b(receive|get)\b[^.!?]{0,20}\b(cashback|refund)\b/i),
  rule('job-scam', 1, /\bearn\b[^.!?]{0,20}(rs\.?|₹|\$|£)?\s*\d{3,}[^.!?]{0,15}\b(per|a|every)\s*(day|week|hour)\b|\b(liking|like)\s+(youtube\s+)?videos\b/i),
  rule('tech-support-scam', 1, /\b(computer|pc|device|phone)\b[^.!?]{0,20}\b(virus|infected|hacked)\b/i),
  rule('authority-impersonation', 1, /\b(cbi|trai|rbi|enforcement directorate|cyber\s*(crime|cell)|customs|income tax|narcotics)\b/i),
  rule('authority-impersonation', 0.7, /\bdear\s+(valued\s+)?(customer|user|client|member|account\s*holder|card\s*(member|holder))\b/i),
  rule('authority-impersonation', 0.7, /\b(security|support|billing|help\s*desk|it|admin\w*)\s+(team|department|center|centre)\b/i),
  rule('romance-scam', 1, /\b(mom|mum|dad|mama|papa)\b[^.!?]{0,60}\b(new number|lost my phone)\b/i),
];

// Whole-message scripts that are a scam on their own
const SCRIPTS = [
  rule('digital-arrest-scam', 70, /\bdigital(ly)?\s+arrest\b/i),
  rule('digital-arrest-scam', 60, /\b(parcel|package|aadhaar|account|number)\b[^!?]{0,80}\b(narcotics|drugs|money\s+launder\w*|illegal\s+activit\w+)\b/i),
  rule('digital-arrest-scam', 45, /\b(arrest\s+warrant|safe\s+account)\b/i),
  rule('upi-pin-scam', 70, /\benter\b[^.!?]{0,20}\bupi\s+pin\b[^.!?]{0,30}\b(receive|get|cashback|refund|credit)/i),
  rule('job-scam', 45, /\bwork from home\b[^!?]{0,120}\b(telegram|whatsapp|no experience)\b/i),
  rule('gift-card-scam', 50, /\bgift\s*cards?\b[^!]{0,80}\b(send|text|share|codes?|scratch|urgent\w*|confidential)\b/i),
  rule('invoice-fraud', 50, /\bbank details have changed\b/i),
  rule('tech-support-scam', 50, /\b(any\s*desk|team\s*viewer)\b[^!?]{0,80}\b(technician|fix|refund|support|bank)\b/i),
  rule('otp-theft', 60, /\b(share|tell|send|give)\b[^.!?]{0,15}\botp\b/i),
];

const ACTION = /https?:\/\/|\bwww\.|\bclick\b|\btap\b|\bcall\s+(us|now|our)\b|\bpress\s+\d\b|\bcontact\b|\breply\b|\bscan\b|\bon\s+telegram\b|\bdownload\b|\blog\s*in\b|\bsign\s*in\b/i;

/** Up to this many characters a text is treated as a chat message or SMS */
export const SHORT_MESSAGE = 1200;

/** Undoes tricks that hide words from filters: lookalike letters and invisible characters. */
export const plain = (text: string) => toLatin(text.normalize('NFKC').replace(/[\u00ad\u200b\u2060\ufeff]/g, ''));

// P(scam) from the text model to points: 40 is "suspicious". Alone it never reaches "dangerous" (70).
const CURVE = [[0, 0], [0.5, 8], [0.7, 22], [0.87, 40], [0.95, 52], [1, 65]] as const;
function modelPoints(p: number): number {
  const i = Math.max(1, CURVE.findIndex(([x]) => p <= x));
  const [x0, y0] = CURVE[i - 1]!;
  const [x1, y1] = CURVE[i]!;
  return y0 + ((p - x0) / (x1 - x0)) * (y1 - y0);
}

export function scoreText(text: string, modelScore = 0): TextScore {
  const original = plain(text);
  const short = original.length <= SHORT_MESSAGE;
  const body = dropAdvice(original);
  const quotes = new Map<string, string>();
  const found = (tactic: string, match: RegExpExecArray) => {
    if (quotes.has(tactic)) return;
    // Quote whole words: rules often match only the start of one
    const before = /\S{0,30}$/.exec(match.input.slice(0, match.index))![0];
    const after = /^\S{0,30}/.exec(match.input.slice(match.index + match[0].length))![0];
    const words = `${before}${match[0]}${after}`.replace(/\s+/g, ' ').trim();
    quotes.set(tactic, words.length > 120 ? `${words.slice(0, 117)}...` : words);
  };
  const best: Record<Group, number> = { ask: 0, threat: 0, lure: 0, pose: 0, rush: 0 };

  for (const { tactic, weight, re } of [...NLP_PATTERNS, ...MORE_PATTERNS, ...(short ? INDIA_RULES : [])]) {
    const group = GROUP_OF[tactic];
    if (!group || weight < 0.6) continue;
    const match = re.exec(body);
    if (!match) continue;
    found(tactic, match);
    best[group] = Math.max(best[group], weight);
  }

  let score = best.ask * 20 + best.threat * 20 + best.lure * 18 + best.pose * 8 + best.rush * 8;
  const action = ACTION.test(body) || INDIA_ACTION.test(body);
  if (best.ask && best.threat) score += 18;
  if (best.lure && (best.ask || action)) score += 12;
  if ((best.ask || best.threat) && best.rush) score += 8;
  if ((best.ask || best.threat) && best.pose) score += 8;
  if (score >= 20 && action) score += 8;

  // "Tell nobody" reads like safety advice, so it is looked for in the original text
  const secret = INDIA_RULES.filter((r) => r.tactic === 'secrecy').map((r) => r.re.exec(original)).find(Boolean);
  if (short && secret && score >= 20) {
    found('secrecy', secret);
    score += 12;
  }

  // Real banks and shops warn about codes or offer a way out. Scams can copy that, so it counts for little.
  if (body !== original || OPT_OUT.test(original)) score = Math.max(0, score - 12);

  let script = false;
  for (const { tactic, weight, re, needsAction, shortOnly } of [...SCRIPTS, ...INDIA_SCRIPTS]) {
    if (shortOnly && !short) continue;
    const match = re.exec(body);
    if (!match || (needsAction && !action && !best.ask)) continue;
    found(tactic, match);
    script = true;
    score = Math.max(score, weight) + 5;
  }

  const model = modelPoints(modelScore);
  if (Math.min(score, model) >= 15) score = Math.max(score, model) + Math.min(score, model) / 2;
  else score = Math.max(score, model);
  if (!script && REASSURING.test(original) && !/https?:|www\./i.test(original)) score = Math.max(0, score - 25);
  return { score: Math.min(100, Math.round(score)), quotes };
}
