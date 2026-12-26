// Pure calculation helpers ("selectors") that derive numbers for screens and charts.
// Computes summaries, budget progress, bill statuses, goal progress, spending score,
// time-series data, category breakdowns, wallet usage, and smart insights from AppState.
import type { AppState, Bill, Budget, Goal, Transaction, Wallet } from '../types';
import { CATEGORY_MAP, SAVINGS_CATEGORY_ID, getCategory } from './categories';
import {
  MONTHS,
  MONTHS_SHORT,
  WEEKDAYS_FULL,
  WEEKDAYS_SHORT,
  addDays,
  addMonths,
  daysBetween,
  daysInMonth,
  formatCompactNumber,
  formatDayShort,
  formatMoney,
  monthKeyOf,
  monthKeyToDate,
  relativeDueLabel,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from './format';

// ---------- Basic transaction math ----------

// True when an expense is a deposit into a savings goal.
export function isSavingsTx(tx: Transaction): boolean {
  return tx.type === 'expense' && tx.categoryId === SAVINGS_CATEGORY_ID;
}

// True when an expense counts as real spending (not savings).
export function isSpendingTx(tx: Transaction): boolean {
  return tx.type === 'expense' && tx.categoryId !== SAVINGS_CATEGORY_ID;
}

/** Change in the combined balance of all wallets caused by one transaction. */
export function txTotalDelta(tx: Transaction): number {
  if (tx.type === 'income') return tx.amount;
  if (tx.type === 'expense') return -(tx.amount + (tx.fee ?? 0));
  return -(tx.fee ?? 0);
}

// Returns a new array sorted newest-first by transaction date (and then creation time).
export function sortByDateDesc(txs: Transaction[]): Transaction[] {
  return [...txs].sort((a, b) => {
    const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (diff !== 0) return diff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

// True when a transaction date is on or after `from` and strictly before `to`.
export function inRange(tx: Transaction, from: Date, to: Date): boolean {
  const t = new Date(tx.date).getTime();
  return t >= from.getTime() && t < to.getTime();
}

// Filters a transaction list to those inside the [from, to) date range.
export function filterRange(txs: Transaction[], from: Date, to: Date): Transaction[] {
  return txs.filter((tx) => inRange(tx, from, to));
}

// Returns all transactions that belong to the given month key (for example "2026-12").
export function monthTransactions(state: AppState, key: string): Transaction[] {
  const start = monthKeyToDate(key);
  const end = addMonths(start, 1);
  return filterRange(state.transactions, start, end);
}

// Totals calculated across a group of transactions.
export interface Summary {
  income: number;
  expenses: number;
  savings: number;
  transfers: number;
  fees: number;
  net: number;
  count: number;
}

// Adds up income, spending, savings, transfers, fees, and net cash flow for a list of transactions.
export function summarize(txs: Transaction[]): Summary {
  let income = 0;
  let expenses = 0;
  let savings = 0;
  let transfers = 0;
  let fees = 0;
  for (const tx of txs) {
    if (tx.type === 'income') {
      income += tx.amount;
    } else if (tx.type === 'expense') {
      const total = tx.amount + (tx.fee ?? 0);
      if (tx.categoryId === SAVINGS_CATEGORY_ID) {
        savings += tx.amount;
        fees += tx.fee ?? 0;
      } else {
        expenses += total;
      }
    } else {
      transfers += tx.amount;
      fees += tx.fee ?? 0;
    }
  }
  return { income, expenses, savings, transfers, fees, net: income - expenses - savings, count: txs.length };
}

// Summarizes all transactions for a single month.
export function monthSummary(state: AppState, key: string): Summary {
  return summarize(monthTransactions(state, key));
}

// Adds up the balances of every wallet.
export function totalBalance(state: AppState): number {
  return state.wallets.reduce((sum, w) => sum + w.balance, 0);
}

// Finds a single wallet by its id.
export function walletById(state: AppState, id: string | undefined): Wallet | undefined {
  return state.wallets.find((w) => w.id === id);
}

// ---------- Budgets ----------

// Calculated progress for one monthly category budget.
export interface BudgetProgress {
  budget: Budget;
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  spent: number;
  limit: number;
  remaining: number;
  pct: number;
  status: 'ok' | 'near' | 'over';
  txCount: number;
  daysLeft: number;
  dailyLeft: number;
}

// Calculates how much has been spent against each budget in a month, sorted from highest usage first.
export function budgetProgress(state: AppState, key: string, now = new Date()): BudgetProgress[] {
  const txs = monthTransactions(state, key);
  const currentKey = monthKeyOf(now);
  const daysLeft =
    key === currentKey ? Math.max(1, daysInMonth(now) - now.getDate() + 1) : 0;

  const rows: BudgetProgress[] = [];
  for (const budget of state.budgets) {
    const cat = CATEGORY_MAP[budget.categoryId];
    if (!cat || budget.limit <= 0) continue;
    let spent = 0;
    let txCount = 0;
    for (const tx of txs) {
      if (tx.type === 'expense' && tx.categoryId === budget.categoryId) {
        spent += tx.amount + (tx.fee ?? 0);
        txCount += 1;
      }
    }
    const pct = spent / budget.limit;
    const remaining = budget.limit - spent;
    rows.push({
      budget,
      categoryId: budget.categoryId,
      name: cat.name,
      icon: cat.icon,
      color: cat.color,
      spent,
      limit: budget.limit,
      remaining,
      pct,
      status: pct >= 1 ? 'over' : pct >= 0.75 ? 'near' : 'ok',
      txCount,
      daysLeft,
      dailyLeft: remaining > 0 && daysLeft > 0 ? remaining / daysLeft : 0,
    });
  }
  return rows.sort((a, b) => b.pct - a.pct);
}

// Combines all budget limits and spending into a single summary row.
export function budgetTotals(rows: BudgetProgress[]): {
  limit: number;
  spent: number;
  remaining: number;
  pct: number;
} {
  const limit = rows.reduce((s, r) => s + r.limit, 0);
  const spent = rows.reduce((s, r) => s + r.spent, 0);
  return { limit, spent, remaining: limit - spent, pct: limit > 0 ? spent / limit : 0 };
}

// Maps a budget health status to a theme tone name.
export function budgetStatusColor(status: 'ok' | 'near' | 'over'): 'positive' | 'accent' | 'negative' {
  if (status === 'over') return 'negative';
  if (status === 'near') return 'accent';
  return 'positive';
}

// ---------- Bills ----------

// Calculated status for one bill in a given month.
export interface BillStatus {
  bill: Bill;
  dueDate: Date;
  paid: boolean;
  paidDate?: string;
  status: 'paid' | 'overdue' | 'due-soon' | 'upcoming';
  daysUntil: number;
  wallet?: Wallet;
}

// Builds status rows for every bill in a month, sorted so overdue and due-soon bills come first.
export function billsForMonth(state: AppState, key: string, now = new Date()): BillStatus[] {
  const base = monthKeyToDate(key);
  const dim = daysInMonth(base);
  const rows: BillStatus[] = state.bills.map((bill) => {
    const dueDate = new Date(base.getFullYear(), base.getMonth(), Math.min(Math.max(1, bill.dueDay), dim));
    const paid = bill.paidMonths.includes(key);
    let paidDate: string | undefined;
    if (paid) {
      const tx = state.transactions.find(
        (t) => t.billId === bill.id && t.type === 'expense' && monthKeyOf(new Date(t.date)) === key,
      );
      paidDate = tx?.date;
    }
    const daysUntil = daysBetween(now, dueDate);
    let status: BillStatus['status'];
    if (paid) status = 'paid';
    else if (daysUntil < 0) status = 'overdue';
    else if (daysUntil <= 3) status = 'due-soon';
    else status = 'upcoming';
    return {
      bill,
      dueDate,
      paid,
      paidDate,
      status,
      daysUntil,
      wallet: walletById(state, bill.walletId),
    };
  });
  const order: Record<BillStatus['status'], number> = { overdue: 0, 'due-soon': 1, upcoming: 2, paid: 3 };
  return rows.sort((a, b) => {
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
    return a.bill.dueDay - b.bill.dueDay;
  });
}

// Returns up to `limit` unpaid bills for the current month.
export function upcomingBills(state: AppState, now = new Date(), limit = 3): BillStatus[] {
  return billsForMonth(state, monthKeyOf(now), now)
    .filter((b) => !b.paid)
    .slice(0, limit);
}

// Builds a human-friendly status text like "Paid 5 Dec", "Overdue by 2 days", or "Due 18 Dec · in 3 days".
export function billStatusLabel(b: BillStatus, now = new Date()): string {
  if (b.paid) return b.paidDate ? `Paid ${formatDayShort(new Date(b.paidDate))}` : 'Paid';
  if (b.status === 'overdue') {
    const late = Math.abs(b.daysUntil);
    return `Overdue by ${late} day${late === 1 ? '' : 's'}`;
  }
  return `Due ${formatDayShort(b.dueDate)} · ${relativeDueLabel(b.dueDate, now)}`;
}

// ---------- Goals ----------

// Calculated completion progress for one savings goal.
export interface GoalProgress {
  goal: Goal;
  pct: number;
  remaining: number;
  completed: boolean;
  daysLeft?: number;
  monthlyNeeded?: number;
}

// Calculates percent done, amount left, days remaining, and suggested monthly savings for a goal.
export function goalProgress(goal: Goal, now = new Date()): GoalProgress {
  const pct = goal.target > 0 ? goal.saved / goal.target : 0;
  const remaining = Math.max(0, goal.target - goal.saved);
  const daysLeft = goal.deadline ? daysBetween(now, new Date(goal.deadline)) : undefined;
  const monthlyNeeded =
    daysLeft !== undefined && daysLeft > 0 && remaining > 0
      ? remaining / Math.max(daysLeft / 30.44, 0.1)
      : undefined;
  return { goal, pct, remaining, completed: goal.saved >= goal.target, daysLeft, monthlyNeeded };
}

// Returns progress for all goals, keeping unfinished goals ahead of completed ones.
export function goalsProgress(state: AppState, now = new Date()): GoalProgress[] {
  return state.goals
    .map((g) => goalProgress(g, now))
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return b.pct - a.pct;
    });
}

// ---------- Spending score ----------

// One scored category inside the 0–100 financial health score.
export interface ScoreFactor {
  key: string;
  label: string;
  detail: string;
  points: number;
  max: number;
  tip: string;
}

// Full result of the spending score calculation, including factors and the best tip.
export interface ScoreResult {
  score: number;
  grade: string;
  tone: 'positive' | 'primary' | 'accent' | 'negative';
  factors: ScoreFactor[];
  topTip: string;
}

// Averages spending across up to the last 3 months that have transactions.
export function averageMonthlySpending(state: AppState, now = new Date()): number {
  let total = 0;
  let months = 0;
  for (let i = 0; i < 3; i++) {
    const d = addMonths(now, -i);
    const s = monthSummary(state, monthKeyOf(d));
    if (s.count > 0) {
      total += s.expenses;
      months += 1;
    }
  }
  return months > 0 ? total / months : 0;
}

// Computes a 0–100 spending health score from 5 weighted factors:
// savings rate (30), budgets (25), spending vs income (15), emergency buffer (15), and bills on time (15).
export function spendingScore(state: AppState, now = new Date()): ScoreResult {
  const key = monthKeyOf(now);
  const s = monthSummary(state, key);
  const { income, expenses: spending } = s;

  // 1. Savings rate (30 pts): keep at least 20% of income.
  const savingsRate = income > 0 ? Math.max(0, (income - spending) / income) : 0;
  const f1 = income > 0 ? Math.round(Math.min(1, savingsRate / 0.2) * 30) : 0;

  // 2. Budget adherence (25 pts).
  const bp = budgetProgress(state, key, now);
  let f2 = 0;
  let budgetDetail = 'No budgets set yet';
  if (bp.length > 0) {
    const each = bp.map((b) => (b.pct <= 1 ? 1 : Math.max(0, 1 - (b.pct - 1) * 2)));
    f2 = Math.round((each.reduce((a, b) => a + b, 0) / each.length) * 25);
    const within = bp.filter((b) => b.pct <= 1).length;
    budgetDetail = `${within} of ${bp.length} budgets on track`;
  }

  // 3. Spending vs income (15 pts): full marks at 70% or less.
  let f3 = 0;
  if (income > 0) {
    const ratio = spending / income;
    f3 = Math.round(Math.max(0, Math.min(1, (1 - ratio) / 0.3)) * 15);
  }

  // 4. Emergency buffer (15 pts): one month of spending in balances.
  const avgSpend = averageMonthlySpending(state, now);
  const bal = totalBalance(state);
  const bufferMonths = avgSpend > 0 ? bal / avgSpend : 3;
  const f4 = Math.round(Math.min(1, Math.max(0, bufferMonths / 1)) * 15);

  // 5. Bills (15 pts): penalise overdue bills.
  const bills = billsForMonth(state, key, now);
  const overdue = bills.filter((b) => b.status === 'overdue');
  const f5 = Math.max(0, 15 - overdue.length * 7);

  const score = Math.max(0, Math.min(100, f1 + f2 + f3 + f4 + f5));
  const grade = score >= 85 ? 'Excellent' : score >= 70 ? 'Good' : score >= 50 ? 'Fair' : 'Needs work';
  const tone: ScoreResult['tone'] =
    score >= 85 ? 'positive' : score >= 70 ? 'primary' : score >= 50 ? 'accent' : 'negative';

  const worstBudget = bp[0];
  const f1Tip =
    income <= 0
      ? 'Log your income so we can measure how much you keep each month.'
      : savingsRate >= 0.2
        ? `Strong work — you kept ${Math.round(savingsRate * 100)}% of your income this month.`
        : `You kept ${Math.round(savingsRate * 100)}% of income. Aim for 20% by trimming one flexible category.`;
  const f2Tip =
    bp.length === 0
      ? 'Set monthly budgets to keep spending in check.'
      : worstBudget.status === 'over'
        ? `${worstBudget.name} is over budget by ${formatMoney(worstBudget.spent - worstBudget.limit, state.settings.currency)}.`
        : worstBudget.status === 'near'
          ? `${worstBudget.name} is at ${Math.round(worstBudget.pct * 100)}% of its budget — slow down a little.`
          : 'Every budget is within its limit. Keep it up.';
  const f3Tip =
    income <= 0
      ? 'Add your income to compare it against spending.'
      : f3 >= 15
        ? 'Spending is comfortably below your income.'
        : `You have spent ${Math.round((spending / income) * 100)}% of this month's income.`;
  const f4Tip =
    bufferMonths >= 1
      ? `Your balances cover ${bufferMonths.toFixed(1)} months of spending.`
      : `Your balances cover ${bufferMonths.toFixed(1)} months of spending. Build toward one full month.`;
  const f5Tip =
    overdue.length > 0
      ? `Pay ${overdue.length} overdue bill${overdue.length === 1 ? '' : 's'} to recover points.`
      : 'No overdue bills — nice work.';

  const factors: ScoreFactor[] = [
    { key: 'savings', label: 'Savings rate', detail: income > 0 ? `${Math.round(savingsRate * 100)}% of income kept` : 'No income logged yet', points: f1, max: 30, tip: f1Tip },
    { key: 'budgets', label: 'Budget discipline', detail: budgetDetail, points: f2, max: 25, tip: f2Tip },
    { key: 'balance', label: 'Spending vs income', detail: income > 0 ? `${Math.round((spending / income) * 100)}% of income spent` : 'No income logged yet', points: f3, max: 15, tip: f3Tip },
    { key: 'buffer', label: 'Emergency buffer', detail: `${bufferMonths.toFixed(1)} months covered`, points: f4, max: 15, tip: f4Tip },
    { key: 'bills', label: 'Bills on time', detail: overdue.length > 0 ? `${overdue.length} overdue` : 'Nothing overdue', points: f5, max: 15, tip: f5Tip },
  ];

  const weakest = [...factors].sort((a, b) => a.points / a.max - b.points / b.max)[0];
  const topTip = weakest && weakest.points < weakest.max ? weakest.tip : 'Keep it up — your finances look healthy this month.';

  return { score, grade, tone, factors, topTip };
}

// ---------- Time series ----------

// Granularity options used on the Insights charts.
export type PeriodMode = 'daily' | 'weekly' | 'monthly';

export interface CashflowPoint {
  key: string;
  label: string;
  fullLabel: string;
  income: number;
  expense: number;
  net: number;
  start: Date;
  end: Date;
}

interface Bucket {
  key: string;
  label: string;
  fullLabel: string;
  start: Date;
  end: Date;
}

// Creates time buckets for the last 7 days, last 8 weeks, or last 6 months.
export function bucketsFor(mode: PeriodMode, now = new Date()): Bucket[] {
  const out: Bucket[] = [];
  if (mode === 'daily') {
    const today = startOfDay(now);
    for (let i = 6; i >= 0; i--) {
      const start = addDays(today, -i);
      const end = addDays(start, 1);
      out.push({
        key: `d_${start.getTime()}`,
        label: WEEKDAYS_SHORT[start.getDay()],
        fullLabel: formatDayShort(start),
        start,
        end,
      });
    }
  } else if (mode === 'weekly') {
    const weekStart = startOfWeek(now);
    for (let i = 7; i >= 0; i--) {
      const start = addDays(weekStart, -7 * i);
      const end = addDays(start, 7);
      out.push({
        key: `w_${start.getTime()}`,
        label: formatDayShort(start),
        fullLabel: `Week of ${formatDayShort(start)}`,
        start,
        end,
      });
    }
  } else {
    for (let i = 5; i >= 0; i--) {
      const start = startOfMonth(addMonths(now, -i));
      const end = addMonths(start, 1);
      out.push({
        key: `m_${start.getTime()}`,
        label: MONTHS_SHORT[start.getMonth()],
        fullLabel: `${MONTHS[start.getMonth()]} ${start.getFullYear()}`,
        start,
        end,
      });
    }
  }
  return out;
}

// Computes income, spending, and net totals for each time bucket.
export function cashflowSeries(state: AppState, mode: PeriodMode, now = new Date()): CashflowPoint[] {
  return bucketsFor(mode, now).map((b) => {
    const s = summarize(filterRange(state.transactions, b.start, b.end));
    return {
      key: b.key,
      label: b.label,
      fullLabel: b.fullLabel,
      income: s.income,
      expense: s.expenses,
      net: s.income - s.expenses,
      start: b.start,
      end: b.end,
    };
  });
}

// Totals all points in a cashflow series into one Summary object.
export function periodSummary(points: CashflowPoint[]): Summary {
  let income = 0;
  let expense = 0;
  for (const p of points) {
    income += p.income;
    expense += p.expense;
  }
  return { income, expenses: expense, savings: 0, transfers: 0, fees: 0, net: income - expense, count: points.length };
}

export interface TrendPoint {
  label: string;
  fullLabel: string;
  value: number;
}

/** Works backwards from current wallet balances to estimate the total balance at the end of each bucket. */
export function balanceTrend(state: AppState, mode: PeriodMode, now = new Date()): TrendPoint[] {
  const current = totalBalance(state);
  const buckets = bucketsFor(mode, now);
  return buckets.map((b) => {
    let laterDelta = 0;
    for (const tx of state.transactions) {
      if (new Date(tx.date).getTime() >= b.end.getTime()) laterDelta += txTotalDelta(tx);
    }
    return { label: b.label, fullLabel: b.fullLabel, value: current - laterDelta };
  });
}

// Returns the readable range label for a chart period mode.
export function periodLabel(mode: PeriodMode): string {
  if (mode === 'daily') return 'Last 7 days';
  if (mode === 'weekly') return 'Last 8 weeks';
  return 'Last 6 months';
}

// ---------- Breakdowns ----------

// One slice in the spending or income category breakdown chart.
export interface CategorySlice {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  total: number;
  pct: number;
  count: number;
}

// Groups spending or income transactions by category and sorts largest first.
export function categoryBreakdown(txs: Transaction[], type: 'expense' | 'income' = 'expense'): CategorySlice[] {
  const totals: Record<string, { total: number; count: number }> = {};
  let grand = 0;
  for (const tx of txs) {
    if (type === 'expense') {
      if (!isSpendingTx(tx)) continue;
    } else if (tx.type !== 'income') {
      continue;
    }
    const value = tx.type === 'expense' ? tx.amount + (tx.fee ?? 0) : tx.amount;
    if (!totals[tx.categoryId]) totals[tx.categoryId] = { total: 0, count: 0 };
    totals[tx.categoryId].total += value;
    totals[tx.categoryId].count += 1;
    grand += value;
  }
  return Object.keys(totals)
    .map((id) => {
      const cat = getCategory(id);
      return {
        categoryId: id,
        name: cat.name,
        color: cat.color,
        icon: cat.icon,
        total: totals[id].total,
        count: totals[id].count,
        pct: grand > 0 ? totals[id].total / grand : 0,
      };
    })
    .sort((a, b) => b.total - a.total);
}

export interface WalletUsage {
  wallet: Wallet;
  spent: number;
  received: number;
  pct: number;
}

// Totals money spent and received per wallet in a date range.
export function walletUsage(state: AppState, from: Date, to: Date): WalletUsage[] {
  const txs = filterRange(state.transactions, from, to);
  const rows = state.wallets.map((wallet) => {
    let spent = 0;
    let received = 0;
    for (const tx of txs) {
      if (tx.type === 'expense' && tx.walletId === wallet.id) spent += tx.amount + (tx.fee ?? 0);
      else if (tx.type === 'transfer' && tx.walletId === wallet.id) spent += tx.fee ?? 0;
      else if (tx.type === 'income' && tx.walletId === wallet.id) received += tx.amount;
    }
    return { wallet, spent, received, pct: 0 };
  });
  const max = Math.max(1, ...rows.map((r) => r.spent));
  return rows.map((r) => ({ ...r, pct: r.spent / max })).sort((a, b) => b.spent - a.spent);
}

// ---------- Insights ----------

// A short plain-English tip or observation shown on the Insights screen.
export interface Insight {
  id: string;
  icon: string;
  tone: 'positive' | 'negative' | 'warning' | 'info' | 'primary';
  text: string;
}

// Generates up to 6 helpful insights from recent spending, budgets, savings, bills, and habits.
export function insights(state: AppState, now = new Date()): Insight[] {
  const out: Insight[] = [];
  const currency = state.settings.currency;
  const key = monthKeyOf(now);
  const monthTxs = monthTransactions(state, key);
  const ms = summarize(monthTxs);

  // 1. 30-day spending trend
  const last30 = summarize(filterRange(state.transactions, addDays(startOfDay(now), -29), addDays(startOfDay(now), 1)));
  const prev30 = summarize(
    filterRange(state.transactions, addDays(startOfDay(now), -59), addDays(startOfDay(now), -29)),
  );
  if (prev30.expenses > 0 && last30.expenses > 0) {
    const change = (last30.expenses - prev30.expenses) / prev30.expenses;
    const pct = Math.abs(Math.round(change * 100));
    if (pct >= 3) {
      out.push({
        id: 'trend30',
        icon: change > 0 ? 'trending-up' : 'trending-down',
        tone: change > 0 ? 'warning' : 'positive',
        text:
          change > 0
            ? `Spending is up ${pct}% over the last 30 days (${formatMoney(last30.expenses, currency, { compact: true })}).`
            : `Spending is down ${pct}% over the last 30 days — nice discipline.`,
      });
    }
  }

  // 2. Top category this month
  const slices = categoryBreakdown(monthTxs, 'expense');
  if (slices.length > 0) {
    const top = slices[0];
    out.push({
      id: 'topcat',
      icon: top.icon,
      tone: 'info',
      text: `${top.name} is your top category at ${Math.round(top.pct * 100)}% of spending (${formatMoney(top.total, currency, { compact: true })}).`,
    });
  }

  // 3. Budget alert
  const bp = budgetProgress(state, key, now);
  if (bp.length > 0) {
    const worst = bp[0];
    if (worst.status === 'over') {
      out.push({
        id: 'budget',
        icon: 'alert-circle',
        tone: 'negative',
        text: `${worst.name} is over budget by ${formatMoney(worst.spent - worst.limit, currency)}.`,
      });
    } else if (worst.status === 'near') {
      out.push({
        id: 'budget',
        icon: 'pie-chart',
        tone: 'warning',
        text: `You've used ${Math.round(worst.pct * 100)}% of your ${worst.name} budget with ${worst.daysLeft} day${worst.daysLeft === 1 ? '' : 's'} left.`,
      });
    }
  }

  // 4. Savings progress
  if (ms.savings > 0) {
    out.push({
      id: 'savings',
      icon: 'shield-checkmark',
      tone: 'positive',
      text: `You've moved ${formatMoney(ms.savings, currency)} into savings goals this month.`,
    });
  }

  // 5. Bills
  const bills = billsForMonth(state, key, now);
  const overdue = bills.filter((b) => b.status === 'overdue');
  if (overdue.length > 0) {
    out.push({
      id: 'bills',
      icon: 'warning',
      tone: 'negative',
      text: `${overdue.length} bill${overdue.length === 1 ? '' : 's'} overdue: ${overdue.map((b) => b.bill.name).join(', ')}.`,
    });
  } else {
    const next = bills.find((b) => !b.paid);
    if (next) {
      out.push({
        id: 'bills',
        icon: 'calendar-outline',
        tone: 'info',
        text: `${next.bill.name} (${formatMoney(next.bill.amount, currency, { compact: true })}) is ${relativeDueLabel(next.dueDate, now)}.`,
      });
    }
  }

  // 6. Weekday pattern from the last 30 days
  const byDay = [0, 0, 0, 0, 0, 0, 0];
  const weekdayOccurrences = [0, 0, 0, 0, 0, 0, 0];
  const start30 = addDays(startOfDay(now), -29);
  for (let i = 0; i < 30; i++) {
    weekdayOccurrences[addDays(start30, i).getDay()] += 1;
  }
  for (const tx of filterRange(state.transactions, start30, addDays(startOfDay(now), 1))) {
    if (isSpendingTx(tx)) {
      const d = new Date(tx.date);
      byDay[d.getDay()] += tx.amount + (tx.fee ?? 0);
    }
  }
  let topDay = -1;
  let topAvg = 0;
  for (let i = 0; i < 7; i++) {
    const avg = byDay[i] / Math.max(1, weekdayOccurrences[i]);
    if (avg > topAvg) {
      topAvg = avg;
      topDay = i;
    }
  }
  if (topDay >= 0 && topAvg > 0) {
    out.push({
      id: 'weekday',
      icon: 'sparkles',
      tone: 'primary',
      text: `${WEEKDAYS_FULL[topDay]}s are your heaviest spending day — about ${formatMoney(topAvg, currency, { compact: true })} on average.`,
    });
  }

  // 7. Month-end projection
  if (ms.expenses > 0) {
    const dayOfMonth = now.getDate();
    const dim = daysInMonth(now);
    const projected = (ms.expenses / dayOfMonth) * dim;
    if (dayOfMonth >= 3 && dayOfMonth < dim) {
      out.push({
        id: 'projection',
        icon: 'speedometer',
        tone: 'info',
        text: `At this pace you'll spend about ${formatMoney(projected, currency, { compact: true })} by the end of ${MONTHS[now.getMonth()]}.`,
      });
    }
  }

  return out.slice(0, 6);
}

// ---------- Misc helpers ----------

// Computes how much total balance changed over the past `days` days (amount and percent).
export function balanceChange(state: AppState, days: number, now = new Date()): { delta: number; pct: number } {
  const cutoff = addDays(startOfDay(now), -days);
  let laterDelta = 0;
  for (const tx of state.transactions) {
    if (new Date(tx.date).getTime() >= cutoff.getTime()) laterDelta += txTotalDelta(tx);
  }
  const current = totalBalance(state);
  const before = current - laterDelta;
  const delta = current - before;
  const pct = before !== 0 ? delta / Math.abs(before) : 0;
  return { delta, pct };
}

// Counts SMS alerts waiting for the user to confirm or dismiss.
export function pendingSms(state: AppState): number {
  return state.smsAlerts.filter((a) => a.status === 'pending').length;
}

// Bundles the main dashboard metrics for the current month in one call.
export function overview(state: AppState, now = new Date()) {
  const key = monthKeyOf(now);
  const summary = monthSummary(state, key);
  const budgets = budgetProgress(state, key, now);
  const bills = billsForMonth(state, key, now);
  const goals = goalsProgress(state, now);
  const score = spendingScore(state, now);
  const change = balanceChange(state, 30, now);
  return { key, summary, budgets, bills, goals, score, change };
}

// Shorthand wrapper around formatCompactNumber.
export function compact(value: number): string {
  return formatCompactNumber(value);
}
