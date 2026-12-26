// Bottom sheet form for adding a new wallet or editing an existing wallet's name, type, and account number.
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fonts, hexA, useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import { useToast } from './Toast';
import { AppButton, IconBadge, Sheet, TextField, type IconName } from './ui';
import { WALLET_KINDS, WALLET_KIND_ORDER } from '../lib/categories';
import { formatAmountInput, parseAmount, sanitizeAmountInput } from '../lib/format';
import type { Wallet, WalletKind } from '../types';

// Form sheet that switches between "Add a wallet" and "Edit wallet" based on whether `wallet` is passed.
export function WalletFormSheet({
  visible,
  onClose,
  wallet,
}: {
  visible: boolean;
  onClose: () => void;
  wallet?: Wallet;
}) {
  const theme = useTheme();
  const toast = useToast();
  const { state, addWallet, updateWallet } = useApp();
  const currency = state.settings.currency;
  const isEdit = Boolean(wallet);

  const [kind, setKind] = useState<WalletKind>(wallet?.kind ?? 'mtn');
  const [name, setName] = useState(wallet?.name ?? WALLET_KINDS.mtn.defaultName);
  const [number, setNumber] = useState(wallet?.number ?? '');
  const [balanceStr, setBalanceStr] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Reset form fields each time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    const k = wallet?.kind ?? 'mtn';
    setKind(k);
    setName(wallet?.name ?? WALLET_KINDS[k].defaultName);
    setNumber(wallet?.number ?? '');
    setBalanceStr('');
    setError(null);
  }, [visible, wallet]);

  // Updates the selected wallet type and swaps the name only if it is still a default name.
  const pickKind = (k: WalletKind) => {
    setKind(k);
    setName((prev) => {
      const trimmed = prev.trim();
      const isDefault = Object.values(WALLET_KINDS).some((m) => m.defaultName === trimmed);
      return !trimmed || isDefault ? WALLET_KINDS[k].defaultName : prev;
    });
  };

  // Validates inputs and saves either a new wallet or edits to an existing wallet.
  const handleSave = () => {
    const finalName = name.trim() || WALLET_KINDS[kind].defaultName;
    if (isEdit && wallet) {
      updateWallet(wallet.id, { name: finalName, kind, number: number.trim() || undefined });
      toast.show('Wallet updated', { tone: 'success', icon: 'checkmark-circle' });
      onClose();
      return;
    }
    const balance = parseAmount(balanceStr);
    if (balanceStr && balance < 0) {
      setError('Balance cannot be negative.');
      return;
    }
    addWallet({ name: finalName, kind, balance, number: number.trim() || undefined });
    toast.show(`${finalName} added`, { tone: 'success', icon: 'checkmark-circle' });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={isEdit ? 'Edit wallet' : 'Add a wallet'}
      subtitle={isEdit ? 'Update the name, type or account number.' : 'Keep mobile money, bank and cash in one place.'}
    >
      <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted, marginBottom: 8, marginLeft: 4 }}>
        Wallet type
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {WALLET_KIND_ORDER.map((k) => {
          const meta = WALLET_KINDS[k];
          const selected = kind === k;
          return (
            <Pressable
              key={k}
              onPress={() => pickKind(k)}
              style={({ pressed }) => ({
                width: '31.4%',
                alignItems: 'center',
                paddingVertical: 12,
                paddingHorizontal: 4,
                borderRadius: 18,
                backgroundColor: selected ? hexA(meta.color, theme.dark ? 0.28 : 0.18) : theme.surfaceAlt,
                borderWidth: 1.5,
                borderColor: selected ? meta.color : 'transparent',
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <IconBadge name={meta.icon as IconName} color={meta.color} size={38} />
              <Text
                style={{
                  fontFamily: fonts.semibold,
                  fontSize: 11.5,
                  color: theme.text,
                  marginTop: 6,
                  textAlign: 'center',
                }}
                numberOfLines={1}
              >
                {meta.short}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <TextField
        label="Wallet name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. MTN MoMo"
        icon="wallet-outline"
        maxLength={32}
        returnKeyType="next"
      />

      {!isEdit ? (
        <TextField
          label={`Current balance (${currency})`}
          value={formatAmountInput(balanceStr, currency)}
          onChangeText={(t) => setBalanceStr(sanitizeAmountInput(t, currency))}
          placeholder="0"
          keyboardType="decimal-pad"
          icon="cash-outline"
          error={error ?? undefined}
          style={{ marginTop: 12 }}
          returnKeyType="next"
        />
      ) : null}

      <TextField
        label="Account or phone (optional)"
        value={number}
        onChangeText={setNumber}
        placeholder="e.g. 0772 ••• 456"
        icon="card-outline"
        maxLength={28}
        style={{ marginTop: 12 }}
        returnKeyType="done"
        onSubmitEditing={handleSave}
      />

      <View style={{ marginTop: 18 }}>
        <AppButton
          title={isEdit ? 'Save changes' : 'Add wallet'}
          icon={isEdit ? 'checkmark' : 'add'}
          fullWidth
          onPress={handleSave}
        />
      </View>
      {!isEdit ? (
        <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textFaint, marginTop: 10, textAlign: 'center' }}>
          You can add as many wallets as you like — mobile money, bank, card or cash.
        </Text>
      ) : null}
      {isEdit ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, justifyContent: 'center' }}>
          <Ionicons name="information-circle-outline" size={14} color={theme.textFaint} />
          <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textFaint }}>
            Balance changes when you add or edit transactions.
          </Text>
        </View>
      ) : null}
    </Sheet>
  );
}
