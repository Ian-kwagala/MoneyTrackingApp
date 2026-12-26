// Reusable bottom-sheet pickers for choosing a wallet, category, or calendar date.
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, hexA } from '../theme';
import { useApp } from '../store/AppStore';
import { WALLET_KINDS, categoriesForType } from '../lib/categories';
import type { TxType } from '../types';
import {
  MONTHS,
  WEEKDAYS_MINI,
  addMonths,
  daysInMonth,
  endOfDay,
  formatMoney,
  isSameDay,
  startOfMonth,
} from '../lib/format';
import { Chip, IconBadge, Sheet, type IconName } from './ui';

// ---------- Wallet picker ----------

// Bottom sheet listing all wallets (optionally excluding one, such as the source wallet in a transfer).
export function WalletPickerSheet({
  visible,
  onClose,
  onSelect,
  selectedId,
  excludeId,
  title = 'Choose wallet',
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (walletId: string) => void;
  selectedId?: string;
  excludeId?: string;
  title?: string;
}) {
  const theme = useTheme();
  const { state } = useApp();
  const currency = state.settings.currency;
  const wallets = state.wallets.filter((w) => w.id !== excludeId);

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={{ gap: 8 }}>
        {wallets.map((w) => {
          const selected = w.id === selectedId;
          return (
            <Pressable
              key={w.id}
              onPress={() => {
                onSelect(w.id);
                onClose();
              }}
              style={({ pressed }) => [
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 12,
                  borderRadius: 18,
                  backgroundColor: selected ? theme.primarySoft : theme.surfaceAlt,
                  borderWidth: 1.5,
                  borderColor: selected ? theme.primary : 'transparent',
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <IconBadge name={w.icon as IconName} color={w.color} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: theme.fonts.bold, fontSize: 14.5, color: theme.text }}>
                  {w.name}
                </Text>
                <Text
                  style={{
                    fontFamily: theme.fonts.medium,
                    fontSize: 12.5,
                    color: theme.textMuted,
                    marginTop: 1,
                  }}
                >
                  {formatMoney(w.balance, currency)} · {WALLET_KINDS[w.kind].short}
                </Text>
              </View>
              {selected ? <Ionicons name="checkmark-circle" size={22} color={theme.primary} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

// ---------- Category picker ----------

// Bottom sheet displaying a 3-column grid of income or expense categories.
export function CategoryPickerSheet({
  visible,
  onClose,
  onSelect,
  selectedId,
  type,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (categoryId: string) => void;
  selectedId?: string;
  type: TxType;
}) {
  const theme = useTheme();
  const cats = categoriesForType(type === 'income' ? 'income' : 'expense');

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={type === 'income' ? 'Income category' : 'Expense category'}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {cats.map((cat) => {
          const selected = cat.id === selectedId;
          return (
            <Pressable
              key={cat.id}
              onPress={() => {
                onSelect(cat.id);
                onClose();
              }}
              style={({ pressed }) => [
                {
                  width: '31.4%',
                  alignItems: 'center',
                  paddingVertical: 13,
                  paddingHorizontal: 4,
                  borderRadius: 18,
                  backgroundColor: selected ? hexA(cat.color, theme.dark ? 0.26 : 0.16) : theme.surfaceAlt,
                  borderWidth: 1.5,
                  borderColor: selected ? cat.color : 'transparent',
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <IconBadge name={cat.icon as IconName} color={cat.color} size={40} />
              <Text
                style={{
                  fontFamily: theme.fonts.semibold,
                  fontSize: 11.5,
                  color: theme.text,
                  marginTop: 7,
                  textAlign: 'center',
                }}
                numberOfLines={1}
              >
                {cat.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

// ---------- Date picker ----------

// Bottom sheet calendar for selecting a date, with Today/Yesterday shortcuts and a max allowed date.
export function DatePickerSheet({
  visible,
  onClose,
  value,
  onChange,
  maxDate = new Date(),
}: {
  visible: boolean;
  onClose: () => void;
  value: Date;
  onChange: (date: Date) => void;
  maxDate?: Date;
}) {
  const theme = useTheme();
  const [cursor, setCursor] = useState(() => startOfMonth(value));

  useEffect(() => {
    if (visible) setCursor(startOfMonth(value));
  }, [visible, value]);

  const monthStart = startOfMonth(cursor);
  const offset = (monthStart.getDay() + 6) % 7; // Monday-first
  const total = daysInMonth(cursor);
  const cells: (Date | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= total; d++) cells.push(new Date(cursor.getFullYear(), cursor.getMonth(), d));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const canGoNext = startOfMonth(addMonths(cursor, 1)).getTime() <= startOfMonth(maxDate).getTime();
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const maxTime = endOfDay(maxDate).getTime();

  const pick = (d: Date) => {
    onChange(d);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Choose date">
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        <Chip label="Today" icon="today-outline" onPress={() => pick(today)} />
        <Chip label="Yesterday" icon="time-outline" onPress={() => pick(yesterday)} />
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 10,
        }}
      >
        <Pressable
          onPress={() => setCursor(startOfMonth(addMonths(cursor, -1)))}
          hitSlop={10}
          style={{ padding: 8 }}
        >
          <Ionicons name="chevron-back" size={20} color={theme.text} />
        </Pressable>
        <Text style={{ fontFamily: theme.fonts.bold, fontSize: 15.5, color: theme.text }}>
          {MONTHS[cursor.getMonth()]} {cursor.getFullYear()}
        </Text>
        <Pressable
          onPress={() => canGoNext && setCursor(startOfMonth(addMonths(cursor, 1)))}
          hitSlop={10}
          style={{ padding: 8, opacity: canGoNext ? 1 : 0.25 }}
        >
          <Ionicons name="chevron-forward" size={20} color={theme.text} />
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', marginBottom: 4 }}>
        {WEEKDAYS_MINI.map((d, i) => (
          <Text
            key={`${d}${i}`}
            style={{
              width: '14.2857%',
              textAlign: 'center',
              fontFamily: theme.fonts.bold,
              fontSize: 11.5,
              color: theme.textFaint,
            }}
          >
            {d}
          </Text>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} style={{ flexDirection: 'row' }}>
          {week.map((day, di) => {
            if (!day) return <View key={di} style={{ width: '14.2857%', height: 44 }} />;
            const selected = isSameDay(day, value);
            const isToday = isSameDay(day, today);
            const disabled = day.getTime() > maxTime;
            return (
              <View key={di} style={{ width: '14.2857%', height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Pressable
                  disabled={disabled}
                  onPress={() => pick(day)}
                  style={({ pressed }) => [
                    {
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: selected ? theme.primary : 'transparent',
                      borderWidth: isToday && !selected ? 1.5 : 0,
                      borderColor: theme.primary,
                      opacity: disabled ? 0.25 : pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: selected ? theme.fonts.bold : theme.fonts.semibold,
                      fontSize: 14,
                      color: selected ? theme.onPrimary : theme.text,
                    }}
                  >
                    {day.getDate()}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
    </Sheet>
  );
}
