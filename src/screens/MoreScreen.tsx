// More tab acting as a hub to Budgets, Goals, Bills, SMS Capture, All Transactions, Wallets, and Settings.
import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation, type CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fonts, radius, useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import { Badge, Card, IconBadge, Screen, SectionHeader, type IconName } from '../components/ui';
import { budgetTotals, overview, pendingSms } from '../lib/selectors';
import { formatMoney, initials, monthLabel } from '../lib/format';
import type { RootStackParamList, TabParamList } from '../navigation/types';

type MoreNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList, 'More'>,
  NativeStackNavigationProp<RootStackParamList>
>;

// Reusable menu link row with a tinted icon, title, subtitle, optional status badge, and arrow.
function MenuRow({
  icon,
  color,
  title,
  subtitle,
  badge,
  onPress,
}: {
  icon: IconName;
  color: string;
  title: string;
  subtitle?: string;
  badge?: { label: string; tone: 'positive' | 'negative' | 'warning' | 'info' | 'neutral' | 'primary' };
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 11,
        paddingHorizontal: 10,
        borderRadius: 16,
        backgroundColor: pressed ? theme.surfaceAlt : 'transparent',
      })}
    >
      <IconBadge name={icon} color={color} size={40} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: fonts.bold, fontSize: 14.5, color: theme.text }}>{title}</Text>
        {subtitle ? (
          <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted, marginTop: 2 }} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {badge ? <Badge label={badge.label} tone={badge.tone} /> : null}
      <Ionicons name="chevron-forward" size={17} color={theme.textFaint} />
    </Pressable>
  );
}

// Menu screen showing the user's profile card, monthly snapshot, and links to extra tools.
export function MoreScreen() {
  const theme = useTheme();
  const navigation = useNavigation<MoreNavProp>();
  const { state } = useApp();
  const currency = state.settings.currency;
  const now = useMemo(() => new Date(), [state]);

  const ov = useMemo(() => overview(state, now), [state, now]);
  const pending = pendingSms(state);
  const goals = ov.goals;
  const totalSaved = goals.reduce((s, g) => s + g.goal.saved, 0);
  const unpaidBills = ov.bills.filter((b) => !b.paid).length;
  const overdueBills = ov.bills.filter((b) => b.status === 'overdue').length;
  const bt = budgetTotals(ov.budgets);

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14 }}>
          <Text style={{ fontFamily: fonts.extrabold, fontSize: 26, color: theme.text, letterSpacing: -0.5 }}>
            More
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: theme.textMuted, marginTop: 2 }}>
            Tools, profile and preferences
          </Text>
        </View>

        <View style={{ paddingHorizontal: 20 }}>
          {/* Profile */}
          <Card onPress={() => navigation.navigate('Settings')} padded={16}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: 27,
                  backgroundColor: theme.primary,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontFamily: fonts.extrabold, fontSize: 19, color: theme.onPrimary }}>
                  {initials(state.settings.name)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 16.5, color: theme.text }} numberOfLines={1}>
                  {state.settings.name || 'Your profile'}
                </Text>
                <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 2 }}>
                  {currency} · {state.wallets.length} wallets · {state.transactions.length} transactions
                </Text>
              </View>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 13,
                  backgroundColor: theme.surfaceAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="settings-outline" size={18} color={theme.textMuted} />
              </View>
            </View>
          </Card>

          {/* At a glance */}
          <Card style={{ marginTop: 14 }} padded={16}>
            <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: theme.textMuted, marginBottom: 10 }}>
              {monthLabel(ov.key)} at a glance
            </Text>
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint }}>Income</Text>
                <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: theme.positive, marginTop: 2 }} numberOfLines={1}>
                  {formatMoney(ov.summary.income, currency, { compact: true })}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint }}>Spent</Text>
                <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: theme.text, marginTop: 2 }} numberOfLines={1}>
                  {formatMoney(ov.summary.expenses, currency, { compact: true })}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint }}>Saved</Text>
                <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: theme.primary, marginTop: 2 }} numberOfLines={1}>
                  {formatMoney(ov.summary.savings, currency, { compact: true })}
                </Text>
              </View>
            </View>
          </Card>

          {/* Money tools */}
          <View style={{ marginTop: 22 }}>
            <SectionHeader title="Money tools" />
            <Card padded={6}>
              <MenuRow
                icon="pie-chart"
                color="#F2994A"
                title="Budgets"
                subtitle={
                  ov.budgets.length > 0
                    ? `${ov.budgets.length} budget${ov.budgets.length === 1 ? '' : 's'} · ${Math.round(bt.pct * 100)}% used this month`
                    : 'Set monthly limits by category'
                }
                onPress={() => navigation.navigate('Budgets')}
              />
              <MenuRow
                icon="flag"
                color="#2F80ED"
                title="Savings goals"
                subtitle={
                  goals.length > 0
                    ? `${goals.length} goal${goals.length === 1 ? '' : 's'} · ${formatMoney(totalSaved, currency, { compact: true })} saved`
                    : 'Save toward something that matters'
                }
                onPress={() => navigation.navigate('Goals')}
              />
              <MenuRow
                icon="receipt"
                color="#9B6BF2"
                title="Bills"
                subtitle={
                  ov.bills.length > 0
                    ? overdueBills > 0
                      ? `${overdueBills} overdue · ${unpaidBills} unpaid this month`
                      : unpaidBills > 0
                        ? `${unpaidBills} bill${unpaidBills === 1 ? '' : 's'} left to pay this month`
                        : 'All bills paid this month'
                    : 'Track rent, utilities and subscriptions'
                }
                badge={overdueBills > 0 ? { label: `${overdueBills} overdue`, tone: 'negative' } : undefined}
                onPress={() => navigation.navigate('Bills')}
              />
              <MenuRow
                icon="chatbubble-ellipses"
                color="#EFA63A"
                title="SMS capture"
                subtitle={
                  state.settings.autoCapture
                    ? `Auto-capture on${pending > 0 ? ` · ${pending} alert${pending === 1 ? '' : 's'} to review` : ''}`
                    : `Auto-capture off${pending > 0 ? ` · ${pending} to review` : ''}`
                }
                badge={pending > 0 ? { label: `${pending} new`, tone: 'warning' } : undefined}
                onPress={() => navigation.navigate('SmsCapture')}
              />
              <MenuRow
                icon="list"
                color="#0E9F6E"
                title="All transactions"
                subtitle={`${state.transactions.length} entries · search and filter`}
                onPress={() => navigation.navigate('Transactions')}
              />
            </Card>
          </View>

          {/* Preferences */}
          <View style={{ marginTop: 22 }}>
            <SectionHeader title="Preferences" />
            <Card padded={6}>
              <MenuRow
                icon="settings"
                color="#64748B"
                title="Settings"
                subtitle="Name, currency, appearance, data"
                onPress={() => navigation.navigate('Settings')}
              />
              <MenuRow
                icon="wallet"
                color="#274690"
                title="Manage wallets"
                subtitle={`${state.wallets.length} wallet${state.wallets.length === 1 ? '' : 's'} connected`}
                onPress={() => navigation.navigate('Wallets')}
              />
            </Card>
          </View>

          {/* Footer */}
          <View style={{ alignItems: 'center', marginTop: 26, gap: 6 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor: theme.surface,
                borderRadius: radius.pill,
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderWidth: 1,
                borderColor: theme.border,
              }}
            >
              <Ionicons name="lock-closed" size={13} color={theme.primary} />
              <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: theme.textMuted }}>
                Your data stays on this device
              </Text>
            </View>
            <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint }}>
              Pesa 1.0.0 · Every wallet, one clear picture.
            </Text>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}
