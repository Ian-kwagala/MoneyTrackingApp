// Single list row displaying a transaction's icon, title, category/wallet subtitle, amount, and time/date.
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import { getCategory } from '../lib/categories';
import { dateLabel, formatMoney, formatTime } from '../lib/format';
import type { Transaction } from '../types';
import { IconBadge, type IconName } from './ui';

// Renders one compact transaction entry used on Dashboard, Wallet Detail, and Transactions screens.
export function TransactionRow({
  tx,
  onPress,
  showDate = false,
  hideWallet = false,
}: {
  tx: Transaction;
  onPress?: () => void;
  showDate?: boolean;
  hideWallet?: boolean;
}) {
  const theme = useTheme();
  const { state } = useApp();
  const currency = state.settings.currency;
  const wallet = state.wallets.find((w) => w.id === tx.walletId);
  const toWallet = tx.toWalletId ? state.wallets.find((w) => w.id === tx.toWalletId) : undefined;
  const isTransfer = tx.type === 'transfer';
  const cat = getCategory(tx.categoryId);
  const isGoal = Boolean(tx.goalId) || tx.categoryId === 'savings';
  const icon: IconName = isTransfer ? 'swap-horizontal' : isGoal ? 'shield-checkmark' : (cat.icon as IconName);
  const color = isTransfer ? theme.info : isGoal ? getCategory('savings').color : cat.color;

  // Build the short subtitle under the title (wallet names for transfers, category + wallet otherwise).
  const title = tx.note?.trim() || (isTransfer ? `Transfer to ${toWallet?.name ?? 'wallet'}` : cat.name);
  const subtitleParts: string[] = [];
  if (isTransfer) {
    subtitleParts.push(`${wallet?.name ?? 'Wallet'} → ${toWallet?.name ?? 'Wallet'}`);
  } else {
    subtitleParts.push(isGoal ? 'Savings' : cat.name);
    if (!hideWallet && wallet) subtitleParts.push(wallet.name);
  }

  // Expenses include any fee in the displayed total amount.
  const total = tx.amount + (tx.fee ?? 0);
  const amountText =
    tx.type === 'income'
      ? `+${formatMoney(tx.amount, currency)}`
      : tx.type === 'expense'
        ? `-${formatMoney(total, currency)}`
        : formatMoney(tx.amount, currency);
  const amountColor =
    tx.type === 'income' ? theme.positive : tx.type === 'transfer' ? theme.textMuted : theme.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 9,
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <IconBadge name={icon} color={color} size={42} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{ fontFamily: theme.fonts.bold, fontSize: 14.5, color: theme.text }}
          numberOfLines={1}
        >
          {title}
        </Text>
        <Text
          style={{ fontFamily: theme.fonts.medium, fontSize: 12, color: theme.textMuted, marginTop: 2 }}
          numberOfLines={1}
        >
          {subtitleParts.join(' · ')}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontFamily: theme.fonts.bold, fontSize: 14, color: amountColor }} numberOfLines={1}>
          {amountText}
        </Text>
        <Text style={{ fontFamily: theme.fonts.medium, fontSize: 11.5, color: theme.textFaint, marginTop: 2 }}>
          {showDate ? dateLabel(tx.date) : formatTime(tx.date)}
        </Text>
      </View>
    </Pressable>
  );
}
