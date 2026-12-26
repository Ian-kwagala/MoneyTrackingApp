// Defines all transaction categories, wallet types, icons, colors, and category guessing helpers.
import type { TxType, WalletKind } from '../types';

// Structure of a single expense or income category.
// keywords are used to auto-match SMS text and notes to a category.
export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  kind: 'expense' | 'income';
  keywords: string[];
}

// Built-in categories for money going out (including Savings and Other).
export const EXPENSE_CATEGORIES: Category[] = [
  {
    id: 'food',
    name: 'Food & Drink',
    icon: 'fast-food',
    color: '#F2994A',
    kind: 'expense',
    keywords: [
      'restaurant',
      'cafe',
      'food',
      'groceries',
      'grocery',
      'supermarket',
      'lunch',
      'dinner',
      'breakfast',
      'market',
      'butcher',
      'bakery',
      'coffee',
      'java',
      'chicken',
      'pizza',
      'carrefour',
      'shoppers',
      'rolex',
      'soda',
    ],
  },
  {
    id: 'transport',
    name: 'Transport',
    icon: 'car-sport',
    color: '#4A90E2',
    kind: 'expense',
    keywords: ['uber', 'safeboda', 'bolt', 'fuel', 'petrol', 'diesel', 'taxi', 'matatu', 'bus', 'parking', 'ride', 'transport', 'boda'],
  },
  {
    id: 'airtime',
    name: 'Airtime & Data',
    icon: 'phone-portrait',
    color: '#9B6BF2',
    kind: 'expense',
    keywords: ['airtime', 'data bundle', 'bundle', 'internet', 'voice', 'wifi', 'broadband', 'top-up', 'topup'],
  },
  {
    id: 'bills',
    name: 'Bills & Utilities',
    icon: 'flash',
    color: '#E2B33C',
    kind: 'expense',
    keywords: ['umeme', 'yaka', 'electricity', 'nwsc', 'utility', 'token', 'power', 'water', 'bill'],
  },
  {
    id: 'rent',
    name: 'Rent & Housing',
    icon: 'home',
    color: '#2D9CDB',
    kind: 'expense',
    keywords: ['rent', 'landlord', 'housing', 'apartment'],
  },
  {
    id: 'shopping',
    name: 'Shopping',
    icon: 'bag-handle',
    color: '#EB5757',
    kind: 'expense',
    keywords: ['shop', 'store', 'mall', 'clothes', 'shoes', 'jumia', 'shopping', 'boutique', 'owino', 'bata'],
  },
  {
    id: 'health',
    name: 'Health',
    icon: 'medkit',
    color: '#27AE60',
    kind: 'expense',
    keywords: ['pharmacy', 'clinic', 'hospital', 'doctor', 'medicine', 'lab', 'dental', 'health', 'surgery'],
  },
  {
    id: 'entertainment',
    name: 'Entertainment',
    icon: 'game-controller',
    color: '#BB6BD9',
    kind: 'expense',
    keywords: ['netflix', 'movie', 'cinema', 'spotify', 'game', 'bar', 'club', 'concert', 'dstv', 'showmax', 'party', 'karaoke'],
  },
  {
    id: 'education',
    name: 'Education',
    icon: 'school',
    color: '#56CCF2',
    kind: 'expense',
    keywords: ['school', 'fees', 'tuition', 'book', 'course', 'exam', 'university', 'academy'],
  },
  {
    id: 'family',
    name: 'Family & Friends',
    icon: 'people',
    color: '#E07A5F',
    kind: 'expense',
    keywords: ['mum', 'mom', 'dad', 'friend', 'family', 'sister', 'brother', 'uncle', 'aunt', 'sent to'],
  },
  {
    id: 'savings',
    name: 'Savings',
    icon: 'shield-checkmark',
    color: '#16A374',
    kind: 'expense',
    keywords: [],
  },
  {
    id: 'other',
    name: 'Other',
    icon: 'ellipsis-horizontal-circle',
    color: '#8A94A6',
    kind: 'expense',
    keywords: [],
  },
];

// Built-in categories for money coming in.
export const INCOME_CATEGORIES: Category[] = [
  {
    id: 'salary',
    name: 'Salary',
    icon: 'briefcase',
    color: '#16A374',
    kind: 'income',
    keywords: ['salary', 'payroll', 'wages', 'monthly pay'],
  },
  {
    id: 'business',
    name: 'Business',
    icon: 'storefront',
    color: '#2F80ED',
    kind: 'income',
    keywords: ['payment for', 'invoice', 'sales', 'business', 'client', 'order', 'stock', 'retainer', 'design', 'website'],
  },
  {
    id: 'gift',
    name: 'Gifts & Bonus',
    icon: 'gift',
    color: '#EB5757',
    kind: 'income',
    keywords: ['gift', 'bonus', 'present', 'allowance'],
  },
  {
    id: 'refund',
    name: 'Refunds',
    icon: 'return-down-back',
    color: '#9B6BF2',
    kind: 'income',
    keywords: ['refund', 'reversal', 'cashback', 'reimburse'],
  },
  {
    id: 'other_income',
    name: 'Other Income',
    icon: 'add-circle',
    color: '#0E9F6E',
    kind: 'income',
    keywords: [],
  },
];

// Combined list of all expense and income categories.
export const CATEGORIES: Category[] = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

// Fast lookup table from category id to category object.
export const CATEGORY_MAP: Record<string, Category> = CATEGORIES.reduce<Record<string, Category>>((acc, c) => {
  acc[c.id] = c;
  return acc;
}, {});

// Special category id used when moving money into a savings goal.
export const SAVINGS_CATEGORY_ID = 'savings';

// Safely returns a category by id, falling back to "Other" if it is missing.
export function getCategory(id: string | undefined): Category {
  if (id && CATEGORY_MAP[id]) return CATEGORY_MAP[id];
  return CATEGORY_MAP.other;
}

// Returns the list of categories that match a transaction type.
export function categoriesForType(type: TxType): Category[] {
  if (type === 'income') return INCOME_CATEGORIES;
  return EXPENSE_CATEGORIES;
}

/** Guess the best category id from free text (such as an SMS message, note, or merchant name). */
export function guessCategory(text: string, type: 'expense' | 'income'): string {
  const t = ` ${text.toLowerCase()} `;
  const pool = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  let best: { id: string; score: number } | null = null;
  for (const cat of pool) {
    let score = 0;
    // Longer matching keywords add more points so specific words win over short ones.
    for (const kw of cat.keywords) {
      if (t.includes(kw.toLowerCase())) score += kw.length;
    }
    if (score > 0 && (!best || score > best.score)) best = { id: cat.id, score };
  }
  if (best) return best.id;
  return type === 'income' ? 'other_income' : 'other';
}

// Display metadata for each wallet type (label, icon, brand color, and default name).
export interface WalletKindMeta {
  label: string;
  short: string;
  icon: string;
  color: string;
  defaultName: string;
}

// Lookup table describing every supported wallet kind.
export const WALLET_KINDS: Record<WalletKind, WalletKindMeta> = {
  mtn: { label: 'MTN Mobile Money', short: 'MTN MoMo', icon: 'phone-portrait', color: '#FFCB05', defaultName: 'MTN MoMo' },
  airtel: { label: 'Airtel Money', short: 'Airtel Money', icon: 'phone-portrait', color: '#E40000', defaultName: 'Airtel Money' },
  bank: { label: 'Bank account', short: 'Bank', icon: 'business', color: '#274690', defaultName: 'Bank Account' },
  cash: { label: 'Cash wallet', short: 'Cash', icon: 'cash', color: '#1E9E6A', defaultName: 'Cash' },
  card: { label: 'Debit / credit card', short: 'Card', icon: 'card', color: '#6B4EE6', defaultName: 'Card' },
  other: { label: 'Other wallet', short: 'Other', icon: 'wallet', color: '#64748B', defaultName: 'Wallet' },
};

// Order used when showing wallet type choices in the add/edit wallet form.
export const WALLET_KIND_ORDER: WalletKind[] = ['mtn', 'airtel', 'bank', 'cash', 'card', 'other'];

// Icon options offered when creating a savings goal.
export const GOAL_ICONS: string[] = [
  'shield-checkmark',
  'laptop',
  'airplane',
  'home',
  'car-sport',
  'school',
  'phone-portrait',
  'umbrella',
  'gift',
  'heart',
  'trophy',
  'rocket',
];

// Color options offered when creating a savings goal.
export const GOAL_COLORS: string[] = [
  '#0E9F6E',
  '#2F80ED',
  '#9B6BF2',
  '#EB5757',
  '#F2994A',
  '#2D9CDB',
  '#E2B33C',
  '#E07A5F',
];

// Icon options offered when creating or editing a recurring bill.
export const BILL_ICONS: string[] = [
  'home',
  'flash',
  'water',
  'wifi',
  'play-circle',
  'school',
  'tv',
  'medkit',
  'shield-checkmark',
  'phone-portrait',
  'car-sport',
  'receipt',
];
