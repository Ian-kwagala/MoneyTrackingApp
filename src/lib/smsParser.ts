import type { ParsedSms, SmsProvider } from '../types';
import { MONTHS_SHORT, pad2 } from './format';

/**
 * Money SMS parser.
 *
 * Understands typical MTN MoMo, Airtel Money and bank alert formats used across
 * Uganda, Zambia, Ghana, Rwanda, Kenya and Nigeria. It extracts the amount,
 * direction, fee, balance, counterparty, reference and date, and scores how
 * confident it is so the app can decide between auto-logging and review.
 */

// Regex patterns for finding money amounts, currency codes, balances, and fees in SMS text.
const CUR_PREFIX = String.raw`(?:(?:USh|UGX|KSh|KES|ZMW|GHS|RWF|NGN|TZS|USD|GH₵|₦)\s?|\bK(?=\s?\d)\s?)`;
const NUM = String.raw`(\d[\d,]*(?:\.\d{1,2})?)`;
const MONEY_RE = new RegExp(CUR_PREFIX + NUM, 'gi');
const MONEY_SUFFIX_RE = new RegExp(NUM + String.raw`\s?(USh|UGX|KSh|KES|ZMW|GHS|RWF|NGN|TZS|USD)`, 'i');
const CONTEXT_AMOUNT_RE = new RegExp(
  String.raw`(?:received|sent|paid|withdrawn|deposited|debited|credited|purchase|payment|transfer(?:red)?|amount|bought)\s+(?:of\s+|with\s+|for\s+)?` + NUM,
  'i',
);

const BALANCE_RES = [
  /(?:new|available|current|account|your)\s+balance(?:\s+is|\s+of|\s*:)?\s*:?\s*(?:USh|UGX|KSh|KES|ZMW|GHS|RWF|NGN|TZS|USD|GH₵|₦|K)?\s*(\d[\d,]*(?:\.\d{1,2})?)/i,
  /\bbal(?:ance)?\s*(?:is|:)?\s*(?:USh|UGX|KSh|KES|ZMW|GHS|RWF|NGN|TZS|USD|GH₵|₦|K)?\s*(\d[\d,]*(?:\.\d{1,2})?)/i,
];

const FEE_RES = [
  /\bfee\s*(?:is|of|:)?\s*(?:USh|UGX|KSh|KES|ZMW|GHS|RWF|NGN|TZS|USD|GH₵|₦|K)?\s*(\d[\d,]*(?:\.\d{1,2})?)/i,
  /\bcharge[sd]?\s*(?:is|of|:)?\s*(?:USh|UGX|KSh|KES|ZMW|GHS|RWF|NGN|TZS|USD|GH₵|₦|K)?\s*(\d[\d,]*(?:\.\d{1,2})?)/i,
];

// Words that signal money came INTO the user's account.
const IN_KEYWORDS: RegExp[] = [
  /\breceived\b/g,
  /\bcredited\b/g,
  /\bcredit of\b/g,
  /\bdeposited\b/g,
  /\bcash in\b/g,
  /\brefund(?:ed)?\b/g,
  /\breversal\b/g,
  /\bhas been credited\b/g,
  /\bwas credited\b/g,
  /\bpaid you\b/g,
  /\bpayment received\b/g,
  /\badded to your\b/g,
];

// Words that signal money went OUT of the user's account.
const OUT_KEYWORDS: RegExp[] = [
  /\bsent\b/g,
  /\bpaid\b/g,
  /\bpayment of\b/g,
  /\bwithdrawn\b/g,
  /\bwithdraw(?:al)?\b/g,
  /\bdebited\b/g,
  /\bpurchase\b/g,
  /\bbought\b/g,
  /\btransferred to\b/g,
  /\bcash out\b/g,
  /\bcharged\b/g,
  /\bdeducted\b/g,
  /\bhas been debited\b/g,
  /\bwas made on your card\b/g,
  /\bbill payment\b/g,
];

// Common bank names across East and West Africa used to identify bank alerts.
const BANK_NAMES =
  /bank|stanbic|centenary|dfcu|equity|absa|kcb|crdb|nmb|zanaco|barclays|standard chartered|ecobank|gtbank|access bank|uba|zenith|first bank|cooperative bank|postbank/i;

// Counts how many times any pattern in a list matches the given text.
function countMatches(text: string, patterns: RegExp[]): number {
  let total = 0;
  for (const re of patterns) {
    const m = text.match(re);
    if (m) total += m.length;
  }
  return total;
}

// Safely converts a numeric string (with optional commas) to a number.
export function toNumber(raw: string | undefined | null): number | undefined {
  if (!raw) return undefined;
  const n = parseFloat(raw.replace(/,/g, ''));
  return Number.isFinite(n) ? n : undefined;
}

// Runs several regex patterns in order and returns the first valid number found.
function matchFirst(res: RegExp[], text: string): number | undefined {
  for (const re of res) {
    const m = text.match(re);
    if (m) {
      const n = toNumber(m[1]);
      if (n !== undefined) return n;
    }
  }
  return undefined;
}

// Identifies whether the SMS came from MTN MoMo, Airtel Money, a bank, or an unknown sender.
export function detectProvider(text: string, sender?: string): SmsProvider {
  const from = (sender ?? '').toLowerCase();
  if (from.includes('mtn') || from.includes('momo')) return 'mtn';
  if (from.includes('airtel')) return 'airtel';
  if (from.includes('bank') || BANK_NAMES.test(from)) return 'bank';

  const t = text.toLowerCase();
  if (/mtn|momo/.test(t)) return 'mtn';
  if (/airtel/.test(t)) return 'airtel';
  if (BANK_NAMES.test(t) || /account\s*\d|a\/c|card ending|debited with|credited with/.test(t)) return 'bank';
  return 'unknown';
}

// Looks for a currency prefix or suffix in the SMS and normalizes it to a standard code.
export function detectCurrency(text: string): string | undefined {
  const m = text.match(MONEY_RE);
  MONEY_RE.lastIndex = 0;
  if (m && m.length > 0) {
    const token = m[0].toUpperCase();
    if (token.includes('USH') || token.includes('UGX')) return 'UGX';
    if (token.includes('KSH') || token.includes('KES')) return 'KES';
    if (token.includes('ZMW')) return 'ZMW';
    if (token.includes('GHS') || token.includes('GH₵')) return 'GHS';
    if (token.includes('RWF')) return 'RWF';
    if (token.includes('NGN') || token.includes('₦')) return 'NGN';
    if (token.includes('TZS')) return 'TZS';
    if (token.includes('USD')) return 'USD';
    if (/^K\s?\d/.test(token)) return 'ZMW';
  }
  const suffix = text.match(MONEY_SUFFIX_RE);
  if (suffix) {
    const token = suffix[2].toUpperCase();
    if (token === 'USH' || token === 'UGX') return 'UGX';
    if (token === 'KSH' || token === 'KES') return 'KES';
    return token;
  }
  return undefined;
}

// Decides if the message describes money coming in ("in"), going out ("out"), or neither (null).
export function detectDirection(text: string): 'in' | 'out' | null {
  const t = text.toLowerCase();
  const inScore = countMatches(t, IN_KEYWORDS);
  const outScore = countMatches(t, OUT_KEYWORDS);
  if (inScore === 0 && outScore === 0) return null;
  if (inScore > outScore) return 'in';
  if (outScore > inScore) return 'out';
  return /\breceived\b|\bcredited\b|\bdeposited\b/.test(t) ? 'in' : 'out';
}

// Removes balance and fee phrases first so we don't mistake them for the transaction amount.
function stripBalanceAndFee(text: string): string {
  return text
    .replace(/(?:new|available|current|account|your)\s+balance[\s\S]*?(?=\.|$)/gi, ' ')
    .replace(/\bbal(?:ance)?\s*(?:is|:)?\s*(?:USh|UGX|KSh|KES|ZMW|GHS|RWF|NGN|TZS|USD|GH₵|₦|K)?\s*\d[\d,]*(?:\.\d{1,2})?/gi, ' ')
    .replace(/\bfee\s*(?:is|of|:)?\s*(?:USh|UGX|KSh|KES|ZMW|GHS|RWF|NGN|TZS|USD|GH₵|₦|K)?\s*\d[\d,]*(?:\.\d{1,2})?/gi, ' ')
    .replace(/\bcharge[sd]?\s*(?:is|of|:)?\s*(?:USh|UGX|KSh|KES|ZMW|GHS|RWF|NGN|TZS|USD|GH₵|₦|K)?\s*\d[\d,]*(?:\.\d{1,2})?/gi, ' ');
}

// Extracts the main transaction amount from the SMS text.
export function extractAmount(text: string): number | undefined {
  const stripped = stripBalanceAndFee(text);
  MONEY_RE.lastIndex = 0;
  const withPrefix = MONEY_RE.exec(stripped);
  MONEY_RE.lastIndex = 0;
  if (withPrefix) {
    const n = toNumber(withPrefix[1]);
    if (n !== undefined && n > 0) return n;
  }
  const withSuffix = stripped.match(MONEY_SUFFIX_RE);
  if (withSuffix) {
    const n = toNumber(withSuffix[1]);
    if (n !== undefined && n > 0) return n;
  }
  const contextual = stripped.match(CONTEXT_AMOUNT_RE);
  if (contextual) {
    const n = toNumber(contextual[1]);
    if (n !== undefined && n > 0) return n;
  }
  return undefined;
}

// Regex patterns that look for a person, agent, or merchant name after "from", "to", "by", "at", or "for".
const NAME_WORD = String.raw`[A-Z][A-Za-z0-9&'\-]*`;
const COUNTERPARTY_RES = [
  new RegExp(String.raw`\b(?:from|to|by)\s+(${NAME_WORD}(?:\s+${NAME_WORD}){0,4})(?:\s*\(([^)]+)\))?`),
  new RegExp(String.raw`\b(?:at|for)\s+(${NAME_WORD}(?:\s+${NAME_WORD}){0,4})`),
];

// Pulls out the sender/recipient/merchant name if present in the SMS.
export function extractCounterparty(text: string): string | undefined {
  for (const re of COUNTERPARTY_RES) {
    const m = text.match(re);
    if (m && m[1]) {
      const name = m[1].replace(/[.,;:]+$/, '').trim();
      if (name.length >= 2) return name;
    }
  }
  return undefined;
}

// Pulls out a transaction ID, TID, or reference number from the SMS.
export function extractReference(text: string): string | undefined {
  const m = text.match(
    /(?:financial\s+transaction\s+id|transaction\s+id|trans(?:action)?\s*(?:id|no\.?)|tid|txn\s*(?:id|no\.?)?|ref(?:erence)?(?:\s*(?:no\.?|id))?|receipt\s*(?:no\.?)?)\s*[:#\-]?\s*([A-Za-z0-9][A-Za-z0-9.\-]{3,})/i,
  );
  if (!m) return undefined;
  return m[1].replace(/[.\-]+$/, '');
}

// Tries several common date and time formats found in mobile money and bank SMS messages.
export function parseSmsDate(text: string, now = new Date()): string | undefined {
  // 2026-12-22 10:15:22
  let m = text.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::\d{2})?/);
  if (m) {
    const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  m = text.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  // 22-Dec-2026 / 22 Dec 2026 10:15
  m = text.match(/(\d{1,2})[\s\-]([A-Za-z]{3,9})\.?[\s\-](\d{4})(?:[, ]+(\d{1,2}):(\d{2})(?:\s*([AP]M))?)?/i);
  if (m) {
    const monthIdx = MONTHS_SHORT.findIndex((mo) => m![2].toLowerCase().startsWith(mo.toLowerCase()));
    if (monthIdx >= 0) {
      let hour = m[4] ? parseInt(m[4], 10) : 9;
      const min = m[5] ? parseInt(m[5], 10) : 0;
      const ampm = m[6]?.toUpperCase();
      if (ampm === 'PM' && hour < 12) hour += 12;
      if (ampm === 'AM' && hour === 12) hour = 0;
      const d = new Date(+m[3], monthIdx, +m[1], hour, min);
      if (!Number.isNaN(d.getTime())) return d.toISOString();
    }
  }
  // 22/12/2026 or 22-12-26
  m = text.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(?:[, ]+(\d{1,2}):(\d{2})(?:\s*([AP]M))?)?/);
  if (m) {
    let first = parseInt(m[1], 10);
    let second = parseInt(m[2], 10);
    if (first <= 12 && second > 12) {
      const tmp = first;
      first = second;
      second = tmp;
    }
    let year = parseInt(m[3], 10);
    if (year < 100) year += 2000;
    let hour = m[4] ? parseInt(m[4], 10) : 9;
    const min = m[5] ? parseInt(m[5], 10) : 0;
    const ampm = m[6]?.toUpperCase();
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    const d = new Date(year, second - 1, first, hour, min);
    if (!Number.isNaN(d.getTime()) && second >= 1 && second <= 12 && first >= 1 && first <= 31) {
      return d.toISOString();
    }
  }
  // Time only: "at 10:15" -> today at that time
  m = text.match(/\b(?:at|time)\s+(\d{1,2}):(\d{2})(?:\s*([AP]M))?/i);
  if (m) {
    let hour = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    const ampm = m[3]?.toUpperCase();
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    if (hour < 24 && min < 60) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, min);
      return d.toISOString();
    }
  }
  return undefined;
}

// Picks a short readable title (such as "Bill payment" or "Received") for the parsed alert.
function actionLabel(text: string, direction: 'in' | 'out', provider: SmsProvider): string {
  const t = text.toLowerCase();
  if (direction === 'out' && /airtime|data bundle|voice bundle|internet bundle|\bbundle\b/.test(t)) return 'Airtime purchase';
  if (/withdraw/.test(t)) return 'Withdrawal';
  if (direction === 'in' && /deposit|\bcash in\b/.test(t)) return 'Deposit';
  if (/card ending|was made on your card|purchase of/.test(t)) return 'Card purchase';
  if (/umeme|yaka|nwsc|electricity|water bill|bill payment|\bbill\b|netflix|dstv|showmax/.test(t)) {
    return direction === 'in' ? 'Received' : 'Bill payment';
  }
  if (provider === 'bank') return direction === 'in' ? 'Bank credit' : 'Bank debit';
  if (direction === 'in') return /received/.test(t) ? 'Received' : 'Money in';
  if (/\bpaid\b/.test(t)) return 'Payment';
  return 'Transfer';
}

// Main parser function: reads a raw SMS message and returns structured fields plus a 0–100 confidence score,
// or null when the message does not look like a money transaction (for example a promo SMS).
export function parseMoneySms(raw: string, sender?: string, now = new Date()): ParsedSms | null {
  const text = raw.replace(/\s+/g, ' ').trim();
  if (text.length < 8) return null;

  const provider = detectProvider(text, sender);
  const currency = detectCurrency(text);
  const balance = matchFirst(BALANCE_RES, text);
  const fee = matchFirst(FEE_RES, text);
  const direction = detectDirection(text);
  const amount = extractAmount(text);

  if (amount === undefined || amount <= 0 || !direction) return null;

  const counterparty = extractCounterparty(text);
  const reference = extractReference(text);
  const date = parseSmsDate(text, now);
  const action = actionLabel(text, direction, provider);

  let confidence = 30 + 25; // amount + direction
  if (provider !== 'unknown') confidence += 20;
  if (balance !== undefined) confidence += 10;
  if (counterparty) confidence += 10;
  if (reference) confidence += 5;
  if (currency) confidence += 5;

  return {
    amount,
    direction,
    fee,
    balance,
    counterparty,
    reference,
    date,
    currency,
    provider,
    action,
    confidence: Math.min(100, confidence),
  };
}

// ---------- Sample alerts ----------

// Shape of a demo SMS message shown on the SMS Capture screen and tested in scripts/check.ts.
export interface SampleSms {
  id: string;
  label: string;
  sender: string;
  raw: string;
  icon: string;
  expected: 'in' | 'out' | 'none';
}

// Builds a list of realistic sample alerts using the current date so timestamps stay fresh.
function buildSamples(now: Date): SampleSms[] {
  const y = now.getFullYear();
  const mo = pad2(now.getMonth() + 1);
  const da = pad2(now.getDate());
  const iso = `${y}-${mo}-${da} ${pad2(now.getHours())}:${pad2(now.getMinutes())}:00`;
  const date = `${now.getDate()}-${MONTHS_SHORT[now.getMonth()]}-${y}`;
  const short = `${String(y).slice(2)}${mo}${da}`;
  const tid = String(1789000000 + now.getDate() * 137 + now.getHours() * 11);

  return [
    {
      id: 'sample_mtn_in',
      label: 'MTN received',
      sender: 'MTNMoMo',
      icon: 'arrow-down-circle',
      expected: 'in',
      raw: `You have received UGX 150,000 from SARAH NAMUKASA (256772345678) on ${iso}. Your new balance is UGX 1,434,500. Transaction ID: ${tid}. Financial Transaction Id: 992837461.`,
    },
    {
      id: 'sample_mtn_out',
      label: 'MTN sent',
      sender: 'MTNMoMo',
      icon: 'arrow-up-circle',
      expected: 'out',
      raw: `You have sent UGX 45,000 to PETER OKELLO (256701234567) on ${iso}. Fee: UGX 800. Your new balance is UGX 1,388,700. Transaction ID: ${tid}.`,
    },
    {
      id: 'sample_mtn_cashout',
      label: 'ATM withdrawal',
      sender: 'MTNMoMo',
      icon: 'cash-outline',
      expected: 'out',
      raw: `You have withdrawn UGX 100,000 from AGENT KAMPALA ROAD (256772000111) on ${iso}. Fee: UGX 1,500. Your new balance is UGX 1,287,200. Transaction ID: ${tid}.`,
    },
    {
      id: 'sample_mtn_airtime',
      label: 'Airtime',
      sender: 'MTNMoMo',
      icon: 'phone-portrait-outline',
      expected: 'out',
      raw: `You have bought airtime of UGX 10,000 for 256772345678. Your new balance is UGX 1,277,200. Transaction ID: ${tid}.`,
    },
    {
      id: 'sample_airtel_in',
      label: 'Airtel received',
      sender: 'AirtelMoney',
      icon: 'arrow-down-circle',
      expected: 'in',
      raw: `You have received UGX 80,000 from GRACE ATIM (0752987654). Your new balance is UGX 422,000. TID: MP${short}.1045.A88213.`,
    },
    {
      id: 'sample_airtel_out',
      label: 'Airtel payment',
      sender: 'AirtelMoney',
      icon: 'cart-outline',
      expected: 'out',
      raw: `You have sent UGX 32,000 to JAVA HOUSE KAMPALA (0752111222). Your new balance is UGX 390,000. Fee: UGX 500. TID: MP${short}.1310.B77120.`,
    },
    {
      id: 'sample_airtel_bill',
      label: 'Airtel bill',
      sender: 'AirtelMoney',
      icon: 'flash-outline',
      expected: 'out',
      raw: `You have paid UGX 50,000 to UMEME YAKA with Airtel Money. Your new balance is UGX 340,000. TID: MP${short}.1402.C55109.`,
    },
    {
      id: 'sample_bank_debit',
      label: 'Bank debit',
      sender: 'StanbicBank',
      icon: 'business-outline',
      expected: 'out',
      raw: `Dear Customer, your account 1234****5678 has been debited with UGX 45,000.00 on ${date} for NWSC WATER BILL. Available balance UGX 4,075,000.00. Ref: TXN88921.`,
    },
    {
      id: 'sample_bank_credit',
      label: 'Bank credit',
      sender: 'StanbicBank',
      icon: 'arrow-down-circle-outline',
      expected: 'in',
      raw: `Dear Customer, a credit of UGX 3,200,000.00 has been made to your account 1234****5678 on ${date}. Available balance: UGX 4,120,000.00. Ref: SAL${short}01.`,
    },
    {
      id: 'sample_bank_card',
      label: 'Card purchase',
      sender: 'StanbicBank',
      icon: 'card-outline',
      expected: 'out',
      raw: `Dear Customer, a purchase of UGX 62,500.00 was made on your card ending 4321 at CARREFOUR KAMPALA on ${date}. Available balance UGX 4,012,500.00. Ref: POS77213.`,
    },
    {
      id: 'sample_promo',
      label: 'Promo (ignored)',
      sender: 'MTN',
      icon: 'megaphone-outline',
      expected: 'none',
      raw: 'MTN: Double your data this festive season! Buy any 5GB bundle and get 5GB free. Dial *100# to enjoy. T&Cs apply.',
    },
  ];
}

// Returns the demo SMS samples ready to test in the app or CLI check script.
export function getSampleSms(now = new Date()): SampleSms[] {
  return buildSamples(now);
}
