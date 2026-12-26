// Modal screen for creating a new transaction or editing/deleting an existing one.
// Includes a built-in numeric keypad, wallet/category chips, optional transfer fee, and date picker.
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, hexA, shadows, useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import { useToast } from '../components/Toast';
import {
  Badge,
  ConfirmInline,
  IconButton,
  SegmentedControl,
  type IconName,
} from '../components/ui';
import { DatePickerSheet } from '../components/pickers';
import { categoriesForType, getCategory } from '../lib/categories';
import {
  currencyDecimals,
  dateLabel,
  formatAmountInput,
  parseAmount,
  sanitizeAmountInput,
} from '../lib/format';
import { successHaptic, tapHaptic } from '../lib/haptics';
import type { TxType } from '../types';
import type { RootStackParamList } from '../navigation/types';

// Handles adding/editing expenses, income, transfers, and SMS-captured entries.
export function AddTransactionScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'AddTransaction'>>();
  const params = route.params ?? {};
  const toast = useToast();
  const { state, addTransaction, updateTransaction, deleteTransaction, markSmsAdded } = useApp();
  const currency = state.settings.currency;
  const decimals = currencyDecimals(currency);

  // Check if we are editing an existing transaction or confirming an SMS alert.
  const editingTx = params.transactionId
    ? state.transactions.find((t) => t.id === params.transactionId)
    : undefined;
  const smsAlert = params.smsAlertId
    ? state.smsAlerts.find((a) => a.id === params.smsAlertId)
    : undefined;
  const smsParsed = smsAlert?.parsed ?? undefined;
  const isGoalEdit = Boolean(editingTx?.goalId);

  // Pre-fill initial form fields from the edited transaction, SMS alert, or navigation params.
  const initialType: TxType =
    editingTx?.type ??
    params.type ??
    (smsParsed ? (smsParsed.direction === 'in' ? 'income' : 'expense') : 'expense');
  const initialWallet =
    editingTx?.walletId ?? params.walletId ?? smsAlert?.walletId ?? state.wallets[0]?.id ?? '';
  const initialToWallet =
    editingTx?.toWalletId ?? state.wallets.find((w) => w.id !== initialWallet)?.id;
  const initialCategory =
    editingTx?.categoryId ??
    smsAlert?.categoryId ??
    (initialType === 'income' ? 'salary' : 'food');
  const initialNote = editingTx?.note ?? (smsParsed ? (smsParsed.counterparty ?? smsParsed.action) : '');
  const initialDate = editingTx
    ? new Date(editingTx.date)
    : smsParsed?.date
      ? new Date(smsParsed.date)
      : new Date();

  // Form state values.
  const [type, setType] = useState<TxType>(initialType);
  const [amountStr, setAmountStr] = useState(
    editingTx ? String(editingTx.amount) : smsParsed ? String(smsParsed.amount) : '',
  );
  const [walletId, setWalletId] = useState(initialWallet);
  const [toWalletId, setToWalletId] = useState<string | undefined>(initialToWallet);
  const [categoryId, setCategoryId] = useState(initialCategory);
  const [note, setNote] = useState(initialNote);
  const [date, setDate] = useState<Date>(initialDate);
  const [feeStr, setFeeStr] = useState(
    editingTx?.fee ? String(editingTx.fee) : smsParsed?.fee ? String(smsParsed.fee) : '',
  );
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);

  const amountValue = parseAmount(amountStr);
  const amountColor =
    type === 'income' ? theme.positive : type === 'transfer' ? theme.info : theme.text;
  const cats = categoriesForType(type === 'income' ? 'income' : 'expense');
  const selectedCat = getCategory(categoryId);

  // Switches between Expense, Income, and Transfer and updates category/destination wallet defaults.
  const changeType = (next: TxType) => {
    if (isGoalEdit) return;
    setType(next);
    setError(null);
    if (next === 'transfer') {
      if (!toWalletId || toWalletId === walletId) {
        setToWalletId(state.wallets.find((w) => w.id !== walletId)?.id);
      }
    } else {
      const pool = categoriesForType(next);
      if (!pool.some((c) => c.id === categoryId)) {
        setCategoryId(next === 'income' ? 'salary' : 'food');
      }
    }
  };

  const selectWallet = (id: string) => {
    tapHaptic();
    if (type === 'transfer' && id === toWalletId) {
      setToWalletId(walletId);
    }
    setWalletId(id);
    setError(null);
  };

  const selectToWallet = (id: string) => {
    tapHaptic();
    setToWalletId(id);
    setError(null);
  };

  // Handles tapping a key on the custom number pad (respects currency decimal places and max length).
  const pressKey = (key: string) => {
    tapHaptic();
    setError(null);
    setAmountStr((prev) => {
      if (key === '.') {
        if (decimals === 0 || prev.includes('.')) return prev;
        return prev === '' ? '0.' : `${prev}.`;
      }
      const next = prev + key;
      const [intPart, decPart] = next.split('.');
      const cleanInt = intPart.replace(/^0+(?=\d)/, '');
      if (cleanInt.length > 9) return prev;
      if (decPart !== undefined && decPart.length > decimals) return prev;
      return cleanInt + (decPart !== undefined ? `.${decPart}` : '');
    });
  };

  // Deletes the last character from the typed amount.
  const pressBack = () => {
    tapHaptic();
    setAmountStr((prev) => prev.slice(0, -1));
  };

  // Validates the form, saves or updates the transaction, links any SMS alert, and closes the modal.
  const handleSave = () => {
    const amount = parseAmount(amountStr);
    if (amount <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (!walletId) {
      setError('Choose a wallet first.');
      return;
    }
    if (!isGoalEdit && type === 'transfer') {
      if (!toWalletId || toWalletId === walletId) {
        setError('Choose a different destination wallet.');
        return;
      }
    }

    const finalType: TxType = isGoalEdit ? 'expense' : type;
    const finalCategory = isGoalEdit
      ? 'savings'
      : finalType === 'transfer'
        ? 'other'
        : categoryId;
    const fee = finalType === 'transfer' ? parseAmount(feeStr) : (editingTx?.fee ?? smsParsed?.fee);

    const input = {
      type: finalType,
      amount,
      fee: fee && fee > 0 ? fee : undefined,
      walletId,
      toWalletId: finalType === 'transfer' ? toWalletId : undefined,
      categoryId: finalCategory,
      note: note.trim() || undefined,
      date: date.toISOString(),
      goalId: editingTx?.goalId,
      billId: editingTx?.billId,
      smsId: editingTx?.smsId ?? smsAlert?.id,
      source: editingTx?.source ?? (smsAlert ? ('sms' as const) : ('manual' as const)),
    };

    let savedId: string;
    if (editingTx) {
      updateTransaction(editingTx.id, input);
      savedId = editingTx.id;
    } else {
      const created = addTransaction(input);
      savedId = created.id;
    }
    if (smsAlert && smsAlert.status !== 'added') {
      markSmsAdded(smsAlert.id, savedId, walletId, finalCategory);
    }

    successHaptic();
    toast.show(
      editingTx
        ? 'Transaction updated'
        : finalType === 'income'
          ? 'Income added'
          : finalType === 'transfer'
            ? 'Transfer recorded'
            : 'Expense added',
      { tone: 'success', icon: 'checkmark-circle' },
    );
    navigation.goBack();
  };

  // Removes the transaction currently being edited and goes back.
  const handleDelete = () => {
    if (!editingTx) return;
    deleteTransaction(editingTx.id);
    toast.show('Transaction deleted', { tone: 'success', icon: 'trash-outline' });
    navigation.goBack();
  };

  const labelStyle = {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    color: theme.textMuted,
    marginBottom: 8,
    marginTop: 14,
  } as const;

  const bottomLeft = decimals > 0 ? '.' : '00';
  const bottomRight = decimals > 0 ? '00' : '000';
  const keyRows = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    [bottomLeft, '0', bottomRight],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top }}>
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingTop: 8,
          paddingBottom: 4,
          gap: 8,
        }}
      >
        <IconButton name="close" variant="surface" onPress={() => navigation.goBack()} accessibilityLabel="Close" />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: theme.text }}>
            {editingTx ? 'Edit transaction' : 'New transaction'}
          </Text>
          {smsAlert ? (
            <Text style={{ fontFamily: fonts.semibold, fontSize: 11.5, color: theme.primary, marginTop: 1 }}>
              Captured from SMS · {smsAlert.sender}
            </Text>
          ) : null}
        </View>
        {editingTx ? (
          <IconButton
            name="trash-outline"
            variant="surface"
            color={theme.negative}
            onPress={() => setConfirmDelete(true)}
            accessibilityLabel="Delete transaction"
          />
        ) : (
          <View style={{ width: 42 }} />
        )}
      </View>

      {/* Type switch */}
      {isGoalEdit ? (
        <View style={{ alignItems: 'center', paddingTop: 8 }}>
          <Badge label="Savings goal contribution" tone="primary" icon="shield-checkmark" />
        </View>
      ) : (
        <SegmentedControl
          options={[
            { label: 'Expense', value: 'expense' },
            { label: 'Income', value: 'income' },
            { label: 'Transfer', value: 'transfer' },
          ]}
          value={type}
          onChange={changeType}
          style={{ marginHorizontal: 20, marginTop: 8 }}
        />
      )}

      {/* Amount */}
      <View style={{ alignItems: 'center', paddingTop: 14, paddingBottom: 4, paddingHorizontal: 20 }}>
        <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: theme.textMuted }}>
          Amount in {currency}
        </Text>
        <Text
          style={{
            fontFamily: fonts.extrabold,
            fontSize: 42,
            letterSpacing: -1.4,
            color: amountValue > 0 ? amountColor : theme.textFaint,
            marginTop: 2,
          }}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {currency} {formatAmountInput(amountStr || '0', currency)}
        </Text>
      </View>

      {/* Details */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 10 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={labelStyle}>{type === 'transfer' && !isGoalEdit ? 'From wallet' : 'Wallet'}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
          {state.wallets.map((w) => {
            const selected = w.id === walletId;
            return (
              <Pressable
                key={w.id}
                onPress={() => selectWallet(w.id)}
                style={({ pressed }) => ({
                  height: 40,
                  paddingHorizontal: 12,
                  borderRadius: 20,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7,
                  backgroundColor: selected ? hexA(w.color, theme.dark ? 0.3 : 0.2) : theme.surface,
                  borderWidth: 1.5,
                  borderColor: selected ? w.color : theme.border,
                  opacity: pressed ? 0.75 : 1,
                })}
              >
                <View
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: w.color,
                    borderWidth: w.kind === 'mtn' ? 1 : 0,
                    borderColor: '#D9A800',
                  }}
                />
                <Text
                  style={{
                    fontFamily: selected ? fonts.bold : fonts.semibold,
                    fontSize: 13,
                    color: theme.text,
                  }}
                >
                  {w.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {type === 'transfer' && !isGoalEdit ? (
          <>
            <Text style={labelStyle}>To wallet</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
              {state.wallets
                .filter((w) => w.id !== walletId)
                .map((w) => {
                  const selected = w.id === toWalletId;
                  return (
                    <Pressable
                      key={w.id}
                      onPress={() => selectToWallet(w.id)}
                      style={({ pressed }) => ({
                        height: 40,
                        paddingHorizontal: 12,
                        borderRadius: 20,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 7,
                        backgroundColor: selected ? hexA(w.color, theme.dark ? 0.3 : 0.2) : theme.surface,
                        borderWidth: 1.5,
                        borderColor: selected ? w.color : theme.border,
                        opacity: pressed ? 0.75 : 1,
                      })}
                    >
                      <Ionicons
                        name="arrow-forward-circle-outline"
                        size={16}
                        color={selected ? w.color : theme.textFaint}
                      />
                      <Text
                        style={{
                          fontFamily: selected ? fonts.bold : fonts.semibold,
                          fontSize: 13,
                          color: theme.text,
                        }}
                      >
                        {w.name}
                      </Text>
                    </Pressable>
                  );
                })}
            </ScrollView>
          </>
        ) : null}

        {!isGoalEdit && type !== 'transfer' ? (
          <>
            <Text style={labelStyle}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
              {cats.map((cat) => {
                const selected = cat.id === categoryId;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => {
                      tapHaptic();
                      setCategoryId(cat.id);
                    }}
                    style={({ pressed }) => ({
                      height: 40,
                      paddingHorizontal: 12,
                      borderRadius: 20,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      backgroundColor: selected ? hexA(cat.color, theme.dark ? 0.3 : 0.18) : theme.surface,
                      borderWidth: 1.5,
                      borderColor: selected ? cat.color : theme.border,
                      opacity: pressed ? 0.75 : 1,
                    })}
                  >
                    <Ionicons
                      name={cat.icon as IconName}
                      size={15}
                      color={selected ? cat.color : theme.textMuted}
                    />
                    <Text
                      style={{
                        fontFamily: selected ? fonts.bold : fonts.semibold,
                        fontSize: 13,
                        color: selected ? theme.text : theme.textMuted,
                      }}
                    >
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        ) : null}

        {/* Note + date */}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16, alignItems: 'center' }}>
          <View
            style={{
              flex: 1,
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
            <Ionicons name="create-outline" size={17} color={theme.textFaint} />
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Add a note (optional)"
              placeholderTextColor={theme.textFaint}
              style={{
                flex: 1,
                marginLeft: 8,
                fontFamily: fonts.semibold,
                fontSize: 14,
                color: theme.text,
                paddingVertical: 0,
              }}
              returnKeyType="done"
              maxLength={80}
            />
          </View>
          <Pressable
            onPress={() => setDateOpen(true)}
            style={({ pressed }) => ({
              height: 48,
              paddingHorizontal: 12,
              borderRadius: 16,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: theme.surface,
              borderWidth: 1.5,
              borderColor: theme.border,
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Ionicons name="calendar-outline" size={17} color={theme.primary} />
            <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: theme.text }}>
              {dateLabel(date)}
            </Text>
          </Pressable>
        </View>

        {type === 'transfer' && !isGoalEdit ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              marginTop: 12,
              backgroundColor: theme.surface,
              borderRadius: 16,
              borderWidth: 1.5,
              borderColor: theme.border,
              paddingHorizontal: 12,
              height: 48,
            }}
          >
            <Ionicons name="cash-outline" size={17} color={theme.textFaint} />
            <Text style={{ fontFamily: fonts.semibold, fontSize: 13.5, color: theme.textMuted, marginLeft: 8 }}>
              Transfer fee (optional)
            </Text>
            <TextInput
              value={feeStr}
              onChangeText={(t) => setFeeStr(sanitizeAmountInput(t, currency))}
              placeholder="0"
              keyboardType="decimal-pad"
              placeholderTextColor={theme.textFaint}
              style={{
                flex: 1,
                textAlign: 'right',
                fontFamily: fonts.bold,
                fontSize: 14,
                color: theme.text,
                paddingVertical: 0,
              }}
            />
            <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textFaint, marginLeft: 4 }}>
              {currency}
            </Text>
          </View>
        ) : null}

        {editingTx?.fee && type !== 'transfer' ? (
          <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted, marginTop: 10 }}>
            Includes a fee of {currency} {formatAmountInput(String(editingTx.fee), currency)}
          </Text>
        ) : null}

        {!isGoalEdit && type !== 'transfer' ? (
          <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textFaint, marginTop: 12 }}>
            {selectedCat.name} · {state.wallets.find((w) => w.id === walletId)?.name ?? 'Wallet'}
          </Text>
        ) : null}
      </ScrollView>

      {/* Error */}
      {error ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 20, paddingBottom: 4 }}>
          <Ionicons name="alert-circle" size={15} color={theme.negative} />
          <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.negative }}>{error}</Text>
        </View>
      ) : null}

      {/* Keypad / delete confirm */}
      {confirmDelete ? (
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 16) }}>
          <ConfirmInline
            message="Delete this transaction? Wallet balances will be adjusted back."
            onCancel={() => setConfirmDelete(false)}
            onConfirm={handleDelete}
          />
        </View>
      ) : (
        <View
          style={{
            flexDirection: 'row',
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: Math.max(insets.bottom, 12),
            gap: 8,
          }}
        >
          <View style={{ flex: 3, gap: 8 }}>
            {keyRows.map((row, ri) => (
              <View key={ri} style={{ flexDirection: 'row', gap: 8 }}>
                {row.map((key) => (
                  <Pressable
                    key={key}
                    onPress={() => pressKey(key)}
                    style={({ pressed }) => ({
                      flex: 1,
                      height: 50,
                      borderRadius: 16,
                      backgroundColor: pressed ? theme.surfaceHigh : theme.surface,
                      borderWidth: 1,
                      borderColor: theme.border,
                      alignItems: 'center',
                      justifyContent: 'center',
                    })}
                  >
                    <Text style={{ fontFamily: fonts.bold, fontSize: 20, color: theme.text }}>
                      {key}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ))}
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <Pressable
              onPress={pressBack}
              accessibilityLabel="Backspace"
              style={({ pressed }) => ({
                height: 50,
                borderRadius: 16,
                backgroundColor: pressed ? theme.surfaceHigh : theme.surface,
                borderWidth: 1,
                borderColor: theme.border,
                alignItems: 'center',
                justifyContent: 'center',
              })}
            >
              <Ionicons name="backspace-outline" size={23} color={theme.text} />
            </Pressable>
            <Pressable
              onPress={handleSave}
              accessibilityLabel="Save transaction"
              style={({ pressed }) => ({
                flex: 1,
                borderRadius: 18,
                backgroundColor: theme.primary,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.85 : 1,
                ...(theme.dark ? {} : shadows.card),
              })}
            >
              <Ionicons name="checkmark" size={26} color={theme.onPrimary} />
              <Text style={{ fontFamily: fonts.bold, fontSize: 12, color: theme.onPrimary, marginTop: 1 }}>
                {editingTx ? 'Update' : 'Save'}
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      <DatePickerSheet
        visible={dateOpen}
        onClose={() => setDateOpen(false)}
        value={date}
        onChange={setDate}
      />
    </View>
  );
}
