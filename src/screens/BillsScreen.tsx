// Recurring bills screen for tracking monthly bills (rent, utilities, subscriptions), due dates, and paid status.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fonts, hexA, radius, toneColor, useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import { useToast } from '../components/Toast';
import {
  AppButton,
  Card,
  ConfirmInline,
  EmptyState,
  IconBadge,
  IconButton,
  ProgressBar,
  Screen,
  Sheet,
  TextField,
  type IconName,
} from '../components/ui';
import { CategoryPickerSheet } from '../components/pickers';
import { BILL_ICONS, getCategory } from '../lib/categories';
import {
  formatAmountInput,
  formatMoney,
  monthKeyOf,
  monthLabel,
  parseAmount,
  sanitizeAmountInput,
} from '../lib/format';
import { billStatusLabel, billsForMonth, type BillStatus } from '../lib/selectors';
import type { Bill } from '../types';
import type { RootStackParamList } from '../navigation/types';

// Bottom sheet form to create a new recurring bill or edit/delete an existing one.
function BillFormSheet({
  visible,
  onClose,
  editing,
}: {
  visible: boolean;
  onClose: () => void;
  editing: Bill | null;
}) {
  const theme = useTheme();
  const toast = useToast();
  const { state, addBill, updateBill, deleteBill } = useApp();
  const currency = state.settings.currency;

  const [name, setName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dueDay, setDueDay] = useState(1);
  const [categoryId, setCategoryId] = useState('bills');
  const [walletId, setWalletId] = useState(state.wallets[0]?.id ?? '');
  const [icon, setIcon] = useState('receipt');
  const [error, setError] = useState<string | null>(null);
  const [catOpen, setCatOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(editing?.name ?? '');
    setAmountStr(editing ? String(editing.amount) : '');
    setDueDay(editing?.dueDay ?? 1);
    setCategoryId(editing?.categoryId ?? 'bills');
    setWalletId(editing?.walletId ?? state.wallets[0]?.id ?? '');
    setIcon(editing?.icon ?? 'receipt');
    setError(null);
    setCatOpen(false);
    setConfirmDelete(false);
  }, [visible, editing]);

  const cat = getCategory(categoryId);

  const handleSave = () => {
    const amount = parseAmount(amountStr);
    if (!name.trim()) {
      setError('Give the bill a name.');
      return;
    }
    if (amount <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (!walletId) {
      setError('Choose the wallet you pay from.');
      return;
    }
    if (editing) {
      updateBill(editing.id, {
        name: name.trim(),
        amount,
        dueDay,
        categoryId,
        walletId,
        icon,
        color: cat.color,
      });
      toast.show('Bill updated', { tone: 'success', icon: 'checkmark-circle' });
    } else {
      addBill({
        name: name.trim(),
        amount,
        dueDay,
        categoryId,
        walletId,
        icon,
        color: cat.color,
      });
      toast.show(`${name.trim()} added to bills`, { tone: 'success', icon: 'checkmark-circle' });
    }
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={editing ? 'Edit bill' : 'New bill'}
      subtitle="Track rent, utilities, subscriptions and any regular payment."
    >
      <TextField
        label="Bill name"
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError(null);
        }}
        placeholder="e.g. Umeme Electricity"
        icon="receipt-outline"
        maxLength={40}
        returnKeyType="next"
      />
      <TextField
        label={`Amount (${currency})`}
        value={formatAmountInput(amountStr, currency)}
        onChangeText={(t) => {
          setAmountStr(sanitizeAmountInput(t, currency));
          setError(null);
        }}
        placeholder="0"
        keyboardType="decimal-pad"
        icon="cash-outline"
        error={error ?? undefined}
        style={{ marginTop: 12 }}
        returnKeyType="done"
      />

      <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted, marginTop: 16, marginBottom: 8, marginLeft: 4 }}>
        Due day of the month
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
          const selected = d === dueDay;
          return (
            <Pressable
              key={d}
              onPress={() => setDueDay(d)}
              style={({ pressed }) => ({
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: selected ? theme.primary : theme.surfaceAlt,
                borderWidth: 1.5,
                borderColor: selected ? theme.primary : 'transparent',
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 13.5,
                  color: selected ? theme.onPrimary : theme.textMuted,
                }}
              >
                {d}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted, marginTop: 16, marginBottom: 8, marginLeft: 4 }}>
        Category
      </Text>
      <Pressable
        onPress={() => setCatOpen(true)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          backgroundColor: theme.surfaceAlt,
          borderRadius: 16,
          padding: 12,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <IconBadge name={cat.icon as IconName} color={cat.color} size={36} />
        <Text style={{ flex: 1, fontFamily: fonts.bold, fontSize: 14, color: theme.text }}>{cat.name}</Text>
        <Ionicons name="chevron-forward" size={17} color={theme.textFaint} />
      </Pressable>

      <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted, marginTop: 16, marginBottom: 8, marginLeft: 4 }}>
        Pay from
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {state.wallets.map((w) => {
          const selected = w.id === walletId;
          return (
            <Pressable
              key={w.id}
              onPress={() => setWalletId(w.id)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 7,
                height: 40,
                paddingHorizontal: 12,
                borderRadius: 20,
                backgroundColor: selected ? hexA(w.color, theme.dark ? 0.3 : 0.2) : theme.surfaceAlt,
                borderWidth: 1.5,
                borderColor: selected ? w.color : 'transparent',
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: w.color }} />
              <Text style={{ fontFamily: selected ? fonts.bold : fonts.semibold, fontSize: 13, color: theme.text }}>
                {w.name}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted, marginTop: 16, marginBottom: 8, marginLeft: 4 }}>
        Icon
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
        {BILL_ICONS.map((ic) => {
          const selected = ic === icon;
          return (
            <Pressable
              key={ic}
              onPress={() => setIcon(ic)}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                borderRadius: 15,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: selected ? hexA(cat.color, theme.dark ? 0.32 : 0.2) : theme.surfaceAlt,
                borderWidth: 1.5,
                borderColor: selected ? cat.color : 'transparent',
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Ionicons name={ic as IconName} size={20} color={selected ? cat.color : theme.textMuted} />
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={{ marginTop: 18 }}>
        <AppButton
          title={editing ? 'Save changes' : 'Add bill'}
          icon="checkmark"
          fullWidth
          onPress={handleSave}
        />
      </View>

      {editing ? (
        <View style={{ marginTop: 14 }}>
          {confirmDelete ? (
            <ConfirmInline
              message={`Delete "${editing.name}"? Past payments stay in your transaction history.`}
              confirmLabel="Delete bill"
              onCancel={() => setConfirmDelete(false)}
              onConfirm={() => {
                deleteBill(editing.id);
                toast.show('Bill deleted', { tone: 'success', icon: 'trash-outline' });
                onClose();
              }}
            />
          ) : (
            <AppButton
              title="Delete bill"
              icon="trash-outline"
              variant="danger"
              size="sm"
              fullWidth
              onPress={() => setConfirmDelete(true)}
            />
          )}
        </View>
      ) : null}

      <CategoryPickerSheet
        visible={catOpen}
        onClose={() => setCatOpen(false)}
        onSelect={(id) => setCategoryId(id)}
        selectedId={categoryId}
        type="expense"
      />
    </Sheet>
  );
}

// Main Bills screen showing monthly payment progress and controls to mark bills paid or undo payment.
export function BillsScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const toast = useToast();
  const { state, payBill, unpayBill } = useApp();
  const currency = state.settings.currency;
  const now = new Date();
  const key = monthKeyOf(now);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Bill | null>(null);

  const rows = useMemo(() => billsForMonth(state, key, now), [state, key]);
  const total = rows.reduce((s, r) => s + r.bill.amount, 0);
  const paid = rows.filter((r) => r.paid).reduce((s, r) => s + r.bill.amount, 0);
  const overdue = rows.filter((r) => r.status === 'overdue').length;
  const dueSoon = rows.filter((r) => r.status === 'due-soon').length;
  const paidCount = rows.filter((r) => r.paid).length;

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (b: BillStatus) => {
    setEditing(b.bill);
    setFormOpen(true);
  };

  // Records a bill payment expense from the bill's default wallet.
  const handlePay = (b: BillStatus) => {
    const tx = payBill(b.bill.id);
    if (tx) {
      const wallet = state.wallets.find((w) => w.id === tx.walletId);
      toast.show(`${b.bill.name} paid${wallet ? ` from ${wallet.name}` : ''}`, {
        tone: 'success',
        icon: 'checkmark-circle',
      });
    } else {
      toast.show('Could not mark this bill as paid', { tone: 'error' });
    }
  };

  // Undoes a bill payment for the current month and deletes its linked transaction.
  const handleUndo = (b: BillStatus) => {
    unpayBill(b.bill.id);
    toast.show(`${b.bill.name} marked as unpaid`, { icon: 'arrow-undo-outline' });
  };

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
          <Text style={{ fontFamily: fonts.extrabold, fontSize: 20, color: theme.text, letterSpacing: -0.4 }}>
            Bills
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 1 }}>
            {monthLabel(key)}
          </Text>
        </View>
        <IconButton
          name="add"
          variant="soft"
          color={theme.primary}
          size={24}
          onPress={openNew}
          accessibilityLabel="Add bill"
        />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        {rows.length === 0 ? (
          <Card>
            <EmptyState
              icon="receipt-outline"
              title="No bills yet"
              message="Add rent, electricity, water, internet or subscriptions and mark them paid each month."
              actionLabel="Add your first bill"
              onAction={openNew}
            />
          </Card>
        ) : (
          <>
            <Card>
              <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted }}>
                Bills this month
              </Text>
              <Text style={{ fontFamily: fonts.extrabold, fontSize: 30, letterSpacing: -0.9, color: theme.text, marginTop: 4 }}>
                {formatMoney(total, currency)}
              </Text>
              <View style={{ marginTop: 14 }}>
                <ProgressBar
                  value={total > 0 ? paid / total : 0}
                  color={overdue > 0 ? theme.accent : theme.positive}
                  height={10}
                />
              </View>
              <View style={{ flexDirection: 'row', marginTop: 14 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint }}>Paid</Text>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 14.5, color: theme.positive, marginTop: 2 }}>
                    {formatMoney(paid, currency, { compact: true })}
                  </Text>
                  <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint, marginTop: 1 }}>
                    {paidCount} of {rows.length} bills
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint }}>Remaining</Text>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 14.5, color: theme.text, marginTop: 2 }}>
                    {formatMoney(Math.max(0, total - paid), currency, { compact: true })}
                  </Text>
                  <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint, marginTop: 1 }}>
                    {rows.length - paidCount} unpaid
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint }}>Attention</Text>
                  <Text
                    style={{
                      fontFamily: fonts.bold,
                      fontSize: 14.5,
                      color: overdue > 0 ? theme.negative : dueSoon > 0 ? theme.warning : theme.positive,
                      marginTop: 2,
                    }}
                  >
                    {overdue > 0 ? `${overdue} overdue` : dueSoon > 0 ? `${dueSoon} due soon` : 'All good'}
                  </Text>
                  <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint, marginTop: 1 }}>
                    {overdue > 0 && dueSoon > 0 ? `${dueSoon} due soon` : 'this month'}
                  </Text>
                </View>
              </View>
            </Card>

            <View style={{ gap: 12, marginTop: 14 }}>
              {rows.map((b) => {
                const tone =
                  b.status === 'paid'
                    ? 'positive'
                    : b.status === 'overdue'
                      ? 'negative'
                      : b.status === 'due-soon'
                        ? 'warning'
                        : 'info';
                const c = toneColor(theme, tone);
                const wallet = b.wallet;
                return (
                  <Card key={b.bill.id} padded={16}>
                    <Pressable onPress={() => openEdit(b)} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <IconBadge name={b.bill.icon as IconName} color={b.bill.color} size={42} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={{ fontFamily: fonts.bold, fontSize: 14.5, color: theme.text }} numberOfLines={1}>
                            {b.bill.name}
                          </Text>
                          <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: c, marginTop: 2 }}>
                            {billStatusLabel(b, now)}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ fontFamily: fonts.extrabold, fontSize: 15.5, color: theme.text }}>
                            {formatMoney(b.bill.amount, currency)}
                          </Text>
                          <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint, marginTop: 2 }}>
                            {getCategory(b.bill.categoryId).name}
                          </Text>
                        </View>
                      </View>
                    </Pressable>

                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: 12,
                        paddingTop: 12,
                        borderTopWidth: 1,
                        borderTopColor: theme.border,
                        gap: 10,
                      }}
                    >
                      {b.paid ? (
                        <>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                            <Ionicons name="checkmark-circle" size={17} color={theme.positive} />
                            <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted }} numberOfLines={1}>
                              Paid{wallet ? ` from ${wallet.name}` : ''}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => handleUndo(b)}
                            hitSlop={8}
                            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, paddingHorizontal: 4 })}
                          >
                            <Text style={{ fontFamily: fonts.bold, fontSize: 12.5, color: theme.textMuted }}>Undo</Text>
                          </Pressable>
                        </>
                      ) : (
                        <>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                            <Ionicons name="wallet-outline" size={15} color={theme.textFaint} />
                            <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted }} numberOfLines={1}>
                              {wallet ? `Pay from ${wallet.name}` : 'No wallet selected'}
                            </Text>
                          </View>
                          <AppButton
                            title="Mark paid"
                            icon="checkmark"
                            size="sm"
                            variant={b.status === 'overdue' ? 'accent' : 'secondary'}
                            onPress={() => handlePay(b)}
                          />
                        </>
                      )}
                    </View>
                  </Card>
                );
              })}
            </View>
          </>
        )}

        <Pressable
          onPress={openNew}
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
            Add a bill
          </Text>
        </Pressable>

        <Text style={{ fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, color: theme.textFaint, textAlign: 'center', marginTop: 14 }}>
          Marking a bill as paid records an expense from its wallet. Tap a bill to edit it.
        </Text>
      </ScrollView>

      <BillFormSheet visible={formOpen} onClose={() => setFormOpen(false)} editing={editing} />
    </Screen>
  );
}
