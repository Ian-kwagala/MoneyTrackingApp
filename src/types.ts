// Shared TypeScript types for the entire app.
// Defines the shape of wallets, transactions, budgets, goals, bills, SMS alerts, settings, and app state.

// Allowed categories of wallets, transactions, SMS providers, and theme modes.
export type WalletKind = 'mtn' | 'airtel' | 'bank' | 'cash' | 'card' | 'other';

export type TxType = 'expense' | 'income' | 'transfer';

export type TxSource = 'manual' | 'sms' | 'bill' | 'goal' | 'seed';

export type SmsProvider = 'mtn' | 'airtel' | 'bank' | 'unknown';

export type SmsStatus = 'pending' | 'added' | 'dismissed' | 'unrecognized';

export type ThemeMode = 'system' | 'light' | 'dark';

// A money account the user tracks (for example MTN MoMo, bank, or cash).
export interface Wallet {
  id: string;
  name: string;
  kind: WalletKind;
  balance: number;
  number?: string;
  color: string;
  icon: string;
  createdAt: string;
}

// A single expense, income, or wallet-to-wallet transfer record.
export interface Transaction {
  id: string;
  type: TxType;
  amount: number;
  fee?: number;
  walletId: string;
  toWalletId?: string;
  categoryId: string;
  note?: string;
  date: string;
  createdAt: string;
  goalId?: string;
  billId?: string;
  smsId?: string;
  source?: TxSource;
}

// A monthly spending limit linked to one expense category.
export interface Budget {
  id: string;
  categoryId: string;
  limit: number;
}

// One deposit made toward a savings goal.
export interface GoalContribution {
  id: string;
  amount: number;
  date: string;
  walletId?: string;
  txId?: string;
}

// A savings target the user puts money toward over time.
export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
  deadline?: string;
  color: string;
  icon: string;
  createdAt: string;
  contributions: GoalContribution[];
}

// A recurring monthly bill (such as rent, power, or water).
// paidMonths stores keys like "2026-12" for months already marked as paid.
export interface Bill {
  id: string;
  name: string;
  amount: number;
  dueDay: number;
  categoryId: string;
  walletId?: string;
  icon: string;
  color: string;
  paidMonths: string[];
  createdAt: string;
}

// Structured data extracted from a mobile money or bank SMS message.
export interface ParsedSms {
  amount: number;
  direction: 'in' | 'out';
  fee?: number;
  balance?: number;
  counterparty?: string;
  reference?: string;
  date?: string;
  currency?: string;
  provider: SmsProvider;
  action: string;
  confidence: number;
}

// An incoming or pasted SMS alert along with its parsed result and review status.
export interface SmsAlert {
  id: string;
  raw: string;
  sender: string;
  receivedAt: string;
  provider: SmsProvider;
  parsed: ParsedSms | null;
  status: SmsStatus;
  txId?: string;
  auto: boolean;
  walletId?: string;
  categoryId?: string;
}

// User preferences saved on the device.
export interface Settings {
  name: string;
  currency: string;
  autoCapture: boolean;
  themeMode: ThemeMode;
  onboarded: boolean;
}

// Root state object persisted to AsyncStorage.
export interface AppState {
  version: number;
  wallets: Wallet[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: Goal[];
  bills: Bill[];
  smsAlerts: SmsAlert[];
  settings: Settings;
}

// Fields required when creating or updating a transaction (id and createdAt are generated automatically).
export interface TransactionInput {
  type: TxType;
  amount: number;
  fee?: number;
  walletId: string;
  toWalletId?: string;
  categoryId: string;
  note?: string;
  date: string;
  goalId?: string;
  billId?: string;
  smsId?: string;
  source?: TxSource;
}
