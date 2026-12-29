// india-rules.ts — scam wording common in India, in English, Hinglish (Hindi in Latin letters) and Hindi.
// \b only works between Latin letters, so Hindi (Devanagari) words are matched without it.

export interface TextRule {
  tactic: string;
  weight: number;
  re: RegExp;
  /** Only counts when the message also asks for something; otherwise it may be news or chat */
  needsAction?: boolean;
  /** Links words from different sentences. In long emails that happens by chance. */
  shortOnly?: boolean;
}
const rule = (tactic: string, weight: number, re: RegExp, only: Pick<TextRule, 'needsAction' | 'shortOnly'> = {}): TextRule => ({
  tactic, weight, re, ...only,
});

// Common Hinglish verb endings: "karo", "karein", "bhej do", "bataye"
const DO = '(?:kar(?:o|e|en|ein|iye|na|ke|lo|do)?|kijiye|dijiye|de|do|den|dein)';
const SEND = '(?:bhej(?!e?\\s*(?:gaye|gaya|diye|diya))\\w*|jama\\s+kar\\w*|transfer\\s+kar\\w*|pay\\s+kar\\w*|deposit\\s+kar\\w*|de\\s+d\\w+|pathv\\w*)';
const TELL = `(?:share\\s+${DO}|bata\\w*|bhej\\w*|send\\s+${DO}|enter\\s+${DO}|dal(?:o|e|en|ein|iye)|daal\\w*|submit\\s+${DO}|type\\s+${DO}|forward\\s+${DO}|sa+nga\\w*|cheppandi|cheppu)`;
const MONEY = '(?:(?:₹|\\brs\\.?|\\binr)\\s*[\\d,]{2,}|\\b\\d[\\d,]{2,}\\s*(?:rs|rupees|rupaye|/-))';
const HI_TELL = '(?:साझा\\s*कर|शेयर\\s*कर|बता|भेज|दर्ज\\s*कर|डाल|भर|एंटर\\s*कर)';
const GAP = (n: number) => `[^!?।\\n]{0,${n}}`;
const re = (s: string) => new RegExp(s, 'i');

export const INDIA_RULES: TextRule[] = [
  // Asks for secrets
  rule('credential-request', 1, re(`\\b(?:otp|cvv|upi\\s*pin|mpin|pin|password)\\b${GAP(40)}\\b${TELL}`)),
  rule('credential-request', 1, re(`(?:otp|ओटीपी|पिन|पासवर्ड|cvv)${GAP(40)}${HI_TELL}`)),
  rule('credential-request', 0.9, re(`\\be?-?kyc\\b${GAP(40)}\\b(?:update|pending|complete|expired?|verify|incomplete|mandatory|kar\\w*|khatam)\\b`)),
  rule('credential-request', 0.9, re(`\\b(?:update|complete|verify|submit)\\b${GAP(25)}\\be?-?kyc\\b`)),
  rule('credential-request', 0.9, re(`(?:केवाईसी|kyc)${GAP(40)}(?:अपडेट|लंबित|पूर|समाप्त|अधूर|सत्यापि)`)),
  rule('personal-info-request', 0.9, re(`\\b(?:aadhaa?r|pan|bank\\s+details|account\\s+(?:number|details)|card\\s+(?:number|details)|net\\s*banking)\\b${GAP(50)}\\b${TELL}`)),
  rule('personal-info-request', 0.9, re(`(?:aadhaa?r|आधार|pan\\b|पैन|बैंक\\s*(?:विवरण|डिटेल)|bank\\s+details|खाता\\s*(?:संख्या|नंबर))${GAP(60)}${HI_TELL}`)),
  rule('personal-info-request', 0.9, re(`\\b(?:aadhaa?r|pan|bank\\s+details|account\\s+number)\\b${GAP(50)}\\b(?:do|confirm|whatsapp|register)\\b|\\b(?:register|apply)\\b${GAP(30)}\\b(?:aadhaa?r|bank\\s+details)\\b`)),
  rule('personal-info-request', 0.9, re(`\\b(?:share|send|submit|enter|provide)\\b${GAP(40)}\\b(?:aadhaa?r|pan\\s+(?:card|number)|bank\\s+details|card\\s+(?:number|details)|debit\\s+card)\\b`)),
  // Asks for money
  rule('payment-request', 1, re(`\\b(?:fees?|shulk|charges?|deposit|paise|paisa|amount|penalty|fine)\\b${GAP(45)}\\b${SEND}`)),
  rule('payment-request', 0.9, re(`${MONEY}${GAP(45)}\\b(?:${SEND}|send\\b|pay\\b|deposit\\b)`)),
  rule('payment-request', 0.9, re(`\\b(?:registration|register|joining|uniform|kit|deposit|fees?|prize\\s+tax)\\b${GAP(20)}${MONEY}`)),
  rule('payment-request', 1, re(`(?:शुल्क|फीस|फ़ीस|रुपये|रुपए|₹|जमानत|जुर्माना)${GAP(60)}(?:भेज(?!े?\\s*(?:गए|गये|हैं|दिए))|भरें|जमा\\s*कर|भुगतान\\s*कर|ट्रांसफर\\s*कर|ट्रांसफ़र\\s*कर|पे\\s*कर|डिपॉजिट\\s*कर)`)),
  rule('payment-request', 1, re(`\\b(?:pay|send|transfer|deposit|submit)\\b${GAP(40)}\\b(?:processing|registration|security|release|verification|clearance|activation|joining|training|kit|refundable|gst|tds|customs|insurance|file)\\b${GAP(15)}\\b(?:fees?|deposit|charges?|amount|money|tax)\\b`)),
  rule('payment-request', 0.9, re(`\\b(?:processing|registration|security|release|verification|clearance|activation|joining|training|file)\\s+(?:fees?|deposit|charges?)\\b`)),
  rule('payment-request', 0.9, re(`\\b(?:by\\s+mistake|galti\\s+se|mistakenly|wrongly)\\b[^!?।\\n]{0,90}\\b(?:return|refund|wapas|send\\s+(?:it\\s+)?back|call)\\b`)),
  // Threatens
  rule('fear-threat', 1, re(`\\b(?:khata|account|a/c|sim|card|wallet|bijli|light|connection|number|service|kisht)\\b${GAP(50)}\\b(?:band|block|kat|cut|suspend|freeze|deactivate|disconnect|todik)\\w*\\s*(?:ho|kar|ja|di|avut|avth|zal|hoil|hoel)`)),
  rule('fear-threat', 1, re(`(?:खाता|खाते|अकाउंट|account|सिम|sim|कार्ड|card|बिजली|कनेक्शन|नंबर|सेवा|वॉलेट)${GAP(60)}(?:बंद|ब्लॉक|block|एक्सपायर|कट\\s*जा|काट|कटेगा|निलंबित|फ्रीज|सस्पेंड)`)),
  rule('fear-threat', 1, re(`\\b(?:electricity|power|gas|meter|water)\\b${GAP(45)}\\b(?:disconnect\\w*|cut\\s*off|seal\\w*|stopped)\\b`)),
  rule('fear-threat', 1, re(`\\b(?:fir|case|mukadma|warrant|notice)\\b${GAP(30)}\\b(?:darj|hogi|hoga|registered|filed|issued?|jari|nikl\\w*)\\b|\\bgirafta\\w+|\\barrest\\s+(?:warrant|hoga|kar\\w*)`)),
  rule('fear-threat', 1, /गिरफ्तार|वारंट|मुकदमा|केस\s*दर्ज|एफआईआर|कानूनी\s*कार्रवाई/),
  rule('fear-threat', 0.9, re(`\\b(?:unpaid|pending|overdue)\\b${GAP(20)}\\b(?:e-?challan|challan|traffic\\s+fine)\\b|\\b(?:e-?challan|challan)\\b${GAP(50)}\\b(?:pending|unpaid|court|penalty|issued|detected)\\b`)),
  // Tempts
  rule('reward-bait', 1, re(`\\b(?:lottery|lucky\\s*draw|inaa?m|jackpot|kbc|spin\\s*(?:and|&|n)\\s*win|prize)\\b${GAP(70)}\\b(?:jeet\\w*|won|win\\w*|select\\w*|claim\\w*|nikl\\w*|mil\\w*|lakhs?|crores?)\\b`)),
  rule('reward-bait', 1, /(?:लॉटरी|लकी\s*ड्रॉ|इनाम|पुरस्कार|जैकपॉट|विजेता)/),
  rule('reward-bait', 1, /\b(?:lottery|lucky\s*draw|lucky)\b[^!?]{0,40}\bwinner\b|\bkbc\s+winner\b/i),
  rule('reward-bait', 0.9, re(`\\b(?:pm[- ]?kisan|subsid(?:y|ies)|yojana|scholarship|tax\\s+refund|reward\\s+points?|unclaimed|cashback)\\b${GAP(70)}\\b(?:claim|pending|on\\s+hold|stuck|expir\\w*|ruk\\w*|atk\\w*|redeem|link\\s+kar\\w*)\\b`)),
  rule('reward-bait', 0.9, /(?:योजना|सब्सिडी|किस्त|रिफंड|कैशबैक)[^!?।\n]{0,60}(?:रुक|अटक|लंबित|पाने|प्राप्त|क्लेम|दावा)/),
  rule('reward-bait', 0.9, re(`\\b(?:instant|emergency|personal|pre-?approved|kisan|business)?\\s*loan\\b${GAP(70)}\\b(?:no\\s+cibil|without\\s+(?:documents?|cibil)|bina\\s+\\w+|sanctioned|approved|minutes?|turant)\\b`)),
  rule('reward-bait', 0.9, /(?:लोन|ऋण)[^!?।\n]{0,60}(?:तुरंत|बिना|मंजूर|स्वीकृत|मिनट)/),
  rule('job-scam', 1, re(`\\b(?:work\\s*from\\s*home|wfh|ghar\\s+baith\\w*|part[- ]?time|data\\s+entry|online\\s+(?:job|task|work)|(?:review|rating|like|ai|data)\\s*(?:\\w+\\s+)?tasks?|packing\\s+job)\\b[^!?।]{0,120}(?:\\bkama\\w*|\\bearn\\w*|\\bincome\\b|\\bsalary\\b|\\bper\\s+(?:day|week|month|task|hour|review)|/\\s*(?:day|week|month)|\\bdaily\\b|\\brozz?a?n?a?\\b|₹|\\brs\\b)`)),
  rule('job-scam', 1, re(`\\b(?:earn|kama\\w*)\\b[^!?।]{0,60}(?:₹|\\brs\\.?)\\s*[\\d,]{3,}|(?:₹|\\brs\\.?)\\s*[\\d,]{3,}[^!?।]{0,40}\\b(?:kama\\w*|daily|per\\s+(?:day|task|review)|roz\\w*)\\b`)),
  rule('job-scam', 1, /(?:घर\s*बैठे|पार्ट[- ]?टाइम|डेटा\s*एंट्री|वर्क[- ]?फ्रॉम[- ]?होम|टास्क)[^!?]{0,120}(?:कमा|रोज|₹|जॉब|वेतन|सैलरी|मिलेंगे)/),
  rule('investment-scam', 1, re(`\\b(?:ipo|stocks?|trading|crypto|bitcoin|share\\s+market|portfolio|forex|invest\\w*|broker|zerodha|upstox|groww|angel\\s*one)\\b[^!?।]{0,120}(?:\\bguarante\\w*|\\btips?\\b|\\b(?:upper|lower)[- ]circuit|\\bdouble\\b|\\b\\d+x\\b|\\b\\d+\\s*%\\s*(?:\\w+\\s+)?(?:returns?|profit|jump)|\\b(?:premium|vip|internal|secret|private)\\s+(?:\\w+\\s+)?group|\\bquota\\b|\\bsure\\s*shot)`)),
  rule('investment-scam', 1, re(`\\bguaranteed?\\s+(?:\\w+\\s+){0,2}(?:returns?|profits?|income)\\b|\\b(?:returns?|profit)\\s+guaranteed?\\b|\\bpaisa?e?\\s+double\\b`)),
  rule('investment-scam', 1, /(?:निवेश|ट्रेडिंग|शेयर|स्टॉक|आईपीओ|IPO)[^!?]{0,100}(?:गारंटी|दोगुना|डबल|मुनाफा|मुनाफ़ा|रिटर्न|टिप|guaranteed)/i),
  rule('investment-scam', 1, re(`\\b(?:vip|premium|insider|secret)\\b${GAP(40)}\\b(?:telegram|whatsapp|group|channel|tips?|circuit)\\b|\\b(?:upper|lower)[- ]circuit\\b|\\b(?:insider|sure\\s*shot|jackpot|intraday)\\s+(?:stock\\s+)?tips?\\b`)),
  rule('investment-scam', 1, /(?:VIP|वीआईपी)[^!?]{0,40}(?:ग्रुप|group|telegram|टेलीग्राम)|अपर\s*सर्किट/i),
  rule('job-scam', 1, re(`\\b(?:like|rate|review)\\w*\\b${GAP(40)}\\b(?:youtube|videos?|products?|shows?|apps?|hotels?)\\b[^!?]{0,80}(?:₹|\\brs\\b|\\d+\\s*rs|\\bearn|\\bkama)|\\byoutube\\s+videos?\\s+like\\b`)),
  // Pretends
  rule('authority-impersonation', 1, re(`\\b(?:cyber\\s*(?:crime|cell|police)|police|ncb|cbi|enforcement|narcotics|supreme\\s+court|uidai|customs)\\b${GAP(60)}\\b(?:officer|adhikari|se\\s+(?:bol|hoon|hain|hun)|department|dept|notice|calling)\\b`)),
  rule('authority-impersonation', 1, /(?:सीबीआई|CBI|\bED\b|पुलिस|साइबर|कस्टम|आरबीआई|RBI|TRAI|ट्राई|प्रवर्तन|विभाग|अधिकारी)/),
  rule('authority-impersonation', 1, re(`\\b(?:bank|sbi|hdfc|icici|customer\\s*care|support|head\\s*office|company|electricity|bijli)\\b${GAP(40)}\\b(?:se\\s+(?:bol|baat|hoon|hun|hain)|officer|nundi|adhikari)`)),
  rule('authority-impersonation', 1, re(`\\bwhats\\s*app\\s+(?:security|support|team|official)\\b`)),
  // Rushes
  rule('urgency-pressure', 0.9, re(`\\b(?:turant|fauran|jaldi|abhi|aaj\\s+(?:raat|hi|ratri)|tonight|warna|varna|nah(?:i|in)\\s+to?h?|last\\s+(?:chance|date|warning))\\b|\\b\\d+\\s*(?:ghante|ghanta|ghnte|min(?:ute)?s?|hours?|hrs?)\\b`)),
  rule('urgency-pressure', 0.9, /तुरंत|तत्काल|अभी|आज\s*(?:रात|ही)|जल्दी|वरना|नहीं\s*तो|अन्यथा|अंतिम\s*(?:चेतावनी|मौका)|\d+\s*(?:घंटे|घंटों|मिनट)/),
  // Isolates
  rule('secrecy', 1, re(`\\bkisi\\s+(?:ko|se)\\s+(?:bhi\\s+)?(?:mat|na|nahi)\\s+(?:bata|bol|kah)\\w*|\\bkisi\\s+ko\\s+(?:bhi\\s+)?bata\\w*\\s+(?:mat|na\\b|to\\b)|\\b(?:do\\s*n.?t|do\\s+not)\\s+tell\\s+(?:any|your)|\\btell\\s+no\\s*one\\b|\\bkeep\\s+(?:this|it)\\s+(?:\\w+\\s+)?(?:secret|confidential|private)\\b|\\bdo\\s+not\\s+(?:cut|disconnect)\\s+(?:the\\s+|this\\s+)?(?:video\\s+)?call\\b|\\bcall\\s+(?:cut|disconnect)\\s+(?:mat|na)\\b`)),
  rule('secrecy', 1, /किसी\s*(?:को|से)\s*(?:भी\s*)?(?:न|ना|मत|नहीं)\s*(?:बता|कह)|किसी\s*को\s*(?:भी\s*)?बता[^\s]*\s*(?:नहीं|मत|न\b)/),
];

// Scam on their own, whatever else the message says
export const INDIA_SCRIPTS: TextRule[] = [
  rule('digital-arrest-scam', 70, /डिजिटल\s*(?:अरेस्ट|गिरफ्तार|हिरासत)|\bdigital\s+(?:custody|giraft\w+)/i),
  rule('digital-arrest-scam', 50, /\b(?:cbi|ncb|police|customs|court|enforcement|narcotics|cyber\s*(?:crime|cell))\b[^!?]{0,160}\b(?:warrant|money\s*launder\w*|drugs?|video\s*call|terror\w*|fir\b|fake\s+passports?)/i, { shortOnly: true }),
  rule('digital-arrest-scam', 45, /(?:\b(?:cbi|ncb|trai|customs|narcotics|fedex|rbi|cyber\s*(?:crime|cell|police)|ed\s+(?:officer|office|notice))\b|सीबीआई|आरबीआई|प्रवर्तन|साइबर|कस्टम|\bED\s+जाँच)[^!?]{0,160}(?:\b(?:case|arrest\w*|illegal|hawala|seized|cocaine|laundering|innocence|investigation)\b|लॉन्ड्रिंग|विदेशी\s*(?:मुद्रा|currency)|अवैध|गिरफ्तार|केस|वारंट|जब्त)/i, { needsAction: true, shortOnly: true }),
  rule('upi-pin-scam', 65, /\bcollect\s+request\b[^!?]{0,120}\b(?:pin|approve|accept|cashback|refund|wapas|verif\w*|reversal)\b|\bpin\b[^!?।]{0,30}(?:\bd+a+l\w*|\benter\b|\bghala|डाल)[^!?]{0,80}(?:\b(?:paise|cashback|refund|receive|wapas|reversal|milenge)\b|पैसे|मिलेंगे|वापस)/i, { shortOnly: true }),
  rule('advance-fee-scam', 55, /(?:\b(?:withdraw\w*|profit|winnings?|prize|loan|funds?|refund|cashback)\b|मुनाफा|रिफंड|इनाम|लोन)[^!?]{0,140}(?:\b(?:tax|tds|gst|commission|clearance|processing|release|verification\s+(?:fee|charge)|laundering)\b|टैक्स|फीस|शुल्क)[^!?]{0,80}(?:\b(?:pay|bhej\w*|bhar\w*|jama|deposit|pehle|dena|send|first|patha\w*)\b|भेज|जमा|पहले)/i, { shortOnly: true }),
  rule('advance-fee-scam', 50, /(?:\b(?:processing|verification|release|registration|joining)\s+(?:fees?|charges?)\b|प्रोसेसिंग\s*फीस|रिलीज़?\s*फीस)[^!?]{0,100}(?:\b(?:refund|cashback|loan|prize|lottery|unlock|claim|job|kaam|kaama)\b|रिफंड|लोन|इनाम)/i, { shortOnly: true }),
  rule('malware-app', 70, /(?:challan|kyc|invit\w*|shaadi|wedding|bank|sbi|kisan|yojana|bill|rto|vahan|parivahan|loan|reward|update|aadhaa?r|support|electric\w*|meter|gas|courier|parcel|police|trade|trading|job|task|refund)[\w-]{0,60}\.apk\b/i),
  rule('malware-app', 45, /\b[\w-]{2,60}\.apk\b/i),
  rule('call-forwarding-scam', 75, /\*{1,2}\s*(?:21|401|61|62|67)\s*\*|\bcall\s+forward\w*\b[^!?]{0,60}(?:\bdial\b|\*)/i),
  rule('sextortion', 70, /\b(?:intimate|private|nudes?|naked|compromising|obscene|ashleel|deep\s*fake|screen\s*record\w*|recorded|video|photos?|mms)\b[^!?]{0,120}\b(?:leak\w*|viral|(?:share|send|bhej\w*|forward)[^!?.]{0,30}(?:friends|family|contacts?|relatives|everyone)|expose\w*)/i, { shortOnly: true }),
  rule('sextortion', 70, /(?:वीडियो|फोटो|तस्वीर|video)[^!?।]{0,120}(?:वायरल|लीक|viral|leak|रिश्तेदार|दोस्तों\s*को\s*भेज)/i, { shortOnly: true }),
  rule('sextortion', 65, /(?:\b(?:private|intimate|nude|obscene|ashleel)\s+(?:photos?|videos?|pictures?|pics?|clips?)\b|अश्लील|निजी\s*(?:वीडियो|फोटो)|\bdeep\s*fake|\bcompromising\b)[^!?]{0,140}(?:₹|\d\s*rupa|\bshare\b|\bgroup\b|\brs\.?\s*\d|\bpay(?:ment)?\b|\bcontacts?\b|\bupload\b|\bblast\b|\bdelete\b)/i, { needsAction: true, shortOnly: true }),
  rule('otp-theft', 65, /\b(?:whatsapp|verification|(?:6|six)[- ]?digit)\s+(?:verification\s+)?(?:code|otp)\b[^!?]{0,60}\b(?:bhej\w*|bata\w*|share|forward|send)\b/i),
  rule('otp-theft', 65, new RegExp(`\\botp\\b[^!?।\\n]{0,40}\\b${TELL}`, 'i')),
  rule('otp-theft', 65, new RegExp(`(?:otp|ओटीपी)[^!?।\\n]{0,40}${HI_TELL}`, 'i')),
  rule('otp-theft', 60, /\b(?:shar(?:e|ing)|tell|give|send|forward|provide)\b[^.!?\n]{0,30}\b(?:otp|verification\s+code|(?:6|six)[- ]digit\s+code)\b/i),
  rule('investment-scam', 45, /\bguaranteed?\s+(?:\w+\s+){0,2}(?:returns?|profits?)\b|\b(?:returns?|profit)\s+guaranteed?\b|\bpaisa?e?\s+double\b|\b\d+x\s+return\b/i),
  rule('investment-scam', 45, /\b(?:vip|premium|insider|secret)\b[^!?]{0,50}\b(?:telegram|whatsapp|stocks?|tips?|circuit|trading)\b|\b(?:upper|lower)[- ]circuit\b|(?:VIP|वीआईपी)[^!?]{0,40}(?:ग्रुप|टेलीग्राम)|अपर\s*सर्किट/i, { needsAction: true, shortOnly: true }),
  rule('job-scam', 45, /\bper\s+(?:task|review|like|rating|video)\b|\b(?:like|rate|review)\s+(?:youtube|google|our|hotel|product)\b[^!?]{0,60}(?:₹|\brs\b|\bearn|\bkama)|प्रति\s*(?:रिव्यू|review|टास्क|लाइक)/i, { needsAction: true, shortOnly: true }),
  rule('remote-access-scam', 50, /\b(?:any\s*desk|team\s*viewer|quick\s*support|rust\s*desk|screen\s*share)\b[^!?]{0,80}\b(?:install|download|kar\w*|refund|bank|kyc|verify|app)\b|\b(?:install|download)\b[^!?]{0,30}\b(?:any\s*desk|team\s*viewer|quick\s*support|rust\s*desk)\b/i),
];

// Clauses that tell the reader NOT to share a code, or that none is needed: "OTP kisi ke saath share na karein",
// "No OTP required", "किसी के साथ साझा न करें". "Nahi to" and "nahi kiya" are threats ("or else"), not advice.
const NO =
  "\\b(?:no|not|never|don'?t|won'?t|without|nahi|nahin|nahee|mat|na|naka|nako|vendam|kodukkaruthu|[a-z]*kandi|cheyyoddu|cheyyakoodadu)\\b(?!\\s*(?:to|toh|kiya|diya|kela|tar)\\b)|(?:^|\\s)(?:न|ना|नहीं|मत|नका)(?=\\s|$)(?!\\s*(?:तो|किया|दिया))";
const CODE = '(?:\\b(?:otp|pin|cvv|password|kyc)\\b|ओटीपी|पिन|पासवर्ड)';
const HAS_CODE = new RegExp(CODE, 'i');
const HAS_NO = new RegExp(NO, 'i');
const ADVICE = [
  /\b(?:do\s*n.?t|do not|never|will not|won.t)\s+(?:ever\s+)?(?:share|ask|disclose|tell|give|send|request)\b/i,
  /\bshare\s+(?:na|naa|mat|nahi|nahin)\b/i,
  /(?:साझा|शेयर|share)\s*(?:न|ना|नहीं|मत)(?=\s|$)/i,
];

/** Removes safety advice. Works piece by piece: one pattern over the whole text could be made to run for minutes. */
export function dropAdvice(text: string): string {
  return text
    .split(/(?<=[.!?।\n])/)
    .map((sentence) =>
      ADVICE.some((re) => re.test(sentence))
        ? ' '
        : sentence.split(/(?<=[;—])/).map((part) => (HAS_CODE.test(part) && HAS_NO.test(part) ? ' ' : part)).join(''),
    )
    .join('');
}

/** Marketing texts must say how to stop them; scams rarely do. */
export const OPT_OUT = /\bopt[- ]?out\b|\b(?:reply|sms|send|text)\s+stop\b|\bstop\s*(?:to|:)\s*\d*/i;

/** Sends the reader to a branch, warns about links, or says that all is done. Only trusted when there is no link to open. */
export const REASSURING =
  /\b(?:visit|nearest|home|najdee?ki|nazdee?ki)\b[^!?।\n]{0,40}\b(?:branch|store|office)\b|\bbranch\s+(?:visit|aa|ja|mein)\w*|(?:नजदीकी|निकटतम)[^!?।\n]{0,40}(?:शाखा|स्टोर|ब्रांच)|\bdo\s+not\s+click\b|\blinks?\s+par\s+click\s+(?:na|mat)\b|लिंक\s*पर\s*क्लिक\s*न|\bno\s+(?:further\s+)?action\s+(?:is\s+)?(?:needed|required)\b|\b(?:is|has\s+been)\s+(?:complete|successful|successfully)\w*|सफलतापूर्वक|\bnot\s+you\?|\bdebited\s+from\b/i;

export const INDIA_ACTION =
  /\b\d{5}[- ]?\d{5}\b|\b1800[- \d]{6,}|(?:^|[\s\w])@[a-z]{3,}\b|\bcall\s+kar\w*|\blink\s+(?:par|pe|var)\b|\binstall\b|\bdial\b|\bjoin\b|\bapply\b|लिंक|क्लिक|कॉल\s*कर|डाउनलोड|इंस्टॉल|संपर्क|जुड़ें|अप्लाई/i;
