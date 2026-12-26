// Builds sample demo data (wallets, bills, goals, budgets, 6 months of transactions, and SMS alerts)
// as well as a clean empty starter state when the user chooses "Start fresh".
import type {
  AppState,
  Bill,
  Budget,
  Goal,
  SmsAlert,
  Transaction,
  TxType,
  Wallet,
  WalletKind,
} from '../types';
import { WALLET_KINDS, guessCategory } from './categories';
import { addDays, addMonths, daysInMonth, monthKeyOf, pad2, startOfDay, startOfMonth } from './format';
import { parseMoneySms } from './smsParser';

/** Simple repeatable random number generator so demo data looks the same on every launch. */
function mulberry32(seed: number) {
  let a = seed;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sample transaction descriptions picked at random while building demo history.
const FOOD_NOTES = [
  'Rolex stand',
  'Cafe Javas',
  'Java House',
  'Kikubo lunch',
  'Chicken Inn',
  'Nakasero fruit market',
  'Cafe Roma',
  'Smokey BBQ',
];
const GROCERY_NOTES = ['Capital Shoppers', 'Carrefour Oasis Mall', 'Quality Supermarket', 'Nakasero Market'];
const TRANSPORT_NOTES = ['SafeBoda ride', 'Bolt ride', 'Matatu fare', 'Boda boda'];
const SHOPPING_NOTES = ['Owino Market', 'Garden City Mall', 'Jumia order', 'Bata shoes', 'Mr Price'];
const FUN_NOTES = ['Century Cinemax', 'Club Silk', 'Spotify', 'Karaoke night', 'Board game cafe'];
const HEALTH_NOTES = ['Kampala Pharmacy', 'The Surgery clinic', 'Lancet lab test', 'Dental check-up'];
const FAMILY_NOTES = ['Sent to Mum', 'Sent to my brother', 'Sent to Aunt Grace', 'Sent to Dad'];
const FRIEND_NAMES = ['BRIAN SSEKANDI', 'AISHA NAKATO', 'MOSES KIBUYE', 'LYDIA ACHIENG', 'SAMUEL OTIM'];

// Example raw SMS alert messages used to populate the demo SMS inbox.
export const SAMPLE_ALERT_RAW = {
  mtnIn: (now: Date) =>
    `You have received UGX 150,000 from SARAH NAMUKASA (256772345678) on ${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())} 10:12:00. Your new balance is UGX 1,434,500. Transaction ID: 1789452310. Financial Transaction Id: 992837461.`,
  bankCard: (now: Date) => {
    const d = addDays(now, -5);
    const date = `${d.getDate()}-${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}-${d.getFullYear()}`;
    return `Dear Customer, a purchase of UGX 62,500.00 was made on your card ending 4321 at CARREFOUR KAMPALA on ${date}. Available balance UGX 4,012,500.00. Ref: POS77213.`;
  },
  airtelPending: () =>
    'You have sent UGX 32,000 to JAVA HOUSE KAMPALA (0752111222). Your new balance is UGX 390,000. Fee: UGX 500. TID: MP261222.1310.B77120.',
  promo: () =>
    'MTN: Double your data this festive season! Buy any 5GB bundle and get 5GB free. Dial *100# to enjoy. T&Cs apply.',
  airtelDismissed: () =>
    'You have paid UGX 50,000 to UMEME YAKA with Airtel Money. Your new balance is UGX 340,000. TID: MP261222.1402.C55109.',
};

// Creates a full demo AppState with realistic Ugandan Shilling wallets and 6 months of activity.
export function createSeedState(now: Date = new Date()): AppState {
  const rng = mulberry32(20261222);
  const rand = (min: number, max: number, step = 1) => {
    const raw = min + rng() * (max - min);
    return Math.round(raw / step) * step;
  };
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  const createdAt = addMonths(now, -5).toISOString();
  const currentKey = monthKeyOf(now);
  const currency = 'UGX';

  // ---------- Wallets ----------
  // Opening balances are set so the generated history lands on healthy balances.
  const walletSeed: { id: string; name: string; kind: WalletKind; number?: string; opening: number }[] = [
    { id: 'w_mtn', name: 'MTN MoMo', kind: 'mtn', number: '0772 ••• 456', opening: 920000 },
    { id: 'w_airtel', name: 'Airtel Money', kind: 'airtel', number: '0752 ••• 654', opening: 425000 },
    { id: 'w_bank', name: 'Stanbic Bank', kind: 'bank', number: '1234 ••• 5678', opening: 3335000 },
    { id: 'w_cash', name: 'Cash', kind: 'cash', opening: 245000 },
  ];
  const wallets: Wallet[] = walletSeed.map((w) => ({
    id: w.id,
    name: w.name,
    kind: w.kind,
    balance: w.opening,
    number: w.number,
    color: WALLET_KINDS[w.kind].color,
    icon: WALLET_KINDS[w.kind].icon,
    createdAt,
  }));

  // ---------- Bills ----------
  const mkBill = (
    id: string,
    name: string,
    amount: number,
    dueDay: number,
    categoryId: string,
    walletId: string,
    icon: string,
    color: string,
    paidThroughCurrent: boolean,
  ): Bill => {
    const paidMonths: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const key = monthKeyOf(addMonths(now, -i));
      if (i === 0 && !paidThroughCurrent) continue;
      paidMonths.push(key);
    }
    return { id, name, amount, dueDay, categoryId, walletId, icon, color, paidMonths, createdAt };
  };

  const bills: Bill[] = [
    mkBill('b_rent', 'Rent — Mr. Okello', 800000, 1, 'rent', 'w_bank', 'home', '#2D9CDB', true),
    mkBill('b_school', 'School Fees — Bright Academy', 450000, 5, 'education', 'w_bank', 'school', '#56CCF2', true),
    mkBill('b_dstv', 'DStv Compact', 65000, 8, 'bills', 'w_bank', 'tv', '#2F80ED', true),
    mkBill('b_netflix', 'Netflix', 38000, 12, 'entertainment', 'w_bank', 'play-circle', '#EB5757', true),
    mkBill('b_umeme', 'Umeme Electricity', 120000, 18, 'bills', 'w_mtn', 'flash', '#E2B33C', false),
    mkBill('b_water', 'NWSC Water', 48000, 25, 'bills', 'w_mtn', 'water', '#2D9CDB', false),
    mkBill('b_data', 'Airtel Data Bundle', 50000, 30, 'airtime', 'w_airtel', 'wifi', '#E40000', false),
  ];

  // ---------- Goals ----------
  const deadlineIn = (months: number) => {
    const d = addMonths(now, months);
    return new Date(d.getFullYear(), d.getMonth(), 28).toISOString();
  };
  const goals: Goal[] = [
    {
      id: 'g_emergency',
      name: 'Emergency Fund',
      target: 2000000,
      saved: 0,
      deadline: deadlineIn(5),
      color: '#0E9F6E',
      icon: 'shield-checkmark',
      createdAt,
      contributions: [],
    },
    {
      id: 'g_trip',
      name: 'Zanzibar Trip',
      target: 1200000,
      saved: 0,
      deadline: deadlineIn(4),
      color: '#2F80ED',
      icon: 'airplane',
      createdAt,
      contributions: [],
    },
    {
      id: 'g_laptop',
      name: 'MacBook Air',
      target: 2400000,
      saved: 0,
      deadline: deadlineIn(7),
      color: '#9B6BF2',
      icon: 'laptop',
      createdAt,
      contributions: [],
    },
  ];

  // ---------- Transactions ----------
  const transactions: Transaction[] = [];
  let seq = 0;

  // Helper that records a transaction while skipping future dates.
  const addTx = (input: {
    type: TxType;
    amount: number;
    walletId: string;
    categoryId: string;
    date: Date;
    note?: string;
    fee?: number;
    toWalletId?: string;
    goalId?: string;
    billId?: string;
    source?: Transaction['source'];
  }): Transaction | null => {
    let when = input.date;
    if (when.getTime() > now.getTime()) {
      const sameDay =
        when.getFullYear() === now.getFullYear() &&
        when.getMonth() === now.getMonth() &&
        when.getDate() === now.getDate();
      if (!sameDay) return null;
      // Today's activity happened earlier — pull it just before "now".
      when = new Date(now.getTime() - (((seq + 1) * 7) % 45 + 3) * 60_000);
    }
    seq += 1;
    const tx: Transaction = {
      id: `seed_tx_${seq}`,
      type: input.type,
      amount: input.amount,
      fee: input.fee,
      walletId: input.walletId,
      toWalletId: input.toWalletId,
      categoryId: input.categoryId,
      note: input.note,
      date: when.toISOString(),
      createdAt: when.toISOString(),
      goalId: input.goalId,
      billId: input.billId,
      source: input.source ?? 'seed',
    };
    transactions.push(tx);
    return tx;
  };

  // Helper that saves a goal deposit as a "savings" expense and records it on the goal.
  const contribute = (goalId: string, amount: number, walletId: string, date: Date) => {
    const goal = goals.find((g) => g.id === goalId);
    if (!goal) return;
    const tx = addTx({
      type: 'expense',
      amount,
      walletId,
      categoryId: 'savings',
      goalId,
      note: `Savings · ${goal.name}`,
      date,
      source: 'goal',
    });
    if (!tx) return;
    goal.saved += amount;
    goal.contributions.push({ id: `seed_gc_${goal.contributions.length + 1}_${goalId}`, amount, date: tx.date, walletId, txId: tx.id });
  };

  // Generate 6 months of history (from 5 months ago up to today).
  for (let offset = -5; offset <= 0; offset++) {
    const mStart = startOfMonth(addMonths(now, offset));
    const y = mStart.getFullYear();
    const m = mStart.getMonth();
    const dim = daysInMonth(mStart);
    const isCurrent = monthKeyOf(mStart) === currentKey;
    const at = (day: number, hour = 10, minute = 0) =>
      new Date(y, m, Math.min(day, dim), hour, minute, 0, 0);

    // --- Fixed monthly items ---
    addTx({ type: 'income', amount: 3200000, walletId: 'w_bank', categoryId: 'salary', note: 'Monthly salary — Acme Logistics', date: at(1, 9, 0) });
    addTx({ type: 'expense', amount: 800000, walletId: 'w_bank', categoryId: 'rent', note: 'Rent — Mr. Okello', billId: 'b_rent', date: at(1, 10, 30) });
    addTx({ type: 'transfer', amount: 1000000, walletId: 'w_bank', toWalletId: 'w_mtn', categoryId: 'other', note: 'Top up MTN MoMo', date: at(3, 9, 20) });
    addTx({ type: 'transfer', amount: 350000, walletId: 'w_mtn', toWalletId: 'w_cash', categoryId: 'other', note: 'Cash withdrawal at agent', date: at(4, 17, 45) });
    addTx({ type: 'transfer', amount: 100000, walletId: 'w_airtel', toWalletId: 'w_bank', categoryId: 'other', note: 'Move Airtel balance to bank', date: at(23, 11, 0) });
    contribute('g_emergency', 250000, 'w_bank', at(2, 8, 30));
    addTx({ type: 'expense', amount: 450000, walletId: 'w_bank', categoryId: 'education', note: 'School fees — Bright Academy', billId: 'b_school', date: at(5, 11, 0) });
    addTx({ type: 'expense', amount: 65000, walletId: 'w_bank', categoryId: 'bills', note: 'DStv Compact', billId: 'b_dstv', date: at(8, 9, 15) });
    addTx({ type: 'income', amount: rand(420000, 680000, 5000), walletId: 'w_mtn', categoryId: 'business', note: 'Website retainer — Kola Studio', date: at(8, 14, 0) });
    addTx({ type: 'expense', amount: 38000, walletId: 'w_bank', categoryId: 'entertainment', note: 'Netflix', billId: 'b_netflix', date: at(12, 7, 0) });
    contribute('g_trip', 90000, 'w_mtn', at(14, 9, 30));
    if (!isCurrent) {
      addTx({ type: 'expense', amount: rand(95000, 140000, 1000), walletId: 'w_mtn', categoryId: 'bills', note: 'Umeme Electricity', billId: 'b_umeme', date: at(18, 19, 0) });
    }
    contribute('g_laptop', 120000, 'w_bank', at(20, 10, 0));
    addTx({ type: 'income', amount: rand(180000, 350000, 5000), walletId: 'w_airtel', categoryId: 'business', note: 'Logo design — Nsimbi Cafe', date: at(21, 16, 0) });
    if (!isCurrent) {
      addTx({ type: 'expense', amount: 48000, walletId: 'w_mtn', categoryId: 'bills', note: 'NWSC Water', billId: 'b_water', date: at(24, 18, 30) });
      addTx({ type: 'expense', amount: 50000, walletId: 'w_airtel', categoryId: 'airtime', note: 'Airtel Data Bundle', billId: 'b_data', date: at(29, 12, 0) });
    }

    // --- Everyday spending ---
    for (let day = 1; day <= dim; day++) {
      const dayDate = (hour: number, minute = 0) => {
        // Future days are dropped by addTx; today's events are pulled back before "now".
        return new Date(y, m, day, hour, minute, 0, 0);
      };

      // Meals & coffee
      if (rng() < 0.5) {
        const d = dayDate(rand(8, 20), rand(0, 55));
        if (d) {
          addTx({
            type: 'expense',
            amount: rand(7000, 32000, 500),
            walletId: rng() < 0.55 ? 'w_mtn' : 'w_cash',
            categoryId: 'food',
            note: pick(FOOD_NOTES),
            date: d,
          });
        }
      }
      // Groceries
      if (day % 9 === 4) {
        const d = dayDate(17, 30);
        if (d) {
          const r = rng();
          addTx({
            type: 'expense',
            amount: rand(65000, 150000, 1000),
            walletId: r < 0.5 ? 'w_mtn' : r < 0.8 ? 'w_bank' : 'w_cash',
            categoryId: 'food',
            note: pick(GROCERY_NOTES),
            date: d,
          });
        }
      }
      // Transport
      if (rng() < 0.62) {
        const d = dayDate(rand(7, 21), rand(0, 55));
        if (d) {
          addTx({
            type: 'expense',
            amount: rand(4000, 14000, 500),
            walletId: rng() < 0.6 ? 'w_mtn' : 'w_cash',
            categoryId: 'transport',
            note: pick(TRANSPORT_NOTES),
            date: d,
          });
        }
      }
      // Fuel
      if (day % 12 === 6) {
        const d = dayDate(18, 10);
        if (d) {
          addTx({
            type: 'expense',
            amount: rand(60000, 110000, 1000),
            walletId: rng() < 0.6 ? 'w_mtn' : 'w_bank',
            categoryId: 'transport',
            note: 'Fuel — Shell Bugolobi',
            date: d,
          });
        }
      }
      // Airtime & data
      if (day % 5 === 2) {
        const d = dayDate(12, 15);
        if (d) {
          addTx({
            type: 'expense',
            amount: rand(10000, 25000, 1000),
            walletId: day % 10 < 5 ? 'w_mtn' : 'w_airtel',
            categoryId: 'airtime',
            note: rng() < 0.5 ? 'Airtime top-up' : 'Data bundle',
            date: d,
          });
        }
      }
      // Shopping
      if (rng() < 0.13) {
        const d = dayDate(rand(11, 19), 20);
        if (d) {
          addTx({
            type: 'expense',
            amount: rand(25000, 140000, 1000),
            walletId: rng() < 0.55 ? 'w_mtn' : 'w_bank',
            categoryId: 'shopping',
            note: pick(SHOPPING_NOTES),
            date: d,
          });
        }
      }
      // Entertainment
      if (rng() < 0.15) {
        const d = dayDate(rand(15, 22), 0);
        if (d) {
          addTx({
            type: 'expense',
            amount: rand(15000, 75000, 1000),
            walletId: rng() < 0.6 ? 'w_mtn' : 'w_cash',
            categoryId: 'entertainment',
            note: pick(FUN_NOTES),
            date: d,
          });
        }
      }
      // Health
      if (rng() < 0.05) {
        const d = dayDate(rand(9, 17), 40);
        if (d) {
          addTx({
            type: 'expense',
            amount: rand(20000, 90000, 1000),
            walletId: rng() < 0.5 ? 'w_mtn' : 'w_bank',
            categoryId: 'health',
            note: pick(HEALTH_NOTES),
            date: d,
          });
        }
      }
      // Family support
      if (day % 10 === 2) {
        const d = dayDate(13, 5);
        if (d) {
          addTx({
            type: 'expense',
            amount: rand(40000, 120000, 1000),
            walletId: rng() < 0.6 ? 'w_mtn' : 'w_airtel',
            categoryId: 'family',
            note: pick(FAMILY_NOTES),
            date: d,
          });
        }
      }
      // Money received from friends
      if (rng() < 0.045) {
        const d = dayDate(rand(10, 20), 45);
        if (d) {
          addTx({
            type: 'income',
            amount: rand(20000, 80000, 1000),
            walletId: rng() < 0.7 ? 'w_mtn' : 'w_airtel',
            categoryId: 'other_income',
            note: `From ${pick(FRIEND_NAMES)}`,
            date: d,
          });
        }
      }
    }
  }

  // ---------- SMS alerts ----------
  // Parse each sample SMS and optionally create a matching transaction in history.
  const smsAlerts: SmsAlert[] = [];
  const ingestSeedSms = (opts: {
    id: string;
    raw: string;
    sender: string;
    receivedAt: Date;
    status: SmsAlert['status'];
    auto: boolean;
    addTx?: boolean;
  }) => {
    const parsed = parseMoneySms(opts.raw, opts.sender, opts.receivedAt);
    const provider = parsed?.provider ?? 'unknown';
    let walletId: string | undefined;
    let categoryId: string | undefined;
    let txId: string | undefined;

    if (parsed) {
      if (provider === 'mtn') walletId = 'w_mtn';
      else if (provider === 'airtel') walletId = 'w_airtel';
      else if (provider === 'bank') walletId = 'w_bank';
      categoryId = guessCategory(
        `${parsed.counterparty ?? ''} ${parsed.action} ${opts.raw}`,
        parsed.direction === 'in' ? 'income' : 'expense',
      );
      if (opts.addTx && walletId) {
        seq += 1;
        const tx: Transaction = {
          id: `seed_tx_${seq}`,
          type: parsed.direction === 'in' ? 'income' : 'expense',
          amount: parsed.amount,
          fee: parsed.fee,
          walletId,
          categoryId,
          note: parsed.counterparty ?? parsed.action,
          date: opts.receivedAt.toISOString(),
          createdAt: opts.receivedAt.toISOString(),
          smsId: opts.id,
          source: 'sms',
        };
        transactions.push(tx);
        txId = tx.id;
      }
    }

    smsAlerts.push({
      id: opts.id,
      raw: opts.raw,
      sender: opts.sender,
      receivedAt: opts.receivedAt.toISOString(),
      provider,
      parsed,
      status: opts.status,
      txId,
      auto: opts.auto,
      walletId,
      categoryId,
    });
  };

  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000);

  ingestSeedSms({
    id: 'sms_seed_5',
    raw: SAMPLE_ALERT_RAW.airtelDismissed(),
    sender: 'AirtelMoney',
    receivedAt: hoursAgo(24 * 6),
    status: 'dismissed',
    auto: false,
  });
  ingestSeedSms({
    id: 'sms_seed_2',
    raw: SAMPLE_ALERT_RAW.bankCard(now),
    sender: 'StanbicBank',
    receivedAt: hoursAgo(24 * 5),
    status: 'added',
    auto: true,
    addTx: true,
  });
  ingestSeedSms({
    id: 'sms_seed_1',
    raw: SAMPLE_ALERT_RAW.mtnIn(now),
    sender: 'MTNMoMo',
    receivedAt: hoursAgo(24 * 2),
    status: 'added',
    auto: true,
    addTx: true,
  });
  ingestSeedSms({
    id: 'sms_seed_4',
    raw: SAMPLE_ALERT_RAW.promo(),
    sender: 'MTN',
    receivedAt: hoursAgo(20),
    status: 'unrecognized',
    auto: true,
  });
  ingestSeedSms({
    id: 'sms_seed_3',
    raw: SAMPLE_ALERT_RAW.airtelPending(),
    sender: 'AirtelMoney',
    receivedAt: hoursAgo(3),
    status: 'pending',
    auto: false,
  });

  smsAlerts.sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime());

  // ---------- Budgets ----------
  const budgets: Budget[] = [
    { id: 'bud_food', categoryId: 'food', limit: 850000 },
    { id: 'bud_transport', categoryId: 'transport', limit: 380000 },
    { id: 'bud_airtime', categoryId: 'airtime', limit: 150000 },
    { id: 'bud_bills', categoryId: 'bills', limit: 150000 },
    { id: 'bud_shopping', categoryId: 'shopping', limit: 400000 },
    { id: 'bud_entertainment', categoryId: 'entertainment', limit: 220000 },
  ];

  // ---------- Apply transactions to wallet balances ----------
  // Replay all generated transactions in chronological order to compute final wallet balances.
  transactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const balanceMap: Record<string, number> = {};
  for (const w of wallets) balanceMap[w.id] = w.balance;
  for (const tx of transactions) {
    const total = tx.amount + (tx.fee ?? 0);
    if (tx.type === 'income') balanceMap[tx.walletId] += tx.amount;
    else if (tx.type === 'expense') balanceMap[tx.walletId] -= total;
    else {
      balanceMap[tx.walletId] -= total;
      if (tx.toWalletId) balanceMap[tx.toWalletId] += tx.amount;
    }
  }
  for (const w of wallets) w.balance = Math.round(balanceMap[w.id]);

  return {
    version: 1,
    wallets,
    transactions,
    budgets,
    goals,
    bills,
    smsAlerts,
    settings: {
      name: 'Daniel Kato',
      currency,
      autoCapture: true,
      themeMode: 'system',
      onboarded: false,
    },
  };
}

/** Creates a clean starting state that keeps the four default wallets at zero with no history. */
export function createEmptyState(now: Date = new Date()): AppState {
  const createdAt = now.toISOString();
  const wallets: Wallet[] = [
    { id: 'w_mtn', name: 'MTN MoMo', kind: 'mtn', balance: 0, number: '', color: WALLET_KINDS.mtn.color, icon: WALLET_KINDS.mtn.icon, createdAt },
    { id: 'w_airtel', name: 'Airtel Money', kind: 'airtel', balance: 0, number: '', color: WALLET_KINDS.airtel.color, icon: WALLET_KINDS.airtel.icon, createdAt },
    { id: 'w_bank', name: 'Bank Account', kind: 'bank', balance: 0, number: '', color: WALLET_KINDS.bank.color, icon: WALLET_KINDS.bank.icon, createdAt },
    { id: 'w_cash', name: 'Cash', kind: 'cash', balance: 0, number: '', color: WALLET_KINDS.cash.color, icon: WALLET_KINDS.cash.icon, createdAt },
  ];
  return {
    version: 1,
    wallets,
    transactions: [],
    budgets: [],
    goals: [],
    bills: [],
    smsAlerts: [],
    settings: {
      name: 'there',
      currency: 'UGX',
      autoCapture: true,
      themeMode: 'system',
      onboarded: true,
    },
  };
}

// Returns midnight of the given date (used as a simple seed date helper).
export function seedDateHelper(now: Date = new Date()): Date {
  return startOfDay(now);
}
