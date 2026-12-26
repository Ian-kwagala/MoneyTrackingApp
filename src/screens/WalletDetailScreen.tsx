// Detail screen for a single wallet showing its balance card, monthly stats, actions, and transaction list.
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fonts, inkFor, useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import { useToast } from '../components/Toast';
import {
  AppButton,
  Card,
  ConfirmInline,
  EmptyState,
  IconButton,
  Screen,
  SectionHeader,
  type IconName,
} from '../components/ui';
import { WalletFormSheet } from '../components/WalletFormSheet';
import { TransactionRow } from '../components/TransactionRow';
import { TransactionDetailSheet } from '../components/TransactionDetailSheet';
import { WALLET_KINDS } from '../lib/categories';
import { formatMoney, monthKeyOf } from '../lib/format';
import { monthTransactions, sortByDateDesc } from '../lib/selectors';
import type { Transaction, TxType } from '../types';
import type { RootStackParamList } from '../navigation/types';

// Displays one wallet's full details and lets the user edit it or delete it (when it has no transactions).
export function WalletDetailScreen() {
  const theme = useTheme();
  const toast = useToast();
  const route = useRoute<RouteProp<RootStackParamList, 'WalletDetail'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { state, deleteWallet } = useApp();
  const { walletId } = route.params;
  const currency = state.settings.currency;

  const [editOpen, setEditOpen] = useState(false);
  const [detailTx, setDetailTx] = useState<Transaction | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const wallet = state.wallets.find((w) => w.id === walletId);

  // Collect all transactions where this wallet was either the source or destination.
  const txs = useMemo(
    () =>
      sortByDateDesc(
        state.transactions.filter((t) => t.walletId === walletId || t.toWalletId === walletId),
      ),
    [state.transactions, walletId],
  );

  // Calculate this month's money in, money out, and net change for this wallet.
  const monthKey = monthKeyOf(new Date());
  const stats = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    for (const tx of monthTransactions(state, monthKey)) {
      const totalAmt = tx.amount + (tx.fee ?? 0);
      if (tx.type === 'income' && tx.walletId === walletId) inflow += tx.amount;
      else if (tx.type === 'expense' && tx.walletId === walletId) outflow += totalAmt;
      else if (tx.type === 'transfer') {
        if (tx.walletId === walletId) outflow += totalAmt;
        if (tx.toWalletId === walletId) inflow += tx.amount;
      }
    }
    return { inflow, outflow, net: inflow - outflow };
  }, [state, monthKey, walletId]);

  // Show a friendly fallback screen if the wallet was deleted or missing.
  if (!wallet) {
    return (
      <Screen>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8 }}>
          <IconButton name="chevron-back" variant="surface" onPress={() => navigation.goBack()} />
        </View>
        <EmptyState
          icon="wallet-outline"
          title="Wallet not found"
          message="This wallet may have been removed."
        />
      </Screen>
    );
  }

  const ink = inkFor(wallet.color);
  const overlay = ink === '#FFFFFF' ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.08)';
  const meta = WALLET_KINDS[wallet.kind];
  const hasTx = txs.length > 0;
  const canDelete = !hasTx && state.wallets.length > 1;

  const actions: { label: string; icon: IconName; type: TxType; color: string }[] = [
    { label: 'Expense', icon: 'arrow-up', type: 'expense', color: theme.negative },
    { label: 'Income', icon: 'arrow-down', type: 'income', color: theme.positive },
    { label: 'Transfer', icon: 'swap-horizontal', type: 'transfer', color: theme.info },
  ];

  // Header content rendered above the scrollable transaction list.
  const header = (
    <View>
      {/* Wallet hero */}
      <View
        style={{
          backgroundColor: wallet.color,
          borderRadius: 28,
          padding: 20,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            position: 'absolute',
            width: 180,
            height: 180,
            borderRadius: 90,
            backgroundColor: overlay,
            top: -70,
            right: -45,
          }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 15,
              backgroundColor: overlay,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name={wallet.icon as IconName} size={22} color={ink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: ink }} numberOfLines={1}>
              {wallet.name}
            </Text>
            <Text
              style={{
                fontFamily: fonts.semibold,
                fontSize: 12.5,
                color: ink,
                opacity: 0.72,
                marginTop: 1,
              }}
              numberOfLines={1}
            >
              {wallet.number ? `${wallet.number} · ` : ''}
              {meta.label}
            </Text>
          </View>
        </View>
        <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: ink, opacity: 0.72, marginTop: 18 }}>
          Available balance
        </Text>
        <Text
          style={{
            fontFamily: fonts.extrabold,
            fontSize: 32,
            letterSpacing: -1,
            color: ink,
            marginTop: 2,
          }}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatMoney(wallet.balance, currency)}
        </Text>
      </View>

      {/* Quick actions */}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        {actions.map((a) => (
          <Pressable
            key={a.type}
            onPress={() => navigation.navigate('AddTransaction', { type: a.type, walletId: wallet.id })}
            style={({ pressed }) => ({
              flex: 1,
              backgroundColor: theme.surface,
              borderWidth: 1,
              borderColor: theme.border,
              borderRadius: 18,
              paddingVertical: 12,
              alignItems: 'center',
              gap: 6,
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 11,
                backgroundColor: `${a.color}22`,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={a.icon} size={17} color={a.color} />
            </View>
            <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: theme.text }}>{a.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Month stats */}
      <Card style={{ marginTop: 14 }} padded={16}>
        <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: theme.textMuted, marginBottom: 10 }}>
          This month
        </Text>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint }}>Money in</Text>
            <Text style={{ fontFamily: fonts.bold, fontSize: 14.5, color: theme.positive, marginTop: 2 }}>
              +{formatMoney(stats.inflow, currency, { compact: true })}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint }}>Money out</Text>
            <Text style={{ fontFamily: fonts.bold, fontSize: 14.5, color: theme.text, marginTop: 2 }}>
              -{formatMoney(stats.outflow, currency, { compact: true })}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint }}>Net</Text>
            <Text
              style={{
                fontFamily: fonts.bold,
                fontSize: 14.5,
                color: stats.net >= 0 ? theme.positive : theme.negative,
                marginTop: 2,
              }}
            >
              {stats.net >= 0 ? '+' : '-'}
              {formatMoney(Math.abs(stats.net), currency, { compact: true })}
            </Text>
          </View>
        </View>
      </Card>

      {/* Transactions header */}
      <View style={{ marginTop: 22 }}>
        <SectionHeader
          title={`Transactions${txs.length > 0 ? ` · ${txs.length}` : ''}`}
          actionLabel={txs.length > 6 ? 'See all' : undefined}
          onAction={
            txs.length > 6
              ? () => navigation.navigate('Transactions', { walletId: wallet.id, title: wallet.name })
              : undefined
          }
        />
      </View>
    </View>
  );

  // Footer content below the list holding the wallet delete action.
  const footer = (
    <View style={{ marginTop: 22 }}>
      {confirmDelete ? (
        <ConfirmInline
          message={`Delete "${wallet.name}"? This can't be undone.`}
          confirmLabel="Delete wallet"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            deleteWallet(wallet.id);
            toast.show('Wallet deleted', { tone: 'success', icon: 'trash-outline' });
            navigation.goBack();
          }}
        />
      ) : (
        <>
          <AppButton
            title="Delete wallet"
            icon="trash-outline"
            variant="danger"
            size="sm"
            disabled={!canDelete}
            onPress={() => setConfirmDelete(true)}
          />
          {!canDelete ? (
            <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textFaint, marginTop: 8 }}>
              {hasTx
                ? 'Wallets with transactions cannot be deleted. Delete their transactions first.'
                : 'You need at least one wallet.'}
            </Text>
          ) : null}
        </>
      )}
    </View>
  );

  return (
    <Screen>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: 12,
          gap: 12,
        }}
      >
        <IconButton name="chevron-back" variant="surface" onPress={() => navigation.goBack()} accessibilityLabel="Go back" />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.extrabold, fontSize: 20, color: theme.text, letterSpacing: -0.4 }} numberOfLines={1}>
            {wallet.name}
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 1 }}>
            {meta.short} wallet
          </Text>
        </View>
        <IconButton
          name="create-outline"
          variant="surface"
          onPress={() => setEditOpen(true)}
          accessibilityLabel="Edit wallet"
        />
      </View>

      <FlatList
        data={txs}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TransactionRow tx={item} onPress={() => setDetailTx(item)} showDate hideWallet />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <Card padded={8}>
            <EmptyState
              icon="receipt-outline"
              title="No transactions yet"
              message={`Expenses, income and transfers linked to ${wallet.name} will show up here.`}
              actionLabel="Add transaction"
              onAction={() => navigation.navigate('AddTransaction', { walletId: wallet.id })}
            />
          </Card>
        }
        ListFooterComponent={footer}
        ItemSeparatorComponent={() => (
          <View style={{ height: 1, backgroundColor: theme.border, marginLeft: 54 }} />
        )}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      />

      <WalletFormSheet visible={editOpen} onClose={() => setEditOpen(false)} wallet={wallet} />
      <TransactionDetailSheet tx={detailTx} visible={!!detailTx} onClose={() => setDetailTx(null)} />
    </Screen>
  );
}
