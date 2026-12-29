// brands.ts — names phishing sites like to borrow
import { toUnicode } from 'punycode/punycode.es6.js';

const LONG = [
  'paypal', 'amazon', 'microsoft', 'google', 'facebook', 'instagram', 'whatsapp', 'telegram', 'netflix',
  'linkedin', 'spotify', 'youtube', 'dropbox', 'docusign', 'sharepoint', 'office365', 'outlook', 'onedrive',
  'coinbase', 'binance', 'metamask', 'trustwallet', 'blockchain', 'roblox', 'fortnite', 'wellsfargo',
  'bankofamerica', 'americanexpress', 'mastercard', 'santander', 'barclays', 'revolut', 'allegro', 'aliexpress',
  'walmart', 'shopee', 'aramex', 'icloud', 'wetransfer', 'onlinesbi', 'hdfcbank', 'icicibank', 'axisbank',
  'paytm', 'phonepe', 'flipkart', 'myntra', 'irctc', 'indiapost', 'aadhaar', 'uidai', 'incometax',
  'parivahan', 'echallan', 'digilocker', 'pmkisan', 'licindia', 'canarabank', 'bankofbaroda', 'indusind', 'zerodha',
  'upstox', 'angelone', 'bharatgas', 'hpgas', 'indane', 'mahadiscom', 'bescom',
];
// Short names are common inside ordinary words, so they must stand alone ("sbi-kyc", not "sbirro")
const SHORT = [
  'apple', 'visa', 'chase', 'citi', 'hsbc', 'dhl', 'fedex', 'usps', 'irs', 'ebay', 'steam', 'adobe', 'ledger',
  'trezor', 'bybit', 'sbi', 'hdfc', 'icici', 'rbi', 'lic', 'epfo', 'airtel', 'jio', 'kbc', 'pnb', 'kotak', 'groww', 'bsnl', 'npci', 'trai', 'sebi', 'meesho',
];
const ALL = [...LONG, ...SHORT];

// Names that are not written with just one capital at the start
const WRITTEN: Record<string, string> = {
  paypal: 'PayPal', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', youtube: 'YouTube', docusign: 'DocuSign', sharepoint: 'SharePoint',
  office365: 'Office 365', onedrive: 'OneDrive', metamask: 'MetaMask', trustwallet: 'Trust Wallet', blockchain: 'Blockchain.com',
  wellsfargo: 'Wells Fargo', bankofamerica: 'Bank of America', americanexpress: 'American Express', aliexpress: 'AliExpress',
  icloud: 'iCloud', wetransfer: 'WeTransfer', onlinesbi: 'SBI', hdfcbank: 'HDFC Bank', icicibank: 'ICICI Bank', axisbank: 'Axis Bank',
  phonepe: 'PhonePe', irctc: 'IRCTC', indiapost: 'India Post', uidai: 'UIDAI', incometax: 'Income Tax', echallan: 'eChallan',
  digilocker: 'DigiLocker', pmkisan: 'PM-KISAN', licindia: 'LIC', canarabank: 'Canara Bank', bankofbaroda: 'Bank of Baroda',
  indusind: 'IndusInd', angelone: 'Angel One', bharatgas: 'Bharatgas', hpgas: 'HP Gas', bescom: 'BESCOM',
  hsbc: 'HSBC', dhl: 'DHL', fedex: 'FedEx', usps: 'USPS', irs: 'IRS', ebay: 'eBay', sbi: 'SBI', hdfc: 'HDFC', icici: 'ICICI', rbi: 'RBI',
  lic: 'LIC', epfo: 'EPFO', kbc: 'KBC', pnb: 'PNB', bsnl: 'BSNL', npci: 'NPCI', trai: 'TRAI', sebi: 'SEBI',
};

/** A brand from this file the way people write it: "sbi" becomes "SBI". */
export const brandName = (brand: string): string => WRITTEN[brand] ?? brand[0]!.toUpperCase() + brand.slice(1);

const SWAPS: Array<[RegExp, string]> = [
  [/0/g, 'o'], [/1/g, 'l'], [/3/g, 'e'], [/4/g, 'a'], [/5/g, 's'], [/7/g, 't'], [/rn/g, 'm'], [/vv/g, 'w'],
];
// Cyrillic and Greek letters that look like Latin ones
const LOOKALIKE_LETTERS: Record<string, string> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', і: 'i', ј: 'j', ѕ: 's', һ: 'h', ԁ: 'd', ԛ: 'q', ԝ: 'w',
  ӏ: 'l', к: 'k', м: 'm', т: 't', в: 'b', н: 'h', α: 'a', ο: 'o', ρ: 'p', ν: 'v', ε: 'e', ι: 'i', κ: 'k', τ: 't',
  ı: 'i', ɡ: 'g', ḷ: 'l', ạ: 'a', ẹ: 'e', ọ: 'o',
};

/** Replaces letters that only look Latin, so "Nеw Mеssage" with Cyrillic е reads as "New Message". */
export function toLatin(text: string): string {
  return [...text].map((c) => LOOKALIKE_LETTERS[c] ?? c).join('');
}

function oneEditApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [ra, rb] = [a.slice(i), b.slice(i)];
  return (
    ra.slice(1) === rb.slice(1) || ra.slice(1) === rb || ra === rb.slice(1) ||
    (ra[0] === rb[1] && ra[1] === rb[0] && ra.slice(2) === rb.slice(2))
  );
}

/** The brand a hostname part imitates with swapped letters: "paypa1", "amaz0n", "pаypal" (Cyrillic а). */
export function lookalikeBrand(hostPart: string): string | null {
  const text = toUnicode(hostPart.toLowerCase());
  for (const token of text.split(/[-.]/)) {
    const latin = toLatin(token).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const plain = SWAPS.reduce((s, [from, to]) => s.replace(from, to), latin);
    const plainI = SWAPS.reduce((s, [from, to]) => s.replace(from, to), latin.replace(/1/g, 'i'));
    for (const brand of ALL) {
      if (token === brand) continue;
      if (plain === brand || plainI === brand) return brand;
      if (brand.length >= 5 && token !== plain && (plain.includes(brand) || plainI.includes(brand)) && !token.includes(brand)) return brand;
      if (brand.length >= 6 && token[0] === brand[0] && oneEditApart(token, brand)) return brand;
    }
  }
  return null;
}

/** The brand named in some text such as a hostname or path, or null. */
export function brandIn(text: string): string | null {
  const lower = text.toLowerCase();
  const words = lower.split(/[^a-z0-9]+/);
  return LONG.find((b) => lower.includes(b)) ?? SHORT.find((b) => words.includes(b)) ?? null;
}
