// Quick command-line sanity check script for the SMS parser, demo seed data, and selector calculations.
// Run with: npx tsx scripts/check.ts
import { createSeedState } from '../src/lib/seed';
import { getSampleSms, parseMoneySms } from '../src/lib/smsParser';
import {
  balanceTrend,
  budgetProgress,
  budgetTotals,
  cashflowSeries,
  categoryBreakdown,
  goalsProgress,
  insights,
  monthSummary,
  overview,
  spendingScore,
  totalBalance,
} from '../src/lib/selectors';
import { formatMoney, monthKeyOf } from '../src/lib/format';

const now = new Date();

// ---------- Test the SMS parser on built-in sample alerts ----------
console.log('=== SMS PARSER ===');
const samples = getSampleSms(now);
let failures = 0;
for (const s of samples) {
  const p = parseMoneySms(s.raw, s.sender, now);
  const ok = s.expected === 'none' ? p === null : p !== null && p.direction === s.expected;
  if (!ok) failures++;
  console.log(
    `${ok ? 'OK  ' : 'FAIL'} ${s.label.padEnd(18)} ->`,
    p
      ? `${p.direction} ${p.currency} ${p.amount} fee=${p.fee} bal=${p.balance} cp=${p.counterparty} ref=${p.reference} action=${p.action} prov=${p.provider} conf=${p.confidence} date=${p.date}`
      : 'null',
  );
}
// Extra parser cases
const extras: [string, string][] = [
  ['AirtelMoney', 'You have sent K150.00 to JOHN BANDA (0977123456). Your new balance is K1,100.00. Fee: K2.00. TID: MP261222.1500.D44120.'],
  ['MTNMoMo', 'You have received UGX 50,000 from JOHN DOE (256772123456) on 2026-12-22 10:15:22. Your new balance is UGX 250,000. Transaction ID: 1234567890. Financial Transaction Id: 987654321.'],
  ['Airtel', 'Airtel Money: Send money across East Africa at the lowest rates! Dial *185#. Terms apply.'],
  ['Bank', 'Dear Customer, your account 1234****5678 has been debited with UGX 45,000.00 on 22-Dec-2026. Available balance UGX 1,200,000.00. Ref: TXN88921.'],
  ['MTNMoMo', 'Payment of UGX 12,000 to NAKASERO MARKET was successful. New balance: UGX 88,000.'],
  ['MTNMoMo', 'You have received 25,000 UGX from JANE DOE on 22/12/2026 at 4:30 PM. Your balance is 125,000 UGX.'],
];
console.log('--- extras ---');
for (const [sender, raw] of extras) {
  const p = parseMoneySms(raw, sender, now);
  console.log(raw.slice(0, 60).padEnd(62), '->', p ? `${p.direction} ${p.currency} ${p.amount} fee=${p.fee} bal=${p.balance} cp=${p.counterparty} action=${p.action} date=${p.date}` : 'null');
}
console.log('sample failures:', failures);

// ---------- Check demo seed state and monthly totals ----------
console.log('\n=== SEED STATE ===');
const state = createSeedState(now);
console.log('wallets:', state.wallets.map((w) => `${w.name}=${formatMoney(w.balance, 'UGX')}`).join(' | '));
console.log('total balance:', formatMoney(totalBalance(state), 'UGX'));
console.log('tx count:', state.transactions.length);
const key = monthKeyOf(now);
const ms = monthSummary(state, key);
console.log('month summary:', { income: formatMoney(ms.income), expenses: formatMoney(ms.expenses), savings: formatMoney(ms.savings), net: formatMoney(ms.net) });
const prev = monthSummary(state, monthKeyOf(new Date(now.getFullYear(), now.getMonth() - 1, 15)));
console.log('prev month:', { income: formatMoney(prev.income), expenses: formatMoney(prev.expenses), savings: formatMoney(prev.savings) });

// ---------- Check budgets, goals, spending score, and overview ----------
console.log('\n=== BUDGETS ===');
const bp = budgetProgress(state, key, now);
for (const b of bp) {
  console.log(`${b.name.padEnd(16)} ${formatMoney(b.spent).padStart(16)} / ${formatMoney(b.limit).padStart(16)}  ${(b.pct * 100).toFixed(0)}%  ${b.status}  dailyLeft=${Math.round(b.dailyLeft)}`);
}
console.log('totals:', budgetTotals(bp));

console.log('\n=== GOALS ===');
for (const g of goalsProgress(state, now)) {
  console.log(`${g.goal.name.padEnd(16)} saved=${formatMoney(g.goal.saved)} target=${formatMoney(g.goal.target)} pct=${(g.pct * 100).toFixed(0)}% daysLeft=${g.daysLeft} monthlyNeeded=${g.monthlyNeeded ? Math.round(g.monthlyNeeded) : '-'}`);
}

console.log('\n=== SCORE ===');
const score = spendingScore(state, now);
console.log(score.score, score.grade, score.tone, '| topTip:', score.topTip);
for (const f of score.factors) console.log(`  ${f.label.padEnd(20)} ${f.points}/${f.max}  ${f.detail}  | ${f.tip}`);

console.log('\n=== OVERVIEW ===');
const ov = overview(state, now);
console.log('bills:', ov.bills.map((b) => `${b.bill.name}:${b.status}(${b.daysUntil}d)`).join(', '));
console.log('change30d:', ov.change);

// ---------- Check chart time series and category breakdowns ----------
console.log('\n=== SERIES (monthly) ===');
for (const p of cashflowSeries(state, 'monthly', now)) {
  console.log(`${p.fullLabel.padEnd(16)} in=${formatMoney(p.income).padStart(16)} out=${formatMoney(p.expense).padStart(16)} net=${formatMoney(p.net).padStart(16)}`);
}
console.log('\n=== SERIES (daily) ===');
for (const p of cashflowSeries(state, 'daily', now)) console.log(`${p.fullLabel.padEnd(10)} in=${Math.round(p.income)} out=${Math.round(p.expense)}`);
console.log('\n=== SERIES (weekly) ===');
for (const p of cashflowSeries(state, 'weekly', now)) console.log(`${p.fullLabel.padEnd(18)} in=${Math.round(p.income)} out=${Math.round(p.expense)}`);

console.log('\n=== BALANCE TREND (monthly) ===');
console.log(balanceTrend(state, 'monthly', now).map((p) => `${p.label}:${formatMoney(p.value, 'UGX', { compact: true })}`).join(' | '));

console.log('\n=== CATEGORY BREAKDOWN (month) ===');
for (const s of categoryBreakdown(state.transactions.filter((t) => monthKeyOf(new Date(t.date)) === key), 'expense')) {
  console.log(`${s.name.padEnd(18)} ${formatMoney(s.total).padStart(16)} ${(s.pct * 100).toFixed(1)}% (${s.count})`);
}

// ---------- Check smart insights and seeded SMS alerts ----------
console.log('\n=== INSIGHTS ===');
for (const i of insights(state, now)) console.log(`- [${i.tone}] ${i.text}`);

console.log('\n=== SMS ALERTS ===');
for (const a of state.smsAlerts) console.log(`${a.status.padEnd(12)} auto=${a.auto} ${a.sender} ${a.parsed ? `${a.parsed.direction} ${a.parsed.amount} -> ${a.walletId}/${a.categoryId}` : 'unparsed'}`);

// Compute net deltas per wallet to calibrate opening balances
const deltas: Record<string, number> = {};
for (const w of state.wallets) deltas[w.id] = 0;
for (const tx of state.transactions) {
  const total = tx.amount + (tx.fee ?? 0);
  if (tx.type === 'income') deltas[tx.walletId] += tx.amount;
  else if (tx.type === 'expense') deltas[tx.walletId] -= total;
  else {
    deltas[tx.walletId] -= total;
    if (tx.toWalletId) deltas[tx.toWalletId] += tx.amount;
  }
}
console.log('\n=== DELTAS (6 months) ===');
for (const w of state.wallets) console.log(w.id, Math.round(deltas[w.id]), 'current balance', Math.round(w.balance));
