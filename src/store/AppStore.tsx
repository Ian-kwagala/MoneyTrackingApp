// Global state store for the whole app (wallets, transactions, budgets, goals, bills, SMS alerts, settings).
// Uses React Context + useReducer and automatically saves/loads state from AsyncStorage.
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  AppState,
  Bill,
  Budget,
  Goal,
  GoalContribution,
  ParsedSms,
  Settings,
  SmsAlert,
  SmsProvider,
  SmsStatus,
  Transaction,
  TransactionInput,
  Wallet,
  WalletKind,
} from '../types';
import { WALLET_KINDS, guessCategory } from '../lib/categories';
import { makeId, monthKeyOf } from '../lib/format';
import { createEmptyState, createSeedState } from '../lib/seed';
import { parseMoneySms } from '../lib/smsParser';

// AsyncStorage key used to save and reload the user's data on this device.
const STORAGE_KEY = '@pesa/state/v1';

// ---------- Pure helpers ----------

// Adds (sign = 1) or undoes (sign = -1) a transaction's effect on wallet balances.
function applyTxToWallets(wallets: Wallet[], tx: Transaction, sign: 1 | -1): Wallet[] {
  const total = tx.amount + (tx.fee ?? 0);
  return wallets.map((w) => {
    let delta = 0;
    if (tx.type === 'income') {
      if (w.id === tx.walletId) delta = tx.amount;
    } else if (tx.type === 'expense') {
      if (w.id === tx.walletId) delta = -total;
    } else {
      // Use -= and += so even a transfer to the same wallet stays mathematically correct.
      if (w.id === tx.walletId) delta -= total;
      if (w.id === tx.toWalletId) delta += tx.amount;
    }
    return delta === 0 ? w : { ...w, balance: w.balance + sign * delta };
  });
}

// Adds or subtracts an amount from a goal's saved total without letting it drop below zero.
function adjustGoalSaved(goals: Goal[], goalId: string | undefined, delta: number): Goal[] {
  if (!goalId || delta === 0) return goals;
  return goals.map((g) => (g.id === goalId ? { ...g, saved: Math.max(0, g.saved + delta) } : g));
}

// Marks a bill as paid for the given month key (for example "2026-12").
function addMonthToBill(bills: Bill[], billId: string | undefined, month: string): Bill[] {
  if (!billId) return bills;
  return bills.map((b) =>
    b.id === billId && !b.paidMonths.includes(month) ? { ...b, paidMonths: [...b.paidMonths, month] } : b,
  );
}

// Removes a month key from a bill's paid list (used when a bill payment is undone or deleted).
function removeMonthFromBill(bills: Bill[], billId: string | undefined, month: string): Bill[] {
  if (!billId) return bills;
  return bills.map((b) =>
    b.id === billId ? { ...b, paidMonths: b.paidMonths.filter((m) => m !== month) } : b,
  );
}

// Picks the best matching wallet id for a detected SMS provider (MTN, Airtel, or bank/card).
function matchWalletForProvider(wallets: Wallet[], provider: SmsProvider, raw: string): string | undefined {
  if (provider === 'unknown') return undefined;
  const kinds: WalletKind[] = provider === 'bank' ? ['bank', 'card'] : [provider];
  const candidates = wallets.filter((w) => kinds.includes(w.kind));
  if (candidates.length === 0) return undefined;
  if (candidates.length === 1) return candidates[0].id;
  // When multiple wallets share the same type, match the last 3–4 digits inside the SMS text.
  const digitsOnly = raw.replace(/\D/g, '');
  const hit = candidates.find((w) => {
    const last4 = (w.number ?? '').replace(/\D/g, '').slice(-4);
    return last4.length >= 3 && digitsOnly.includes(last4);
  });
  if (hit) return hit.id;
  return candidates[0].id;
}

// Uses the date inside the SMS if it is valid and within the last 14 days; otherwise uses `fallback`.
function smsTxDate(parsed: ParsedSms, fallback: Date): string {
  if (parsed.date) {
    const d = new Date(parsed.date);
    const diff = fallback.getTime() - d.getTime();
    if (!Number.isNaN(d.getTime()) && diff >= 0 && diff < 1000 * 60 * 60 * 24 * 14) return d.toISOString();
  }
  return fallback.toISOString();
}

// Builds a new Transaction record from a parsed SMS alert.
function buildSmsTx(
  parsed: ParsedSms,
  alertId: string,
  walletId: string,
  categoryId: string,
  dateIso: string,
): Transaction {
  return {
    id: makeId('tx'),
    type: parsed.direction === 'in' ? 'income' : 'expense',
    amount: parsed.amount,
    fee: parsed.fee,
    walletId,
    categoryId,
    note: parsed.counterparty ?? parsed.action,
    date: dateIso,
    createdAt: new Date().toISOString(),
    smsId: alertId,
    source: 'sms',
  };
}

// ---------- Reducer ----------

// All state update actions supported by the app reducer.
type Action =
  | { type: 'HYDRATE'; state: AppState }
  | { type: 'ADD_TX'; tx: Transaction }
  | { type: 'UPDATE_TX'; tx: Transaction; prev: Transaction }
  | { type: 'DELETE_TX'; tx: Transaction }
  | { type: 'ADD_WALLET'; wallet: Wallet }
  | { type: 'UPDATE_WALLET'; id: string; patch: Partial<Wallet> }
  | { type: 'DELETE_WALLET'; id: string }
  | { type: 'SET_BUDGET'; budget: Budget }
  | { type: 'REMOVE_BUDGET'; id: string }
  | { type: 'ADD_GOAL'; goal: Goal }
  | { type: 'CONTRIBUTE_GOAL'; tx: Transaction; contribution: GoalContribution }
  | { type: 'DELETE_GOAL'; id: string }
  | { type: 'ADD_BILL'; bill: Bill }
  | { type: 'UPDATE_BILL'; id: string; patch: Partial<Bill> }
  | { type: 'DELETE_BILL'; id: string }
  | { type: 'PAY_BILL'; billId: string; month: string; tx: Transaction }
  | { type: 'UNPAY_BILL'; billId: string; month: string; txId?: string }
  | { type: 'INGEST_SMS'; alert: SmsAlert; tx?: Transaction }
  | {
      type: 'CONFIRM_SMS';
      alertId: string;
      tx: Transaction;
      walletId: string;
      categoryId: string;
      syncBalance?: number;
    }
  | { type: 'SET_SMS_STATUS'; alertId: string; status: SmsStatus }
  | { type: 'MARK_SMS_ADDED'; alertId: string; txId: string; walletId: string; categoryId: string }
  | { type: 'DELETE_SMS'; alertId: string }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<Settings> }
  | { type: 'SET_BALANCE'; walletId: string; balance: number }
  | { type: 'RESET'; state: AppState };

// Single pure reducer function that returns the next AppState for every action.
function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'HYDRATE':
    case 'RESET':
      return action.state;

    case 'ADD_TX': {
      const tx = action.tx;
      let goals = adjustGoalSaved(state.goals, tx.goalId, tx.amount);
      if (tx.goalId) {
        goals = goals.map((g) =>
          g.id === tx.goalId && !g.contributions.some((c) => c.txId === tx.id)
            ? {
                ...g,
                contributions: [
                  ...g.contributions,
                  { id: makeId('gc'), amount: tx.amount, date: tx.date, walletId: tx.walletId, txId: tx.id },
                ],
              }
            : g,
        );
      }
      return {
        ...state,
        wallets: applyTxToWallets(state.wallets, tx, 1),
        transactions: [tx, ...state.transactions],
        goals,
        bills: addMonthToBill(state.bills, tx.billId, monthKeyOf(new Date(tx.date))),
      };
    }

    case 'UPDATE_TX': {
      const { tx, prev } = action;
      let wallets = applyTxToWallets(state.wallets, prev, -1);
      wallets = applyTxToWallets(wallets, tx, 1);
      let goals = adjustGoalSaved(state.goals, prev.goalId, -prev.amount);
      goals = adjustGoalSaved(goals, tx.goalId, tx.amount);
      goals = goals.map((g) => ({
        ...g,
        contributions: g.contributions.map((c) =>
          c.txId === prev.id ? { ...c, amount: tx.amount, date: tx.date, walletId: tx.walletId } : c,
        ),
      }));
      let bills = removeMonthFromBill(state.bills, prev.billId, monthKeyOf(new Date(prev.date)));
      bills = addMonthToBill(bills, tx.billId, monthKeyOf(new Date(tx.date)));
      return {
        ...state,
        wallets,
        goals,
        bills,
        transactions: state.transactions.map((t) => (t.id === tx.id ? tx : t)),
      };
    }

    case 'DELETE_TX': {
      const tx = action.tx;
      let goals = adjustGoalSaved(state.goals, tx.goalId, -tx.amount);
      goals = goals.map((g) => ({ ...g, contributions: g.contributions.filter((c) => c.txId !== tx.id) }));
      const bills = removeMonthFromBill(state.bills, tx.billId, monthKeyOf(new Date(tx.date)));
      return {
        ...state,
        wallets: applyTxToWallets(state.wallets, tx, -1),
        transactions: state.transactions.filter((t) => t.id !== tx.id),
        goals,
        bills,
        smsAlerts: state.smsAlerts.map((a) => (a.txId === tx.id ? { ...a, txId: undefined } : a)),
      };
    }

    case 'ADD_WALLET':
      return { ...state, wallets: [...state.wallets, action.wallet] };

    case 'UPDATE_WALLET':
      return {
        ...state,
        wallets: state.wallets.map((w) => (w.id === action.id ? { ...w, ...action.patch } : w)),
      };

    case 'DELETE_WALLET':
      return { ...state, wallets: state.wallets.filter((w) => w.id !== action.id) };

    case 'SET_BUDGET': {
      const exists = state.budgets.some((b) => b.id === action.budget.id);
      return {
        ...state,
        budgets: exists
          ? state.budgets.map((b) => (b.id === action.budget.id ? action.budget : b))
          : [...state.budgets, action.budget],
      };
    }

    case 'REMOVE_BUDGET':
      return { ...state, budgets: state.budgets.filter((b) => b.id !== action.id) };

    case 'ADD_GOAL':
      return { ...state, goals: [...state.goals, action.goal] };

    case 'CONTRIBUTE_GOAL': {
      const { tx, contribution } = action;
      return {
        ...state,
        wallets: applyTxToWallets(state.wallets, tx, 1),
        transactions: [tx, ...state.transactions],
        goals: state.goals.map((g) =>
          g.id === tx.goalId
            ? { ...g, saved: g.saved + tx.amount, contributions: [...g.contributions, contribution] }
            : g,
        ),
      };
    }

    case 'DELETE_GOAL':
      return {
        ...state,
        goals: state.goals.filter((g) => g.id !== action.id),
        transactions: state.transactions.map((t) => (t.goalId === action.id ? { ...t, goalId: undefined } : t)),
      };

    case 'ADD_BILL':
      return { ...state, bills: [...state.bills, action.bill] };

    case 'UPDATE_BILL':
      return {
        ...state,
        bills: state.bills.map((b) => (b.id === action.id ? { ...b, ...action.patch } : b)),
      };

    case 'DELETE_BILL':
      return {
        ...state,
        bills: state.bills.filter((b) => b.id !== action.id),
        transactions: state.transactions.map((t) => (t.billId === action.id ? { ...t, billId: undefined } : t)),
      };

    case 'PAY_BILL': {
      const { billId, month, tx } = action;
      return {
        ...state,
        wallets: applyTxToWallets(state.wallets, tx, 1),
        transactions: [tx, ...state.transactions],
        bills: state.bills.map((b) =>
          b.id === billId && !b.paidMonths.includes(month) ? { ...b, paidMonths: [...b.paidMonths, month] } : b,
        ),
      };
    }

    case 'UNPAY_BILL': {
      const { billId, month, txId } = action;
      const tx = txId ? state.transactions.find((t) => t.id === txId) : undefined;
      return {
        ...state,
        wallets: tx ? applyTxToWallets(state.wallets, tx, -1) : state.wallets,
        transactions: tx ? state.transactions.filter((t) => t.id !== tx.id) : state.transactions,
        bills: state.bills.map((b) =>
          b.id === billId ? { ...b, paidMonths: b.paidMonths.filter((m) => m !== month) } : b,
        ),
      };
    }

    case 'INGEST_SMS': {
      const { alert, tx } = action;
      return {
        ...state,
        smsAlerts: [alert, ...state.smsAlerts],
        transactions: tx ? [tx, ...state.transactions] : state.transactions,
        wallets: tx ? applyTxToWallets(state.wallets, tx, 1) : state.wallets,
      };
    }

    case 'CONFIRM_SMS': {
      const { alertId, tx, walletId, categoryId, syncBalance } = action;
      let wallets = applyTxToWallets(state.wallets, tx, 1);
      if (syncBalance !== undefined) {
        wallets = wallets.map((w) => (w.id === walletId ? { ...w, balance: syncBalance } : w));
      }
      return {
        ...state,
        wallets,
        transactions: [tx, ...state.transactions],
        smsAlerts: state.smsAlerts.map((a) =>
          a.id === alertId ? { ...a, status: 'added', txId: tx.id, walletId, categoryId, auto: false } : a,
        ),
      };
    }

    case 'SET_SMS_STATUS':
      return {
        ...state,
        smsAlerts: state.smsAlerts.map((a) => (a.id === action.alertId ? { ...a, status: action.status } : a)),
      };

    case 'MARK_SMS_ADDED':
      return {
        ...state,
        smsAlerts: state.smsAlerts.map((a) =>
          a.id === action.alertId
            ? { ...a, status: 'added', txId: action.txId, walletId: action.walletId, categoryId: action.categoryId, auto: false }
            : a,
        ),
      };

    case 'DELETE_SMS':
      return { ...state, smsAlerts: state.smsAlerts.filter((a) => a.id !== action.alertId) };

    case 'UPDATE_SETTINGS':
      return { ...state, settings: { ...state.settings, ...action.patch } };

    case 'SET_BALANCE':
      return {
        ...state,
        wallets: state.wallets.map((w) => (w.id === action.walletId ? { ...w, balance: action.balance } : w)),
      };

    default:
      return state;
  }
}

// ---------- Context ----------

// Result returned after parsing and storing an incoming/pasted SMS alert.
export interface SmsIngestResult {
  alert: SmsAlert;
  autoAdded: boolean;
  pending: boolean;
  unrecognized: boolean;
}

// Public state and action functions exposed to screens via useApp().
export interface AppContextValue {
  state: AppState;
  ready: boolean;
  addTransaction: (input: TransactionInput) => Transaction;
  updateTransaction: (id: string, input: TransactionInput) => void;
  deleteTransaction: (id: string) => void;
  addWallet: (input: { name: string; kind: WalletKind; balance: number; number?: string }) => Wallet;
  updateWallet: (id: string, patch: Partial<Pick<Wallet, 'name' | 'kind' | 'number' | 'color' | 'icon'>>) => void;
  deleteWallet: (id: string) => void;
  setWalletBalance: (walletId: string, balance: number) => void;
  setBudget: (categoryId: string, limit: number) => void;
  removeBudget: (id: string) => void;
  addGoal: (input: { name: string; target: number; deadline?: string; color: string; icon: string }) => Goal;
  contributeToGoal: (goalId: string, amount: number, walletId: string) => Transaction | null;
  deleteGoal: (id: string) => void;
  addBill: (input: {
    name: string;
    amount: number;
    dueDay: number;
    categoryId: string;
    walletId: string;
    icon: string;
    color: string;
  }) => Bill;
  updateBill: (id: string, patch: Partial<Omit<Bill, 'id' | 'paidMonths' | 'createdAt'>>) => void;
  deleteBill: (id: string) => void;
  payBill: (billId: string, walletId?: string, amount?: number) => Transaction | null;
  unpayBill: (billId: string) => void;
  ingestSms: (raw: string, sender?: string) => SmsIngestResult;
  confirmSms: (
    alertId: string,
    opts: { walletId?: string; categoryId?: string; syncBalance?: boolean },
  ) => Transaction | null;
  dismissSms: (alertId: string) => void;
  markSmsAdded: (alertId: string, txId: string, walletId: string, categoryId: string) => void;
  deleteSmsAlert: (alertId: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  resetDemo: () => void;
  startFresh: () => void;
}

// React context holding the store value (null if used outside AppProvider).
const AppContext = createContext<AppContextValue | null>(null);

// Root provider component that manages state, loads/saves AsyncStorage, and exposes action helpers.
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => createSeedState());
  const [ready, setReady] = useState(false);
  // Keep a ref to the latest state so callbacks can read current values without stale closures.
  const stateRef = useRef(state);
  stateRef.current = state;

  // Load saved app data from AsyncStorage once on startup.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && raw) {
          const parsed = JSON.parse(raw) as Partial<AppState>;
          if (parsed && Array.isArray(parsed.wallets) && Array.isArray(parsed.transactions) && parsed.settings) {
            const defaults = createSeedState();
            const hydrated: AppState = {
              version: 1,
              wallets: parsed.wallets,
              transactions: parsed.transactions,
              budgets: parsed.budgets ?? [],
              goals: (parsed.goals ?? []).map((g) => ({ ...g, contributions: g.contributions ?? [] })),
              bills: (parsed.bills ?? []).map((b) => ({ ...b, paidMonths: b.paidMonths ?? [] })),
              smsAlerts: parsed.smsAlerts ?? [],
              settings: { ...defaults.settings, ...parsed.settings },
            };
            dispatch({ type: 'HYDRATE', state: hydrated });
          }
        }
      } catch (err) {
        console.warn('[pesa] Could not load saved data', err);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist every state change to AsyncStorage after initial hydration completes.
  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch((err) => {
      console.warn('[pesa] Could not save data', err);
    });
  }, [state, ready]);

  // ---------- Transaction actions ----------
  const addTransaction = useCallback((input: TransactionInput): Transaction => {
    const tx: Transaction = {
      ...input,
      id: makeId('tx'),
      createdAt: new Date().toISOString(),
    };
    dispatch({ type: 'ADD_TX', tx });
    return tx;
  }, []);

  const updateTransaction = useCallback((id: string, input: TransactionInput) => {
    const prev = stateRef.current.transactions.find((t) => t.id === id);
    if (!prev) return;
    const tx: Transaction = { ...prev, ...input };
    dispatch({ type: 'UPDATE_TX', tx, prev });
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    const tx = stateRef.current.transactions.find((t) => t.id === id);
    if (!tx) return;
    dispatch({ type: 'DELETE_TX', tx });
  }, []);

  // ---------- Wallet actions ----------
  const addWallet = useCallback(
    (input: { name: string; kind: WalletKind; balance: number; number?: string }): Wallet => {
      const meta = WALLET_KINDS[input.kind];
      const wallet: Wallet = {
        id: makeId('w'),
        name: input.name.trim() || meta.defaultName,
        kind: input.kind,
        balance: input.balance,
        number: input.number?.trim() || undefined,
        color: meta.color,
        icon: meta.icon,
        createdAt: new Date().toISOString(),
      };
      dispatch({ type: 'ADD_WALLET', wallet });
      return wallet;
    },
    [],
  );

  const updateWallet = useCallback(
    (id: string, patch: Partial<Pick<Wallet, 'name' | 'kind' | 'number' | 'color' | 'icon'>>) => {
      const next: Partial<Wallet> = { ...patch };
      if (patch.kind) {
        // Keep explicitly passed color/icon values, otherwise use the defaults for the new wallet kind.
        next.color = patch.color ?? WALLET_KINDS[patch.kind].color;
        next.icon = patch.icon ?? WALLET_KINDS[patch.kind].icon;
      }
      dispatch({ type: 'UPDATE_WALLET', id, patch: next });
    },
    [],
  );

  const deleteWallet = useCallback((id: string) => {
    dispatch({ type: 'DELETE_WALLET', id });
  }, []);

  const setWalletBalance = useCallback((walletId: string, balance: number) => {
    dispatch({ type: 'SET_BALANCE', walletId, balance });
  }, []);

  // ---------- Budget actions ----------
  const setBudget = useCallback((categoryId: string, limit: number) => {
    const existing = stateRef.current.budgets.find((b) => b.categoryId === categoryId);
    if (limit <= 0) {
      if (existing) dispatch({ type: 'REMOVE_BUDGET', id: existing.id });
      return;
    }
    const budget: Budget = existing
      ? { ...existing, limit }
      : { id: makeId('bud'), categoryId, limit };
    dispatch({ type: 'SET_BUDGET', budget });
  }, []);

  const removeBudget = useCallback((id: string) => {
    dispatch({ type: 'REMOVE_BUDGET', id });
  }, []);

  // ---------- Goal actions ----------
  const addGoal = useCallback(
    (input: { name: string; target: number; deadline?: string; color: string; icon: string }): Goal => {
      const goal: Goal = {
        id: makeId('g'),
        name: input.name.trim() || 'New goal',
        target: input.target,
        saved: 0,
        deadline: input.deadline,
        color: input.color,
        icon: input.icon,
        createdAt: new Date().toISOString(),
        contributions: [],
      };
      dispatch({ type: 'ADD_GOAL', goal });
      return goal;
    },
    [],
  );

  const contributeToGoal = useCallback((goalId: string, amount: number, walletId: string): Transaction | null => {
    const goal = stateRef.current.goals.find((g) => g.id === goalId);
    if (!goal || amount <= 0) return null;
    const nowIso = new Date().toISOString();
    const tx: Transaction = {
      id: makeId('tx'),
      type: 'expense',
      amount,
      walletId,
      categoryId: 'savings',
      goalId,
      note: `Savings · ${goal.name}`,
      date: nowIso,
      createdAt: nowIso,
      source: 'goal',
    };
    const contribution: GoalContribution = {
      id: makeId('gc'),
      amount,
      date: nowIso,
      walletId,
      txId: tx.id,
    };
    dispatch({ type: 'CONTRIBUTE_GOAL', tx, contribution });
    return tx;
  }, []);

  const deleteGoal = useCallback((id: string) => {
    dispatch({ type: 'DELETE_GOAL', id });
  }, []);

  // ---------- Bill actions ----------
  const addBill = useCallback(
    (input: {
      name: string;
      amount: number;
      dueDay: number;
      categoryId: string;
      walletId: string;
      icon: string;
      color: string;
    }): Bill => {
      const bill: Bill = {
        ...input,
        id: makeId('b'),
        name: input.name.trim() || 'Bill',
        paidMonths: [],
        createdAt: new Date().toISOString(),
      };
      dispatch({ type: 'ADD_BILL', bill });
      return bill;
    },
    [],
  );

  const updateBill = useCallback(
    (id: string, patch: Partial<Omit<Bill, 'id' | 'paidMonths' | 'createdAt'>>) => {
      dispatch({ type: 'UPDATE_BILL', id, patch });
    },
    [],
  );

  const deleteBill = useCallback((id: string) => {
    dispatch({ type: 'DELETE_BILL', id });
  }, []);

  const payBill = useCallback((billId: string, walletIdOverride?: string, amountOverride?: number): Transaction | null => {
    const s = stateRef.current;
    const bill = s.bills.find((b) => b.id === billId);
    if (!bill) return null;
    const now = new Date();
    const month = monthKeyOf(now);
    if (bill.paidMonths.includes(month)) return null;
    const walletId = walletIdOverride ?? bill.walletId ?? s.wallets[0]?.id;
    if (!walletId) return null;
    const nowIso = now.toISOString();
    const tx: Transaction = {
      id: makeId('tx'),
      type: 'expense',
      amount: amountOverride ?? bill.amount,
      walletId,
      categoryId: bill.categoryId,
      note: bill.name,
      billId: bill.id,
      date: nowIso,
      createdAt: nowIso,
      source: 'bill',
    };
    dispatch({ type: 'PAY_BILL', billId, month, tx });
    return tx;
  }, []);

  const unpayBill = useCallback((billId: string) => {
    const s = stateRef.current;
    const month = monthKeyOf(new Date());
    const tx = s.transactions.find((t) => t.billId === billId && monthKeyOf(new Date(t.date)) === month);
    dispatch({ type: 'UNPAY_BILL', billId, month, txId: tx?.id });
  }, []);

  // ---------- SMS capture actions ----------
  const ingestSms = useCallback((raw: string, sender = 'Unknown'): SmsIngestResult => {
    const s = stateRef.current;
    const now = new Date();
    const text = raw.trim();
    const parsed = parseMoneySms(text, sender, now);
    const provider: SmsProvider = parsed?.provider ?? 'unknown';
    const alertId = makeId('sms');

    let walletId: string | undefined;
    let categoryId: string | undefined;
    let tx: Transaction | undefined;
    let status: SmsStatus = 'unrecognized';
    let auto = false;

    if (parsed) {
      walletId = matchWalletForProvider(s.wallets, provider, text);
      categoryId = guessCategory(
        `${parsed.counterparty ?? ''} ${parsed.action} ${text}`,
        parsed.direction === 'in' ? 'income' : 'expense',
      );
      if (s.settings.autoCapture && parsed.confidence >= 70 && walletId) {
        tx = buildSmsTx(parsed, alertId, walletId, categoryId, smsTxDate(parsed, now));
        status = 'added';
        auto = true;
      } else {
        status = 'pending';
      }
    }

    const alert: SmsAlert = {
      id: alertId,
      raw: text,
      sender,
      receivedAt: now.toISOString(),
      provider,
      parsed,
      status,
      txId: tx?.id,
      auto,
      walletId,
      categoryId,
    };
    dispatch({ type: 'INGEST_SMS', alert, tx });
    return {
      alert,
      autoAdded: status === 'added',
      pending: status === 'pending',
      unrecognized: status === 'unrecognized',
    };
  }, []);

  const confirmSms = useCallback(
    (alertId: string, opts: { walletId?: string; categoryId?: string; syncBalance?: boolean }): Transaction | null => {
      const s = stateRef.current;
      const alert = s.smsAlerts.find((a) => a.id === alertId);
      if (!alert || !alert.parsed || alert.status === 'added') return null;
      const walletId = opts.walletId ?? alert.walletId ?? s.wallets[0]?.id;
      if (!walletId) return null;
      const categoryId =
        opts.categoryId ??
        alert.categoryId ??
        guessCategory(alert.raw, alert.parsed.direction === 'in' ? 'income' : 'expense');
      const now = new Date();
      const tx = buildSmsTx(alert.parsed, alert.id, walletId, categoryId, smsTxDate(alert.parsed, now));
      const syncBalance =
        opts.syncBalance && alert.parsed.balance !== undefined ? alert.parsed.balance : undefined;
      dispatch({ type: 'CONFIRM_SMS', alertId, tx, walletId, categoryId, syncBalance });
      return tx;
    },
    [],
  );

  const dismissSms = useCallback((alertId: string) => {
    dispatch({ type: 'SET_SMS_STATUS', alertId, status: 'dismissed' });
  }, []);

  const markSmsAdded = useCallback((alertId: string, txId: string, walletId: string, categoryId: string) => {
    dispatch({ type: 'MARK_SMS_ADDED', alertId, txId, walletId, categoryId });
  }, []);

  const deleteSmsAlert = useCallback((alertId: string) => {
    dispatch({ type: 'DELETE_SMS', alertId });
  }, []);

  // ---------- Settings and reset actions ----------
  const updateSettings = useCallback((patch: Partial<Settings>) => {
    dispatch({ type: 'UPDATE_SETTINGS', patch });
  }, []);

  const resetDemo = useCallback(() => {
    const fresh = createSeedState();
    fresh.settings.onboarded = true;
    dispatch({ type: 'RESET', state: fresh });
  }, []);

  const startFresh = useCallback(() => {
    dispatch({ type: 'RESET', state: createEmptyState() });
  }, []);

  // Memoize the context value so child screens only re-render when data actually changes.
  const value = useMemo<AppContextValue>(
    () => ({
      state,
      ready,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addWallet,
      updateWallet,
      deleteWallet,
      setWalletBalance,
      setBudget,
      removeBudget,
      addGoal,
      contributeToGoal,
      deleteGoal,
      addBill,
      updateBill,
      deleteBill,
      payBill,
      unpayBill,
      ingestSms,
      confirmSms,
      dismissSms,
      markSmsAdded,
      deleteSmsAlert,
      updateSettings,
      resetDemo,
      startFresh,
    }),
    [
      state,
      ready,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addWallet,
      updateWallet,
      deleteWallet,
      setWalletBalance,
      setBudget,
      removeBudget,
      addGoal,
      contributeToGoal,
      deleteGoal,
      addBill,
      updateBill,
      deleteBill,
      payBill,
      unpayBill,
      ingestSms,
      confirmSms,
      dismissSms,
      markSmsAdded,
      deleteSmsAlert,
      updateSettings,
      resetDemo,
      startFresh,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// Hook to access app state and all update actions inside any screen or component.
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
