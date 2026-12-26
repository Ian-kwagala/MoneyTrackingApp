// Insights tab presenting cash flow charts, balance trend, spending score breakdown, category donut, wallet usage, and tips.
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation, type CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fonts, toneColor, useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import {
  Card,
  Chip,
  IconBadge,
  ProgressBar,
  Screen,
  SectionHeader,
  SegmentedControl,
  type IconName,
} from '../components/ui';
import { AreaChart, BarChart, ChartLegend, DonutChart, ScoreRing } from '../components/charts';
import {
  balanceTrend,
  cashflowSeries,
  categoryBreakdown,
  filterRange,
  insights,
  periodLabel,
  periodSummary,
  spendingScore,
  totalBalance,
  walletUsage,
  type PeriodMode,
} from '../lib/selectors';
import { formatCompactNumber, formatMoney } from '../lib/format';
import type { RootStackParamList, TabParamList } from '../navigation/types';

type AnalyticsNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList, 'Insights'>,
  NativeStackNavigationProp<RootStackParamList>
>;

// Shows charts and plain-English insights across daily (7d), weekly (8w), or monthly (6m) ranges.
export function AnalyticsScreen() {
  const theme = useTheme();
  const navigation = useNavigation<AnalyticsNavProp>();
  const { state } = useApp();
  const currency = state.settings.currency;
  // Keep `now` stable unless app state updates so memoized calculations stay consistent.
  const now = useMemo(() => new Date(), [state]);

  const [mode, setMode] = useState<PeriodMode>('weekly');
  const [breakdownType, setBreakdownType] = useState<'expense' | 'income'>('expense');

  // Build chart series and summary numbers for the selected time range.
  const series = useMemo(() => cashflowSeries(state, mode, now), [state, mode, now]);
  const summary = useMemo(() => periodSummary(series), [series]);
  const trend = useMemo(() => balanceTrend(state, mode, now), [state, mode, now]);
  const rangeFrom = series[0]?.start ?? now;
  const rangeTo = series[series.length - 1]?.end ?? now;
  const txsInRange = useMemo(
    () => filterRange(state.transactions, rangeFrom, rangeTo),
    [state.transactions, rangeFrom, rangeTo],
  );
  const slices = useMemo(() => categoryBreakdown(txsInRange, breakdownType), [txsInRange, breakdownType]);
  const usage = useMemo(
    () => walletUsage(state, rangeFrom, rangeTo).filter((u) => u.spent > 0 || u.received > 0),
    [state, rangeFrom, rangeTo],
  );
  const score = useMemo(() => spendingScore(state, now), [state, now]);
  const tips = useMemo(() => insights(state, now), [state, now]);

  // Keep the top 5 categories as separate donut slices and group the rest into "Others".
  const scoreColor = toneColor(theme, score.tone);
  const sliceTotal = slices.reduce((s, x) => s + x.total, 0);
  const donutData = slices.slice(0, 5).map((s) => ({ label: s.name, value: s.total, color: s.color }));
  if (slices.length > 5) {
    const rest = slices.slice(5).reduce((s, x) => s + x.total, 0);
    donutData.push({ label: 'Others', value: rest, color: theme.textFaint });
  }
  const maxSlice = Math.max(1, ...slices.map((s) => s.total));
  const hasSeries = summary.income > 0 || summary.expenses > 0;

  const factorColor = (ratio: number) =>
    ratio >= 0.8 ? theme.positive : ratio >= 0.5 ? theme.accent : theme.negative;

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14 }}>
          <Text style={{ fontFamily: fonts.extrabold, fontSize: 26, color: theme.text, letterSpacing: -0.5 }}>
            Insights
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: theme.textMuted, marginTop: 2 }}>
            Where your money comes from and goes
          </Text>
        </View>

        <View style={{ paddingHorizontal: 20 }}>
          <SegmentedControl
            options={[
              { label: 'Daily', value: 'daily' },
              { label: 'Weekly', value: 'weekly' },
              { label: 'Monthly', value: 'monthly' },
            ]}
            value={mode}
            onChange={setMode}
          />

          {/* Summary */}
          <Card style={{ marginTop: 14 }}>
            <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted }}>
              Net cash flow · {periodLabel(mode).toLowerCase()}
            </Text>
            <Text
              style={{
                fontFamily: fonts.extrabold,
                fontSize: 30,
                letterSpacing: -0.9,
                color: summary.net >= 0 ? theme.text : theme.negative,
                marginTop: 4,
              }}
            >
              {summary.net >= 0 ? '+' : '-'}
              {formatMoney(Math.abs(summary.net), currency)}
            </Text>
            <View style={{ flexDirection: 'row', marginTop: 16, gap: 10 }}>
              <View style={{ flex: 1, backgroundColor: theme.positiveSoft, borderRadius: 16, padding: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name="arrow-down-circle" size={14} color={theme.positive} />
                  <Text style={{ fontFamily: fonts.semibold, fontSize: 11.5, color: theme.positive }}>
                    Income
                  </Text>
                </View>
                <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: theme.text, marginTop: 4 }} numberOfLines={1}>
                  {formatMoney(summary.income, currency, { compact: true })}
                </Text>
              </View>
              <View style={{ flex: 1, backgroundColor: theme.surfaceAlt, borderRadius: 16, padding: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name="arrow-up-circle" size={14} color={theme.textMuted} />
                  <Text style={{ fontFamily: fonts.semibold, fontSize: 11.5, color: theme.textMuted }}>
                    Spending
                  </Text>
                </View>
                <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: theme.text, marginTop: 4 }} numberOfLines={1}>
                  {formatMoney(summary.expenses, currency, { compact: true })}
                </Text>
              </View>
            </View>
          </Card>

          {/* Cash flow chart */}
          <Card style={{ marginTop: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 15.5, color: theme.text }}>
                Income vs spending
              </Text>
              <ChartLegend
                items={[
                  { label: 'In', color: theme.dark ? theme.accent : '#F3B450' },
                  { label: 'Out', color: theme.primary },
                ]}
              />
            </View>
            {hasSeries ? (
              <BarChart
                data={series.map((p) => ({ label: p.label, income: p.income, expense: p.expense }))}
                height={168}
                showIncome
              />
            ) : (
              <View style={{ alignItems: 'center', paddingVertical: 28 }}>
                <Ionicons name="bar-chart-outline" size={28} color={theme.textFaint} />
                <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: theme.textMuted, marginTop: 8 }}>
                  No activity in this period yet.
                </Text>
              </View>
            )}
          </Card>

          {/* Balance trend */}
          <Card style={{ marginTop: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Text style={{ fontFamily: fonts.bold, fontSize: 15.5, color: theme.text }}>
                  Balance trend
                </Text>
                <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted, marginTop: 2 }}>
                  Total across all wallets
                </Text>
              </View>
              <Text style={{ fontFamily: fonts.extrabold, fontSize: 16, color: theme.text }}>
                {formatMoney(totalBalance(state), currency, { compact: true })}
              </Text>
            </View>
            <View style={{ marginTop: 12 }}>
              <AreaChart
                data={trend.map((t) => ({ label: t.label, value: t.value }))}
                height={134}
                color={theme.primaryBright}
              />
            </View>
          </Card>

          {/* Spending score */}
          <Card style={{ marginTop: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <ScoreRing score={score.score} size={92} stroke={10} color={scoreColor}>
                <Text style={{ fontFamily: fonts.extrabold, fontSize: 26, color: theme.text, letterSpacing: -0.7 }}>
                  {score.score}
                </Text>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 10, color: theme.textFaint, marginTop: -2 }}>
                  / 100
                </Text>
              </ScoreRing>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted }}>
                  Spending score
                </Text>
                <Text style={{ fontFamily: fonts.extrabold, fontSize: 20, color: scoreColor, marginTop: 1 }}>
                  {score.grade}
                </Text>
                <Text style={{ fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: theme.textMuted, marginTop: 4 }}>
                  {score.topTip}
                </Text>
              </View>
            </View>

            <View style={{ height: 1, backgroundColor: theme.border, marginVertical: 16 }} />

            {score.factors.map((f, i) => {
              const ratio = f.max > 0 ? f.points / f.max : 0;
              return (
                <View key={f.key} style={{ marginBottom: i === score.factors.length - 1 ? 0 : 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontFamily: fonts.bold, fontSize: 13.5, color: theme.text }}>{f.label}</Text>
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted }}>
                      <Text style={{ fontFamily: fonts.bold, color: factorColor(ratio) }}>{f.points}</Text>/{f.max} pts
                    </Text>
                  </View>
                  <View style={{ marginTop: 6 }}>
                    <ProgressBar value={ratio} color={factorColor(ratio)} height={6} />
                  </View>
                  <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted, marginTop: 5 }}>
                    {f.detail}
                  </Text>
                </View>
              );
            })}
          </Card>

          {/* Category breakdown */}
          <Card style={{ marginTop: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 15.5, color: theme.text }}>
                By category
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Chip
                  label="Spending"
                  size="sm"
                  selected={breakdownType === 'expense'}
                  onPress={() => setBreakdownType('expense')}
                />
                <Chip
                  label="Income"
                  size="sm"
                  selected={breakdownType === 'income'}
                  onPress={() => setBreakdownType('income')}
                />
              </View>
            </View>

            {slices.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 22 }}>
                <Ionicons name="pie-chart-outline" size={28} color={theme.textFaint} />
                <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: theme.textMuted, marginTop: 8 }}>
                  Nothing to break down for this period.
                </Text>
              </View>
            ) : (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                  <DonutChart
                    data={donutData}
                    size={140}
                    thickness={20}
                    centerTop={formatCompactNumber(sliceTotal)}
                    centerBottom={breakdownType === 'expense' ? 'spent' : 'earned'}
                  />
                  <View style={{ flex: 1, gap: 7 }}>
                    {donutData.map((d) => (
                      <View key={d.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                        <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: d.color }} />
                        <Text
                          style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.text, flex: 1 }}
                          numberOfLines={1}
                        >
                          {d.label}
                        </Text>
                        <Text style={{ fontFamily: fonts.bold, fontSize: 12.5, color: theme.textMuted }}>
                          {sliceTotal > 0 ? Math.round((d.value / sliceTotal) * 100) : 0}%
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>

                <View style={{ height: 1, backgroundColor: theme.border, marginVertical: 14 }} />

                {slices.slice(0, 6).map((s, i) => (
                  <Pressable
                    key={s.categoryId}
                    onPress={() =>
                      navigation.navigate('Transactions', {
                        categoryId: s.categoryId,
                        type: breakdownType,
                        title: s.name,
                      })
                    }
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      marginBottom: i === Math.min(5, slices.length - 1) ? 0 : 12,
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <IconBadge name={s.icon as IconName} color={s.color} size={36} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontFamily: fonts.bold, fontSize: 13.5, color: theme.text }} numberOfLines={1}>
                          {s.name}
                        </Text>
                        <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: theme.text }}>
                          {formatMoney(s.total, currency, { compact: true })}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 }}>
                        <View style={{ flex: 1 }}>
                          <ProgressBar value={s.total / maxSlice} color={s.color} height={5} />
                        </View>
                        <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint, width: 76, textAlign: 'right' }}>
                          {s.count} txn{s.count === 1 ? '' : 's'} · {Math.round(s.pct * 100)}%
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                ))}
              </>
            )}
          </Card>

          {/* Wallet usage */}
          {usage.length > 0 ? (
            <View style={{ marginTop: 22 }}>
              <SectionHeader title="Spent by wallet" />
              <Card>
                {usage.map((u, i) => (
                  <View key={u.wallet.id} style={{ marginBottom: i === usage.length - 1 ? 0 : 14 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <IconBadge name={u.wallet.icon as IconName} color={u.wallet.color} size={34} />
                      <Text style={{ fontFamily: fonts.bold, fontSize: 13.5, color: theme.text, flex: 1 }} numberOfLines={1}>
                        {u.wallet.name}
                      </Text>
                      <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: theme.text }}>
                        {formatMoney(u.spent, currency, { compact: true })}
                      </Text>
                    </View>
                    <View style={{ marginTop: 7 }}>
                      <ProgressBar value={u.pct} color={u.wallet.color} height={6} />
                    </View>
                  </View>
                ))}
              </Card>
            </View>
          ) : null}

          {/* Insights */}
          {tips.length > 0 ? (
            <View style={{ marginTop: 22 }}>
              <SectionHeader title="Smart insights" />
              <Card padded={16}>
                {tips.map((t, i) => (
                  <View
                    key={t.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      gap: 11,
                      marginBottom: i === tips.length - 1 ? 0 : 14,
                    }}
                  >
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 12,
                        backgroundColor: `${toneColor(theme, t.tone)}22`,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name={t.icon as IconName} size={17} color={toneColor(theme, t.tone)} />
                    </View>
                    <Text style={{ flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 20, color: theme.text }}>
                      {t.text}
                    </Text>
                  </View>
                ))}
              </Card>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}
