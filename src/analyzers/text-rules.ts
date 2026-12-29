// text-rules.ts — scores a message by what it does: asks for secrets or money, threatens, tempts, pretends, rushes.
// One tactic alone is normal in real mail. Scams combine them, so combinations carry most of the score.
import { toLatin } from './brands';
import { NLP_PATTERNS } from './patterns';

export interface TextScore {
  score: number;
  tactics: string[];
}

type Group = 'ask' | 'threat' | 'lure' | 'pose' | 'rush';

const GROUP_OF: Record<string, Group> = {
  'credential-request': 'ask', 'personal-info-request': 'ask', 'payment-request': 'ask', 'gift-card-demand': 'ask',
  'invoice-scam': 'ask', 'fear-threat': 'threat', 'tech-support-scam': 'threat', 'reward-bait': 'lure', 'job-scam': 'lure',
  'romance-scam': 'lure', 'authority-impersonation': 'pose', 'urgency-pressure': 'rush',
};

const rule = (tactic: string, weight: number, re: RegExp) => ({ tactic, weight, re });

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

// "Do not share your OTP", "we will never ask for your PIN": advice, not a request
const SAFETY_ADVICE = /[^.!?\n]*\b(do\s*n.?t|do not|never|will not|won.t)\s+(ever\s+)?(share|ask|disclose|tell|give|send|request)\b[^.!?\n]*/gi;

const ACTION = /https?:\/\/|\bwww\.|\bclick\b|\btap\b|\bcall\s+(us|now|our)\b|\bpress\s+\d\b|\bcontact\b|\breply\b|\bscan\b|\bon\s+telegram\b|\bdownload\b|\blog\s*in\b|\bsign\s*in\b/i;

export function scoreText(text: string): TextScore {
  const body = toLatin(text).replace(SAFETY_ADVICE, ' ');
  const tactics = new Set<string>();
  const best: Record<Group, number> = { ask: 0, threat: 0, lure: 0, pose: 0, rush: 0 };

  for (const { tactic, weight, re } of [...NLP_PATTERNS, ...MORE_PATTERNS]) {
    const group = GROUP_OF[tactic];
    if (!group || weight < 0.6 || !re.test(body)) continue;
    tactics.add(tactic);
    best[group] = Math.max(best[group], weight);
  }

  let score = best.ask * 20 + best.threat * 20 + best.lure * 18 + best.pose * 8 + best.rush * 8;
  const action = ACTION.test(body);
  if (best.ask && best.threat) score += 18;
  if (best.lure && (best.ask || action)) score += 12;
  if ((best.ask || best.threat) && best.rush) score += 8;
  if ((best.ask || best.threat) && best.pose) score += 8;
  if (score >= 20 && action) score += 8;

  for (const { tactic, weight, re } of SCRIPTS) {
    if (!re.test(body)) continue;
    tactics.add(tactic);
    score = Math.max(score, weight) + 5;
  }
  return { score: Math.min(100, Math.round(score)), tactics: [...tactics] };
}
