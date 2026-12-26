// Formatting and date helper utilities.
// Handles currencies, readable numbers, keypad amount parsing, date math, friendly labels, and unique IDs.

// Metadata describing each supported currency and how many decimal places it uses.
export interface CurrencyInfo {
  code: string;
  name: string;
  decimals: number;
}

// Supported African and international currencies.
export const CURRENCIES: Record<string, CurrencyInfo> = {
  UGX: { code: 'UGX', name: 'Ugandan Shilling', decimals: 0 },
  KES: { code: 'KES', name: 'Kenyan Shilling', decimals: 0 },
  TZS: { code: 'TZS', name: 'Tanzanian Shilling', decimals: 0 },
  ZMW: { code: 'ZMW', name: 'Zambian Kwacha', decimals: 2 },
  GHS: { code: 'GHS', name: 'Ghanaian Cedi', decimals: 2 },
  RWF: { code: 'RWF', name: 'Rwandan Franc', decimals: 0 },
  NGN: { code: 'NGN', name: 'Nigerian Naira', decimals: 2 },
  USD: { code: 'USD', name: 'US Dollar', decimals: 2 },
};

// List of currency codes shown in Settings.
export const CURRENCY_CODES = Object.keys(CURRENCIES);

// Returns the number of decimal places for a currency code (defaults to 0).
export function currencyDecimals(currency: string): number {
  return CURRENCIES[currency]?.decimals ?? 0;
}

// Adds commas for thousands separators and fixes the number of decimal places.
export function formatNumber(value: number, decimals = 0): string {
  const negative = value < 0;
  const fixed = Math.abs(value).toFixed(Math.max(0, decimals));
  const [intPart, decPart] = fixed.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${grouped}${decPart ? '.' + decPart : ''}`;
}

// Removes trailing zeros after a decimal point (for example "1.20" becomes "1.2").
function trimZeros(s: string): string {
  return s.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}

/** Formats large numbers in a short form without a currency code (for example 1.2M or 450K). */
export function formatCompactNumber(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${trimZeros((abs / 1_000_000_000).toFixed(2))}B`;
  if (abs >= 1_000_000) return `${sign}${trimZeros((abs / 1_000_000).toFixed(2))}M`;
  if (abs >= 1_000) return `${sign}${trimZeros((abs / 1_000).toFixed(1))}K`;
  return `${sign}${Math.round(abs)}`;
}

// Formats a money value with its currency code, optional +/- sign, and optional compact form.
export function formatMoney(
  amount: number,
  currency = 'UGX',
  opts: { compact?: boolean; decimals?: number; signed?: boolean } = {},
): string {
  const decimals = opts.decimals ?? currencyDecimals(currency);
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : opts.signed && amount > 0 ? '+' : '';
  if (opts.compact && abs >= 100_000) {
    return `${sign}${currency} ${formatCompactNumber(abs)}`;
  }
  return `${sign}${currency} ${formatNumber(abs, decimals)}`;
}

/** Formats a raw text input string with commas (without a currency code) for inputs and keypads. */
export function formatAmountInput(raw: string, currency = 'UGX'): string {
  if (!raw) return '';
  const decimals = currencyDecimals(currency);
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const [intRaw, ...rest] = cleaned.split('.');
  const intPart = (intRaw || '0').replace(/^0+(?=\d)/, '');
  const grouped = (intPart || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (decimals === 0) return grouped;
  const decPart = rest.join('').slice(0, decimals);
  return rest.length > 0 ? `${grouped}.${decPart}` : grouped;
}

/** Turns a formatted amount string into a valid number (returns 0 if invalid). */
export function parseAmount(raw: string): number {
  const n = parseFloat(raw.replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
}

// Cleans user-typed amount text: strips invalid characters, extra dots, leading zeros, and respects currency decimals.
export function sanitizeAmountInput(text: string, currency = 'UGX'): string {
  const decimals = currencyDecimals(currency);
  let cleaned = text.replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot >= 0) {
    const intPart = cleaned.slice(0, firstDot);
    const decPart = cleaned.slice(firstDot + 1).replace(/\./g, '');
    cleaned = decimals > 0 ? `${intPart}.${decPart.slice(0, decimals)}` : intPart;
  }
  cleaned = cleaned.replace(/^0+(?=\d)/, '');
  if (cleaned.length > 12) cleaned = cleaned.slice(0, 12);
  return cleaned;
}

// ---------- Dates ----------

// Month and weekday name lists used for headers, charts, and pickers.
export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEKDAYS_MINI = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// Pads single-digit numbers with a leading zero (for example 4 becomes "04").
export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

// Returns a copy of the date set to midnight (00:00:00.000).
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

// Returns a copy of the date set to the last millisecond of the day (23:59:59.999).
export function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

// Adds or subtracts whole days without modifying the original Date object.
export function addDays(d: Date, n: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);
  return copy;
}

// Adds or subtracts months while clamping the day so dates like Jan 31 don't overflow into March.
export function addMonths(d: Date, n: number): Date {
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1, d.getHours(), d.getMinutes());
  target.setDate(Math.min(d.getDate(), daysInMonth(target)));
  return target;
}

// Returns the first day of the month.
export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

// Returns the last millisecond of the month.
export function endOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}

// Returns how many days are in the given date's month.
export function daysInMonth(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

/** Returns the Monday starting the week that contains the given date. */
export function startOfWeek(d: Date): Date {
  const s = startOfDay(d);
  const day = (s.getDay() + 6) % 7;
  return addDays(s, -day);
}

// Formats a Date as "YYYY-MM-DD".
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

// Parses a "YYYY-MM-DD" string into a local Date object.
export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map((n) => parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1);
}

// Builds a month key string like "2026-12" from a Date or ISO date string.
export function monthKey(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

// Builds a month key string like "2026-12" directly from a Date.
export function monthKeyOf(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

// Converts a month key like "2026-12" into a Date pointing to the 1st of that month.
export function monthKeyToDate(key: string): Date {
  const [y, m] = key.split('-').map((n) => parseInt(n, 10));
  return new Date(y, (m || 1) - 1, 1);
}

// Formats a month key as "December 2026" (or "Dec 2026" when short is true).
export function monthLabel(key: string, short = false): string {
  const d = monthKeyToDate(key);
  return `${short ? MONTHS_SHORT[d.getMonth()] : MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

// Checks whether two dates fall on the exact same calendar day.
export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
}

// Checks whether two dates fall in the same month and year.
export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

// Counts whole calendar days from date `a` to date `b` (positive if `b` is later).
export function daysBetween(a: Date, b: Date): number {
  const ms = startOfDay(b).getTime() - startOfDay(a).getTime();
  return Math.round(ms / 86_400_000);
}

// Formats the time of an ISO timestamp as 24-hour "HH:MM".
export function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// Formats a date as "22 Dec".
export function formatDayShort(d: Date): string {
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

// Formats a date as "Tue, 22 December 2026".
export function formatFullDate(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

// Formats a date as "22 December 2026".
export function formatDateLong(d: Date): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Friendly date label: "Today", "Yesterday", "Tomorrow", or "Mon, 22 Dec" (with year if different). */
export function dateLabel(input: string | Date, now = new Date()): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  const diff = daysBetween(d, now);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff === -1) return 'Tomorrow';
  const base = `${WEEKDAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

// Returns a short countdown phrase for bill due dates (for example "in 3 days" or "2 days ago").
export function relativeDueLabel(target: Date, now = new Date()): string {
  const diff = daysBetween(now, target);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1) return `in ${diff} days`;
  return `${Math.abs(diff)} days ago`;
}

// Returns a time-of-day greeting for the dashboard header.
export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// Extracts 1 or 2 uppercase initials from a person's name for the avatar circle.
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Returns the user's first name (or "there" if blank).
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || 'there';
}

// Generates a lightweight unique ID using a prefix, current timestamp, and random characters.
export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
