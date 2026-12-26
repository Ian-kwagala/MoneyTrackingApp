// Wallets tab showing the combined balance, how money is split across wallets, and this month's inflow/outflow.
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation, type CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fonts, radius, useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import {
  AppButton,
  Card,
  Divider,
  IconBadge,
  IconButton,
  Screen,
  type IconName,
} from '../components/ui';
import { WalletFormSheet } from '../components/WalletFormSheet';
import { WALLET_KINDS } from '../lib/categories';
import { formatMoney, monthKeyOf } from '../lib/format';
import { monthTransactions, totalBalance } from '../lib/selectors';
import type { RootStackParamList, TabParamList } from '../navigation/types';

type WalletsNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList, 'Wallets'>,
  NativeStackNavigationProp<RootStackParamList>
>;

// Displays every tracked wallet with quick actions to add income, transfer money, or create a wallet.
export function WalletsScreen() {
  const theme = useTheme();
  const navigation = useNavigation<WalletsNavProp>();
  const { state } = useApp();
  const currency = state.settings.currency;
  const [addOpen, setAddOpen] = useState(false);

  const total = totalBalance(state);
  const monthKey = monthKeyOf(new Date());

  // Calculate this month's money in and money out for each wallet.
  const stats = useMemo(() => {
    const map: Record<string, { inflow: number; outflow: number }> = {};
    for (const w of state.wallets) map[w.id] = { inflow: 0, outflow: 0 };
    for (const tx of monthTransactions(state, monthKey)) {
      const totalAmt = tx.amount + (tx.fee ?? 0);
      if (tx.type === 'income') {
        if (map[tx.walletId]) map[tx.walletId].inflow += tx.amount;
      } else if (tx.type === 'expense') {
        if (map[tx.walletId]) map[tx.walletId].outflow += totalAmt;
      } else {
        if (map[tx.walletId]) map[tx.walletId].outflow += totalAmt;
        if (tx.toWalletId && map[tx.toWalletId]) map[tx.toWalletId].inflow += tx.amount;
      }
    }
    return map;
  }, [state, monthKey]);

  // Used to size each colored segment in the balance distribution bar.
  const positiveTotal = state.wallets.reduce((s, w) => s + Math.max(0, w.balance), 0);

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 20,
            paddingTop: 8,
            paddingBottom: 14,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.extrabold, fontSize: 26, color: theme.text, letterSpacing: -0.5 }}>
              Wallets
            </Text>
            <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: theme.textMuted, marginTop: 2 }}>
              {state.wallets.length} wallet{state.wallets.length === 1 ? '' : 's'} · all in {currency}
            </Text>
          </View>
          <IconButton
            name="add"
            variant="soft"
            color={theme.primary}
            size={24}
            onPress={() => setAddOpen(true)}
            accessibilityLabel="Add wallet"
          />
        </View>

        <View style={{ paddingHorizontal: 20 }}>
          {/* Total + distribution */}
          <Card>
            <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted }}>
              Total across all wallets
            </Text>
            <Text
              style={{
                fontFamily: fonts.extrabold,
                fontSize: 30,
                letterSpacing: -0.9,
                color: theme.text,
                marginTop: 4,
              }}
            >
              {formatMoney(total, currency)}
            </Text>

            <View style={{ flexDirection: 'row', gap: 4, marginTop: 16, height: 9 }}>
              {positiveTotal > 0 ? (
                state.wallets.map((w) =>
                  w.balance > 0 ? (
                    <View
                      key={w.id}
                      style={{
                        flex: w.balance,
                        backgroundColor: w.color,
                        borderRadius: 5,
                      }}
                    />
                  ) : null,
                )
              ) : (
                <View style={{ flex: 1, backgroundColor: theme.surfaceHigh, borderRadius: 5 }} />
              )}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 }}>
              {state.wallets.map((w) => (
                <View key={w.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: w.color }} />
                  <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted }}>
                    {w.name}{' '}
                    <Text style={{ fontFamily: fonts.bold, color: theme.text }}>
                      {positiveTotal > 0 ? Math.round((Math.max(0, w.balance) / positiveTotal) * 100) : 0}%
                    </Text>
                  </Text>
                </View>
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <AppButton
                title="Record income"
                icon="arrow-down"
                variant="secondary"
                size="sm"
                style={{ flex: 1 }}
                onPress={() => navigation.navigate('AddTransaction', { type: 'income' })}
              />
              <AppButton
                title="Transfer"
                icon="swap-horizontal"
                variant="outline"
                size="sm"
                style={{ flex: 1 }}
                onPress={() => navigation.navigate('AddTransaction', { type: 'transfer' })}
              />
            </View>
          </Card>

          {/* Wallet list */}
          <View style={{ gap: 12, marginTop: 16 }}>
            {state.wallets.map((w) => {
              const st = stats[w.id] ?? { inflow: 0, outflow: 0 };
              const meta = WALLET_KINDS[w.kind];
              return (
                <Card key={w.id} padded={16} onPress={() => navigation.navigate('WalletDetail', { walletId: w.id })}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <IconBadge name={w.icon as IconName} color={w.color} size={46} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ fontFamily: fonts.bold, fontSize: 15.5, color: theme.text }} numberOfLines={1}>
                        {w.name}
                      </Text>
                      <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted, marginTop: 2 }} numberOfLines={1}>
                        {w.number ? `${w.number} · ` : ''}
                        {meta.short}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontFamily: fonts.extrabold, fontSize: 16, color: theme.text, letterSpacing: -0.3 }}>
                        {formatMoney(w.balance, currency)}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2 }}>
                        <Text style={{ fontFamily: fonts.semibold, fontSize: 11.5, color: theme.textFaint }}>
                          Details
                        </Text>
                        <Ionicons name="chevron-forward" size={12} color={theme.textFaint} />
                      </View>
                    </View>
                  </View>
                  <Divider style={{ marginVertical: 12 }} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Ionicons name="arrow-down-circle" size={14} color={theme.positive} />
                      <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted }}>
                        In{' '}
                        <Text style={{ fontFamily: fonts.bold, color: theme.positive }}>
                          {formatMoney(st.inflow, currency, { compact: true })}
                        </Text>
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Ionicons name="arrow-up-circle" size={14} color={theme.textMuted} />
                      <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted }}>
                        Out{' '}
                        <Text style={{ fontFamily: fonts.bold, color: theme.text }}>
                          {formatMoney(st.outflow, currency, { compact: true })}
                        </Text>
                      </Text>
                    </View>
                    <Text
                      style={{
                        marginLeft: 'auto',
                        fontFamily: fonts.medium,
                        fontSize: 11.5,
                        color: theme.textFaint,
                      }}
                    >
                      this month
                    </Text>
                  </View>
                </Card>
              );
            })}
          </View>

          {/* Add wallet */}
          <Pressable
            onPress={() => setAddOpen(true)}
            style={({ pressed }) => ({
              marginTop: 14,
              height: 56,
              borderRadius: radius.xl,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: theme.borderStrong,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Ionicons name="add-circle-outline" size={20} color={theme.primary} />
            <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: theme.primary }}>
              Add another wallet
            </Text>
          </Pressable>

          <Text
            style={{
              fontFamily: fonts.medium,
              fontSize: 12,
              lineHeight: 18,
              color: theme.textFaint,
              textAlign: 'center',
              marginTop: 14,
              paddingHorizontal: 12,
            }}
          >
            Balances update automatically whenever you log an expense, income or transfer.
          </Text>
        </View>
      </ScrollView>

      <WalletFormSheet visible={addOpen} onClose={() => setAddOpen(false)} />
    </Screen>
  );
}
