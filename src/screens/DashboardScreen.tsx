// Home dashboard screen giving a quick snapshot of balances, actions, score, alerts, budgets, bills, goals, and recent activity.
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useNavigation, type CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fonts, radius, shadows, toneColor, useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import { useToast } from '../components/Toast';
import {
  AppButton,
  Card,
  EmptyState,
  IconBadge,
  ProgressBar,
  Screen,
  SectionHeader,
  type IconName,
} from '../components/ui';
import { BarChart, ScoreRing } from '../components/charts';
import { TransactionRow } from '../components/TransactionRow';
import { TransactionDetailSheet } from '../components/TransactionDetailSheet';
import {
  billStatusLabel,
  budgetStatusColor,
  cashflowSeries,
  goalsProgress,
  overview,
  pendingSms,
  sortByDateDesc,
  totalBalance,
  upcomingBills,
  type BillStatus,
} from '../lib/selectors';
import {
  firstName,
  formatFullDate,
  formatMoney,
  greeting,
  initials,
  monthLabel,
} from '../lib/format';
import type { Transaction } from '../types';
import type { RootStackParamList, TabParamList } from '../navigation/types';

// Combined navigation type allowing jumps to both tab screens and root stack screens.
type DashboardNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

// Main Home tab showing the user's financial overview for the current month.
export function DashboardScreen() {
  const theme = useTheme();
  const navigation = useNavigation<DashboardNavProp>();
  const toast = useToast();
  const { state, payBill } = useApp();
  const [hideBalance, setHideBalance] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [detailTx, setDetailTx] = useState<Transaction | null>(null);

  // Keep `now` stable between renders and refresh it when data changes or the user pulls to refresh.
  const now = useMemo(() => new Date(), [state, refreshTick]);
  const currency = state.settings.currency;
  const ov = useMemo(() => overview(state, now), [state, now]);
  const total = totalBalance(state);
  const pending = pendingSms(state);
  const billsDue = useMemo(() => upcomingBills(state, now, 3), [state, now]);
  const goals = useMemo(() => goalsProgress(state, now).slice(0, 4), [state, now]);
  const week = useMemo(() => cashflowSeries(state, 'daily', now), [state, now]);
  const recent = useMemo(() => sortByDateDesc(state.transactions).slice(0, 5), [state]);

  const scoreColor = toneColor(theme, ov.score.tone);
  const weekSpent = week.reduce((s, p) => s + p.expense, 0);
  // Sum spending from 8 to 14 days ago so we can compare it against the last 7 days.
  const prevWeekSpent = useMemo(() => {
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13);
    const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    let sum = 0;
    for (const tx of state.transactions) {
      const t = new Date(tx.date).getTime();
      if (t >= from.getTime() && t < to.getTime() && tx.type === 'expense' && tx.categoryId !== 'savings') {
        sum += tx.amount + (tx.fee ?? 0);
      }
    }
    return sum;
  }, [state, now]);

  // Handles pull-to-refresh by updating the date anchor and showing a brief confirmation toast.
  const onRefresh = () => {
    setRefreshing(true);
    setRefreshTick((t) => t + 1);
    setTimeout(() => {
      setRefreshing(false);
      toast.show('Everything is up to date', { tone: 'success', icon: 'checkmark-circle' });
    }, 650);
  };

  // Records a bill payment right from the Home screen.
  const handlePayBill = (b: BillStatus) => {
    const tx = payBill(b.bill.id);
    if (tx) {
      toast.show(`${b.bill.name} marked as paid`, { tone: 'success', icon: 'checkmark-circle' });
    } else {
      toast.show('Could not pay this bill', { tone: 'error' });
    }
  };

  // Masks balances when the user taps the eye icon in the hero card.
  const money = (v: number) => (hideBalance ? '••••' : formatMoney(v, currency, { compact: true }));

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 28 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {/* Header */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 20,
            paddingTop: 8,
            paddingBottom: 16,
            gap: 10,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted }}>
              {formatFullDate(now)}
            </Text>
            <Text
              style={{
                fontFamily: fonts.extrabold,
                fontSize: 23,
                color: theme.text,
                letterSpacing: -0.5,
                marginTop: 2,
              }}
              numberOfLines={1}
            >
              {greeting(now)}, {firstName(state.settings.name)}
            </Text>
          </View>
          <Pressable
            onPress={() => navigation.navigate('SmsCapture')}
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              backgroundColor: theme.surface,
              borderWidth: 1,
              borderColor: theme.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={20} color={theme.text} />
            {pending > 0 ? (
              <View
                style={{
                  position: 'absolute',
                  top: 6,
                  right: 6,
                  minWidth: 16,
                  height: 16,
                  borderRadius: 8,
                  paddingHorizontal: 3,
                  backgroundColor: theme.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontFamily: fonts.bold, fontSize: 9.5, color: theme.onAccent }}>
                  {pending}
                </Text>
              </View>
            ) : null}
          </Pressable>
          <Pressable
            onPress={() => navigation.navigate('Settings')}
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              backgroundColor: theme.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontFamily: fonts.bold, fontSize: 14.5, color: theme.onPrimary }}>
              {initials(state.settings.name)}
            </Text>
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: 20 }}>
          {/* Balance hero */}
          <LinearGradient
            colors={[theme.heroFrom, theme.heroTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: 28,
              padding: 20,
              overflow: 'hidden',
              ...(theme.dark ? {} : shadows.hero),
            }}
          >
            <View
              style={{
                position: 'absolute',
                width: 190,
                height: 190,
                borderRadius: 95,
                backgroundColor: 'rgba(255,255,255,0.07)',
                top: -70,
                right: -50,
              }}
            />
            <View
              style={{
                position: 'absolute',
                width: 120,
                height: 120,
                borderRadius: 60,
                backgroundColor: 'rgba(255,255,255,0.05)',
                bottom: -50,
                left: -20,
              }}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: theme.heroMuted }}>
                Total balance · {state.wallets.length} wallet{state.wallets.length === 1 ? '' : 's'}
              </Text>
              <Pressable
                onPress={() => setHideBalance((v) => !v)}
                hitSlop={10}
                accessibilityLabel={hideBalance ? 'Show balances' : 'Hide balances'}
              >
                <Ionicons name={hideBalance ? 'eye-off-outline' : 'eye-outline'} size={19} color={theme.heroMuted} />
              </Pressable>
            </View>
            <Text
              style={{
                fontFamily: fonts.extrabold,
                fontSize: 33,
                letterSpacing: -1,
                color: theme.heroText,
                marginTop: 6,
              }}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {hideBalance ? '••••••••' : formatMoney(total, currency)}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  backgroundColor: theme.heroChip,
                  paddingHorizontal: 9,
                  paddingVertical: 5,
                  borderRadius: radius.pill,
                }}
              >
                <Ionicons
                  name={ov.change.delta >= 0 ? 'trending-up' : 'trending-down'}
                  size={13}
                  color={theme.heroText}
                />
                <Text style={{ fontFamily: fonts.bold, fontSize: 11.5, color: theme.heroText }}>
                  {ov.change.pct >= 0 ? '+' : ''}
                  {(ov.change.pct * 100).toFixed(1)}%
                </Text>
              </View>
              <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.heroMuted }}>
                vs 30 days ago
              </Text>
            </View>

            <View
              style={{
                height: 1,
                backgroundColor: 'rgba(255,255,255,0.16)',
                marginVertical: 16,
              }}
            />
            <View style={{ flexDirection: 'row' }}>
              {[
                { label: 'Income', value: ov.summary.income, icon: 'arrow-down-circle' as IconName },
                { label: 'Spent', value: ov.summary.expenses, icon: 'arrow-up-circle' as IconName },
                { label: 'Saved', value: ov.summary.savings, icon: 'shield-checkmark' as IconName },
              ].map((item) => (
                <View key={item.label} style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name={item.icon} size={12} color={theme.heroMuted} />
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 11.5, color: theme.heroMuted }}>
                      {item.label}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontFamily: fonts.bold,
                      fontSize: 14.5,
                      color: theme.heroText,
                      marginTop: 3,
                    }}
                    numberOfLines={1}
                  >
                    {money(item.value)}
                  </Text>
                </View>
              ))}
            </View>
            <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.heroMuted, marginTop: 12 }}>
              {monthLabel(ov.key)} so far
            </Text>
          </LinearGradient>

          {/* Quick actions */}
          <View style={{ flexDirection: 'row', marginTop: 18, gap: 10 }}>
            {[
              { label: 'Expense', icon: 'arrow-up' as IconName, color: theme.negative, onPress: () => navigation.navigate('AddTransaction', { type: 'expense' }) },
              { label: 'Income', icon: 'arrow-down' as IconName, color: theme.positive, onPress: () => navigation.navigate('AddTransaction', { type: 'income' }) },
              { label: 'Transfer', icon: 'swap-horizontal' as IconName, color: theme.info, onPress: () => navigation.navigate('AddTransaction', { type: 'transfer' }) },
              { label: 'SMS inbox', icon: 'chatbubble-ellipses' as IconName, color: theme.accent, onPress: () => navigation.navigate('SmsCapture') },
            ].map((a) => (
              <Pressable
                key={a.label}
                onPress={a.onPress}
                style={({ pressed }) => ({
                  flex: 1,
                  alignItems: 'center',
                  gap: 7,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <View
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 19,
                    backgroundColor: theme.surface,
                    borderWidth: 1,
                    borderColor: theme.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 12,
                      backgroundColor: `${a.color}22`,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name={a.icon} size={18} color={a.color} />
                  </View>
                </View>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 11.5, color: theme.textMuted }}>
                  {a.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Spending score */}
          <Card
            style={{ marginTop: 18 }}
            onPress={() => navigation.navigate('Insights')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <ScoreRing score={ov.score.score} size={82} stroke={9} color={scoreColor}>
                <Text style={{ fontFamily: fonts.extrabold, fontSize: 23, color: theme.text, letterSpacing: -0.6 }}>
                  {ov.score.score}
                </Text>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 9.5, color: theme.textFaint, marginTop: -2 }}>
                  / 100
                </Text>
              </ScoreRing>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: theme.textMuted }}>
                  Spending score
                </Text>
                <Text style={{ fontFamily: fonts.extrabold, fontSize: 18, color: scoreColor, marginTop: 1 }}>
                  {ov.score.grade}
                </Text>
                <Text
                  style={{
                    fontFamily: fonts.regular,
                    fontSize: 12.5,
                    lineHeight: 17.5,
                    color: theme.textMuted,
                    marginTop: 4,
                  }}
                  numberOfLines={2}
                >
                  {ov.score.topTip}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.textFaint} />
            </View>
          </Card>

          {/* Pending SMS alert */}
          {pending > 0 ? (
            <Pressable
              onPress={() => navigation.navigate('SmsCapture')}
              style={({ pressed }) => ({
                marginTop: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                backgroundColor: theme.accentSoft,
                borderRadius: radius.lg,
                padding: 14,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <IconBadge name="chatbubble-ellipses" color={theme.accent} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: theme.text }}>
                  {pending} money alert{pending === 1 ? '' : 's'} need{pending === 1 ? 's' : ''} review
                </Text>
                <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 1 }}>
                  Confirm to log {pending === 1 ? 'it' : 'them'} as transactions
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.warning} />
            </Pressable>
          ) : null}

          {/* Budgets */}
          <View style={{ marginTop: 26 }}>
            <SectionHeader
              title="Budgets"
              actionLabel="See all"
              onAction={() => navigation.navigate('Budgets')}
            />
            <Card padded={16}>
              {ov.budgets.length === 0 ? (
                <EmptyState
                  icon="pie-chart-outline"
                  title="No budgets yet"
                  message="Set monthly limits for the categories you care about."
                  actionLabel="Create a budget"
                  onAction={() => navigation.navigate('Budgets')}
                />
              ) : (
                ov.budgets.slice(0, 3).map((b, i) => {
                  const color = toneColor(theme, budgetStatusColor(b.status));
                  return (
                    <View key={b.budget.id} style={{ marginBottom: i === Math.min(2, ov.budgets.length - 1) ? 0 : 14 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <IconBadge name={b.icon as IconName} color={b.color} size={36} />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: theme.text }}>
                            {b.name}
                          </Text>
                          <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted, marginTop: 1 }}>
                            {formatMoney(b.spent, currency)} of {formatMoney(b.limit, currency)}
                          </Text>
                        </View>
                        <Text style={{ fontFamily: fonts.bold, fontSize: 14, color }}>
                          {Math.round(b.pct * 100)}%
                        </Text>
                      </View>
                      <View style={{ marginTop: 8 }}>
                        <ProgressBar value={b.pct} color={color} height={7} />
                      </View>
                    </View>
                  );
                })
              )}
            </Card>
          </View>

          {/* Bills */}
          {state.bills.length > 0 ? (
            <View style={{ marginTop: 26 }}>
              <SectionHeader
                title="Bills due"
                actionLabel="See all"
                onAction={() => navigation.navigate('Bills')}
              />
              <Card padded={16}>
                {billsDue.length === 0 ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <IconBadge name="checkmark-circle" color={theme.positive} size={40} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: theme.text }}>
                        All bills paid
                      </Text>
                      <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 1 }}>
                        Nothing left to pay this month.
                      </Text>
                    </View>
                  </View>
                ) : (
                  billsDue.map((b, i) => {
                    const tone =
                      b.status === 'overdue' ? 'negative' : b.status === 'due-soon' ? 'warning' : 'info';
                    const c = toneColor(theme, tone);
                    return (
                      <View
                        key={b.bill.id}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 10,
                          marginBottom: i === billsDue.length - 1 ? 0 : 12,
                        }}
                      >
                        <IconBadge name={b.bill.icon as IconName} color={b.bill.color} size={38} />
                        <Pressable
                          style={{ flex: 1 }}
                          onPress={() => navigation.navigate('Bills')}
                        >
                          <Text
                            style={{ fontFamily: fonts.bold, fontSize: 13.5, color: theme.text }}
                            numberOfLines={1}
                          >
                            {b.bill.name}
                          </Text>
                          <Text style={{ fontFamily: fonts.semibold, fontSize: 11.5, color: c, marginTop: 1 }}>
                            {billStatusLabel(b, now)}
                          </Text>
                        </Pressable>
                        <View style={{ alignItems: 'flex-end', gap: 5 }}>
                          <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: theme.text }}>
                            {formatMoney(b.bill.amount, currency, { compact: true })}
                          </Text>
                          <Pressable
                            onPress={() => handlePayBill(b)}
                            style={({ pressed }) => ({
                              paddingHorizontal: 11,
                              paddingVertical: 5,
                              borderRadius: radius.pill,
                              backgroundColor: theme.primarySoft,
                              opacity: pressed ? 0.7 : 1,
                            })}
                          >
                            <Text style={{ fontFamily: fonts.bold, fontSize: 11.5, color: theme.primary }}>
                              Mark paid
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  })
                )}
              </Card>
            </View>
          ) : null}

          {/* Goals */}
          {goals.length > 0 ? (
            <View style={{ marginTop: 26 }}>
              <SectionHeader
                title="Savings goals"
                actionLabel="See all"
                onAction={() => navigation.navigate('Goals')}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 12, paddingRight: 4 }}
              >
                {goals.map((g) => (
                  <Card
                    key={g.goal.id}
                    padded={15}
                    style={{ width: 196 }}
                    onPress={() => navigation.navigate('Goals')}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <IconBadge name={g.goal.icon as IconName} color={g.goal.color} size={38} />
                      <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: g.goal.color }}>
                        {Math.round(Math.min(1, g.pct) * 100)}%
                      </Text>
                    </View>
                    <Text
                      style={{ fontFamily: fonts.bold, fontSize: 14, color: theme.text, marginTop: 10 }}
                      numberOfLines={1}
                    >
                      {g.goal.name}
                    </Text>
                    <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textMuted, marginTop: 2 }}>
                      {formatMoney(g.goal.saved, currency, { compact: true })} of{' '}
                      {formatMoney(g.goal.target, currency, { compact: true })}
                    </Text>
                    <View style={{ marginTop: 9 }}>
                      <ProgressBar value={g.pct} color={g.goal.color} height={6} />
                    </View>
                  </Card>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* This week */}
          <View style={{ marginTop: 26 }}>
            <SectionHeader
              title="This week"
              actionLabel="Insights"
              onAction={() => navigation.navigate('Insights')}
            />
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                <View>
                  <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted }}>
                    Spent in the last 7 days
                  </Text>
                  <Text style={{ fontFamily: fonts.extrabold, fontSize: 22, color: theme.text, letterSpacing: -0.5, marginTop: 2 }}>
                    {formatMoney(weekSpent, currency)}
                  </Text>
                </View>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    backgroundColor: weekSpent <= prevWeekSpent ? theme.positiveSoft : theme.warningSoft,
                    paddingHorizontal: 9,
                    paddingVertical: 5,
                    borderRadius: radius.pill,
                  }}
                >
                  <Ionicons
                    name={weekSpent <= prevWeekSpent ? 'trending-down' : 'trending-up'}
                    size={13}
                    color={weekSpent <= prevWeekSpent ? theme.positive : theme.warning}
                  />
                  <Text
                    style={{
                      fontFamily: fonts.bold,
                      fontSize: 11.5,
                      color: weekSpent <= prevWeekSpent ? theme.positive : theme.warning,
                    }}
                  >
                    {prevWeekSpent > 0
                      ? `${Math.abs(Math.round(((weekSpent - prevWeekSpent) / prevWeekSpent) * 100))}% vs prior week`
                      : 'New week'}
                  </Text>
                </View>
              </View>
              <View style={{ marginTop: 14 }}>
                <BarChart
                  data={week.map((p) => ({ label: p.label, expense: p.expense }))}
                  height={132}
                  showIncome={false}
                  highlightLast
                />
              </View>
            </Card>
          </View>

          {/* Recent activity */}
          <View style={{ marginTop: 26 }}>
            <SectionHeader
              title="Recent activity"
              actionLabel="See all"
              onAction={() => navigation.navigate('Transactions')}
            />
            <Card padded={16}>
              {recent.length === 0 ? (
                <EmptyState
                  icon="receipt-outline"
                  title="No transactions yet"
                  message="Log your first income or expense, or capture a money SMS."
                  actionLabel="Add transaction"
                  onAction={() => navigation.navigate('AddTransaction')}
                />
              ) : (
                recent.map((tx, i) => (
                  <View key={tx.id}>
                    <TransactionRow tx={tx} onPress={() => setDetailTx(tx)} />
                    {i < recent.length - 1 ? (
                      <View style={{ height: 1, backgroundColor: theme.border, marginLeft: 54 }} />
                    ) : null}
                  </View>
                ))
              )}
            </Card>
          </View>

          {state.transactions.length === 0 ? (
            <View style={{ marginTop: 18 }}>
              <AppButton
                title="Add your first transaction"
                icon="add"
                fullWidth
                onPress={() => navigation.navigate('AddTransaction')}
              />
            </View>
          ) : null}
        </View>
      </ScrollView>

      <TransactionDetailSheet tx={detailTx} visible={!!detailTx} onClose={() => setDetailTx(null)} />
    </Screen>
  );
}
