// Full transaction history screen with search, type/wallet/category filters, totals strip, and day-grouped list.
import React, { useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fonts, useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import {
  AppButton,
  Card,
  Chip,
  EmptyState,
  IconButton,
  Screen,
} from '../components/ui';
import { TransactionRow } from '../components/TransactionRow';
import { TransactionDetailSheet } from '../components/TransactionDetailSheet';
import { WalletPickerSheet } from '../components/pickers';
import { getCategory } from '../lib/categories';
import { dateLabel, formatMoney } from '../lib/format';
import { summarize } from '../lib/selectors';
import type { Transaction, TxType } from '../types';
import type { RootStackParamList } from '../navigation/types';

type TypeFilter = 'all' | TxType;

// Lists all transactions grouped by day and lets users search, filter, and open transaction details.
export function TransactionsScreen() {
  const theme = useTheme();
  const route = useRoute<RouteProp<RootStackParamList, 'Transactions'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const params = route.params ?? {};
  const { state } = useApp();
  const currency = state.settings.currency;

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>(params.type ?? 'all');
  const [walletFilter, setWalletFilter] = useState<string | undefined>(params.walletId);
  const [categoryFilter, setCategoryFilter] = useState<string | undefined>(params.categoryId);
  const [detailTx, setDetailTx] = useState<Transaction | null>(null);
  const [walletOpen, setWalletOpen] = useState(false);

  // Filter and sort transactions whenever the search query, filters, or store data change.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.transactions
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (walletFilter && tx.walletId !== walletFilter && tx.toWalletId !== walletFilter) return false;
        if (categoryFilter && tx.categoryId !== categoryFilter) return false;
        if (q) {
          const walletName = state.wallets.find((w) => w.id === tx.walletId)?.name ?? '';
          const catName = getCategory(tx.categoryId).name;
          const hay = `${tx.note ?? ''} ${catName} ${walletName} ${tx.amount}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [state, query, typeFilter, walletFilter, categoryFilter]);

  // Group the filtered transactions by readable day label ("Today", "Yesterday", date).
  const sections = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const key = dateLabel(tx.date);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(tx);
    }
    return Array.from(map.entries()).map(([title, data]) => ({ title, data }));
  }, [filtered]);

  const totals = useMemo(() => summarize(filtered), [filtered]);
  const hasFilters = Boolean(query.trim() || walletFilter || categoryFilter || typeFilter !== 'all');
  const wallet = state.wallets.find((w) => w.id === walletFilter);
  const category = categoryFilter ? getCategory(categoryFilter) : undefined;
  const title = params.title ?? (wallet ? wallet.name : 'Transactions');

  // Resets the search box and all active filters back to showing everything.
  const clearFilters = () => {
    setQuery('');
    setTypeFilter('all');
    setWalletFilter(undefined);
    setCategoryFilter(undefined);
  };

  const typeOptions: { label: string; value: TypeFilter }[] = [
    { label: 'All', value: 'all' },
    { label: 'Expense', value: 'expense' },
    { label: 'Income', value: 'income' },
    { label: 'Transfer', value: 'transfer' },
  ];

  return (
    <Screen>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: 10,
          gap: 12,
        }}
      >
        <IconButton name="chevron-back" variant="surface" onPress={() => navigation.goBack()} accessibilityLabel="Go back" />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.extrabold, fontSize: 20, color: theme.text, letterSpacing: -0.4 }} numberOfLines={1}>
            {title}
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 1 }}>
            {filtered.length} transaction{filtered.length === 1 ? '' : 's'}
          </Text>
        </View>
        <IconButton
          name="add"
          variant="soft"
          color={theme.primary}
          size={24}
          onPress={() => navigation.navigate('AddTransaction', { walletId: walletFilter, type: params.type })}
          accessibilityLabel="Add transaction"
        />
      </View>

      {/* Search + filters */}
      <View style={{ paddingHorizontal: 20 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: theme.surface,
            borderRadius: 16,
            borderWidth: 1.5,
            borderColor: theme.border,
            paddingHorizontal: 12,
            height: 48,
          }}
        >
          <Ionicons name="search" size={18} color={theme.textFaint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search notes, categories, wallets…"
            placeholderTextColor={theme.textFaint}
            style={{
              flex: 1,
              marginLeft: 8,
              fontFamily: fonts.semibold,
              fontSize: 14,
              color: theme.text,
              paddingVertical: 0,
            }}
            returnKeyType="search"
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={theme.textFaint} />
            </Pressable>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          {typeOptions.map((opt) => (
            <Chip
              key={opt.value}
              label={opt.label}
              size="sm"
              selected={typeFilter === opt.value}
              onPress={() => setTypeFilter(opt.value)}
            />
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <Chip
            label={wallet ? wallet.name : 'All wallets'}
            icon={wallet ? 'close' : 'wallet-outline'}
            size="sm"
            selected={Boolean(wallet)}
            tint={wallet?.color}
            onPress={() => {
              if (wallet) setWalletFilter(undefined);
              else setWalletOpen(true);
            }}
          />
          {wallet ? (
            <Chip
              label="Change wallet"
              icon="swap-horizontal"
              size="sm"
              onPress={() => setWalletOpen(true)}
            />
          ) : null}
          {category ? (
            <Chip
              label={category.name}
              icon="close"
              size="sm"
              selected
              tint={category.color}
              onPress={() => setCategoryFilter(undefined)}
            />
          ) : null}
        </View>

        {/* Totals strip */}
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: theme.surface,
            borderRadius: 18,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: theme.border,
            paddingVertical: 12,
            paddingHorizontal: 14,
            marginTop: 12,
            gap: 8,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 11, color: theme.textFaint }}>Money in</Text>
            <Text style={{ fontFamily: fonts.bold, fontSize: 13.5, color: theme.positive, marginTop: 2 }} numberOfLines={1}>
              +{formatMoney(totals.income, currency, { compact: true })}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 11, color: theme.textFaint }}>Money out</Text>
            <Text style={{ fontFamily: fonts.bold, fontSize: 13.5, color: theme.text, marginTop: 2 }} numberOfLines={1}>
              -{formatMoney(totals.expenses + totals.savings, currency, { compact: true })}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 11, color: theme.textFaint }}>Net</Text>
            <Text
              style={{
                fontFamily: fonts.bold,
                fontSize: 13.5,
                color: totals.net >= 0 ? theme.positive : theme.negative,
                marginTop: 2,
              }}
              numberOfLines={1}
            >
              {totals.net >= 0 ? '+' : '-'}
              {formatMoney(Math.abs(totals.net), currency, { compact: true })}
            </Text>
          </View>
        </View>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        renderSectionHeader={({ section }) => {
          const s = summarize(section.data);
          return (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 8,
                marginTop: 4,
              }}
            >
              <Text style={{ fontFamily: fonts.bold, fontSize: 13.5, color: theme.text }}>{section.title}</Text>
              <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint }}>
                {s.expenses + s.savings > 0 ? `-${formatMoney(s.expenses + s.savings, currency, { compact: true })}` : ''}
                {s.expenses + s.savings > 0 && s.income > 0 ? '  ·  ' : ''}
                {s.income > 0 ? `+${formatMoney(s.income, currency, { compact: true })}` : ''}
              </Text>
            </View>
          );
        }}
        renderItem={({ item, index, section }) => {
          const isFirst = index === 0;
          const isLast = index === section.data.length - 1;
          return (
            <View
              style={{
                backgroundColor: theme.surface,
                borderTopLeftRadius: isFirst ? 20 : 0,
                borderTopRightRadius: isFirst ? 20 : 0,
                borderBottomLeftRadius: isLast ? 20 : 0,
                borderBottomRightRadius: isLast ? 20 : 0,
                paddingHorizontal: 14,
                borderWidth: StyleSheet.hairlineWidth,
                borderBottomWidth: isLast ? StyleSheet.hairlineWidth : 0,
                borderColor: theme.border,
              }}
            >
              <TransactionRow tx={item} onPress={() => setDetailTx(item)} />
              {!isLast ? (
                <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.border, marginLeft: 54 }} />
              ) : null}
            </View>
          );
        }}
        ListEmptyComponent={
          <Card>
            <EmptyState
              icon="search-outline"
              title="No transactions found"
              message={
                hasFilters
                  ? 'Try a different search or clear the filters to see everything.'
                  : 'Log your first income or expense to see it here.'
              }
              actionLabel={hasFilters ? 'Clear filters' : 'Add transaction'}
              onAction={hasFilters ? clearFilters : () => navigation.navigate('AddTransaction')}
            />
          </Card>
        }
        ListFooterComponent={
          sections.length > 0 ? (
            <View style={{ alignItems: 'center', paddingTop: 18 }}>
              {hasFilters ? (
                <AppButton title="Clear filters" variant="ghost" size="sm" icon="close-circle-outline" onPress={clearFilters} />
              ) : (
                <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textFaint }}>
                  That's everything — {state.transactions.length} transactions in total.
                </Text>
              )}
            </View>
          ) : null
        }
      />

      <WalletPickerSheet
        visible={walletOpen}
        onClose={() => setWalletOpen(false)}
        onSelect={setWalletFilter}
        selectedId={walletFilter}
        title="Filter by wallet"
      />
      <TransactionDetailSheet tx={detailTx} visible={!!detailTx} onClose={() => setDetailTx(null)} />
    </Screen>
  );
}
