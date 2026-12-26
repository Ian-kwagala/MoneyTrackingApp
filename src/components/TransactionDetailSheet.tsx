// Bottom sheet showing full details for a single transaction, with Edit and Delete actions.
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import { getCategory } from '../lib/categories';
import { formatFullDate, formatMoney, formatTime } from '../lib/format';
import type { Transaction } from '../types';
import type { RootStackParamList } from '../navigation/types';
import { AppButton, Badge, ConfirmInline, Divider, IconBadge, InfoRow, Sheet, type IconName } from './ui';
import { useToast } from './Toast';

// Friendly descriptions explaining where each transaction originally came from.
const SOURCE_LABEL: Record<string, string> = {
  manual: 'Added manually',
  sms: 'Auto-captured from SMS',
  bill: 'Bill payment',
  goal: 'Savings goal',
  seed: 'Recorded',
};

// Slide-up detail view for inspecting, editing, or deleting a selected transaction.
export function TransactionDetailSheet({
  tx,
  visible,
  onClose,
}: {
  tx: Transaction | null;
  visible: boolean;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { state, deleteTransaction } = useApp();
  const toast = useToast();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [confirming, setConfirming] = useState(false);

  // Reset the delete confirmation whenever the sheet closes.
  useEffect(() => {
    if (!visible) setConfirming(false);
  }, [visible]);

  // Render an empty sheet while closing if no transaction is selected.
  if (!tx) {
    return (
      <Sheet visible={visible} onClose={onClose} title="Transaction">
        <View />
      </Sheet>
    );
  }

  // Format icon, color, amount text, and type label for display.
  const currency = state.settings.currency;
  const wallet = state.wallets.find((w) => w.id === tx.walletId);
  const toWallet = tx.toWalletId ? state.wallets.find((w) => w.id === tx.toWalletId) : undefined;
  const isTransfer = tx.type === 'transfer';
  const cat = getCategory(tx.categoryId);
  const isGoal = Boolean(tx.goalId) || tx.categoryId === 'savings';
  const icon: IconName = isTransfer ? 'swap-horizontal' : isGoal ? 'shield-checkmark' : (cat.icon as IconName);
  const color = isTransfer ? theme.info : isGoal ? getCategory('savings').color : cat.color;
  const total = tx.amount + (tx.fee ?? 0);
  const amountText =
    tx.type === 'income'
      ? `+${formatMoney(tx.amount, currency)}`
      : tx.type === 'expense'
        ? `-${formatMoney(total, currency)}`
        : formatMoney(tx.amount, currency);
  const amountColor =
    tx.type === 'income' ? theme.positive : tx.type === 'transfer' ? theme.textMuted : theme.text;
  const typeLabel = tx.type === 'income' ? 'Money in' : tx.type === 'expense' ? 'Money out' : 'Transfer';

  return (
    <Sheet visible={visible} onClose={onClose} title="Transaction details">
      <View style={{ alignItems: 'center', paddingTop: 4, paddingBottom: 14 }}>
        <IconBadge name={icon} color={color} size={58} iconSize={28} />
        <Text
          style={{
            fontFamily: theme.fonts.extrabold,
            fontSize: 30,
            letterSpacing: -0.8,
            color: amountColor,
            marginTop: 12,
          }}
        >
          {amountText}
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <Badge label={typeLabel} tone={tx.type === 'income' ? 'positive' : 'neutral'} />
          {isGoal ? <Badge label="Savings" tone="primary" icon="shield-checkmark" /> : null}
        </View>
        <Text style={{ fontFamily: theme.fonts.medium, fontSize: 13, color: theme.textMuted, marginTop: 8 }}>
          {formatFullDate(tx.date)} · {formatTime(tx.date)}
        </Text>
      </View>

      <View style={{ backgroundColor: theme.surfaceAlt, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 }}>
        <InfoRow label="Category" value={isTransfer ? 'Transfer' : cat.name} icon="pricetag-outline" />
        <Divider />
        {isTransfer ? (
          <>
            <InfoRow label="From" value={wallet?.name ?? 'Wallet'} icon="arrow-up-circle-outline" />
            <Divider />
            <InfoRow label="To" value={toWallet?.name ?? 'Wallet'} icon="arrow-down-circle-outline" />
          </>
        ) : (
          <InfoRow label="Wallet" value={wallet?.name ?? 'Wallet'} icon="wallet-outline" />
        )}
        {tx.note ? (
          <>
            <Divider />
            <InfoRow label="Note" value={tx.note} icon="create-outline" />
          </>
        ) : null}
        {tx.fee ? (
          <>
            <Divider />
            <InfoRow label="Fee" value={formatMoney(tx.fee, currency)} icon="cash-outline" />
          </>
        ) : null}
        <Divider />
        <InfoRow
          label="Source"
          value={SOURCE_LABEL[tx.source ?? 'manual'] ?? 'Added manually'}
          icon={tx.source === 'sms' ? 'chatbubble-ellipses-outline' : 'information-circle-outline'}
        />
      </View>

      <View style={{ marginTop: 16 }}>
        {confirming ? (
          <ConfirmInline
            message="Delete this transaction? Wallet balances will be adjusted back."
            onCancel={() => setConfirming(false)}
            onConfirm={() => {
              deleteTransaction(tx.id);
              onClose();
              toast.show('Transaction deleted', { tone: 'success', icon: 'trash-outline' });
            }}
          />
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AppButton
              title="Edit"
              icon="create-outline"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => {
                onClose();
                navigation.navigate('AddTransaction', { transactionId: tx.id });
              }}
            />
            <AppButton
              title="Delete"
              icon="trash-outline"
              variant="danger"
              style={{ flex: 1 }}
              onPress={() => setConfirming(true)}
            />
          </View>
        )}
      </View>
    </Sheet>
  );
}
