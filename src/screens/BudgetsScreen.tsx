// Budgets screen showing monthly spending limits by category, progress bars, and an add/edit budget sheet.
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
  Badge,
  Card,
  Chip,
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
import { EXPENSE_CATEGORIES, SAVINGS_CATEGORY_ID, getCategory } from '../lib/categories';
import {
  formatAmountInput,
  formatMoney,
  monthKeyOf,
  monthLabel,
  parseAmount,
  sanitizeAmountInput,
} from '../lib/format';
import {
  budgetProgress,
  budgetStatusColor,
  budgetTotals,
  monthTransactions,
  type BudgetProgress,
} from '../lib/selectors';
import type { RootStackParamList } from '../navigation/types';

// Bottom sheet form to create a new monthly category budget, edit its limit, or remove it.
function BudgetFormSheet({
  visible,
  onClose,
  editing,
}: {
  visible: boolean;
  onClose: () => void;
  editing: BudgetProgress | null;
}) {
  const theme = useTheme();
  const toast = useToast();
  const { state, setBudget, removeBudget } = useApp();
  const currency = state.settings.currency;
  const now = new Date();

  const [categoryId, setCategoryId] = useState('food');
  const [limitStr, setLimitStr] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Only offer expense categories that don't already have a budget (except the one being edited).
  const options = useMemo(
    () =>
      EXPENSE_CATEGORIES.filter(
        (c) =>
          c.id !== SAVINGS_CATEGORY_ID &&
          (c.id === editing?.categoryId || !state.budgets.some((b) => b.categoryId === c.id)),
      ),
    [state.budgets, editing],
  );

  useEffect(() => {
    if (!visible) return;
    if (editing) {
      setCategoryId(editing.categoryId);
      setLimitStr(String(editing.limit));
    } else {
      const first = EXPENSE_CATEGORIES.find(
        (c) => c.id !== SAVINGS_CATEGORY_ID && !state.budgets.some((b) => b.categoryId === c.id),
      );
      setCategoryId(first?.id ?? 'food');
      setLimitStr('');
    }
    setError(null);
    setConfirmRemove(false);
  }, [visible, editing]);

  // Load last month's spending for the selected category as a helpful quick-fill suggestion.
  const lastMonthSpent = useMemo(() => {
    const lastKey = monthKeyOf(new Date(now.getFullYear(), now.getMonth() - 1, 15));
    let sum = 0;
    for (const tx of monthTransactions(state, lastKey)) {
      if (tx.type === 'expense' && tx.categoryId === categoryId) sum += tx.amount + (tx.fee ?? 0);
    }
    return sum;
  }, [state, categoryId]);

  // Validates the limit and saves the budget to app state.
  const handleSave = () => {
    const limit = parseAmount(limitStr);
    if (limit <= 0) {
      setError('Enter a monthly limit greater than zero.');
      return;
    }
    setBudget(categoryId, limit);
    toast.show(`${getCategory(categoryId).name} budget saved`, {
      tone: 'success',
      icon: 'checkmark-circle',
    });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={editing ? 'Edit budget' : 'New monthly budget'}
      subtitle="Pick a category and set how much you want to spend each month."
    >
      <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted, marginBottom: 8, marginLeft: 4 }}>
        Category
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {options.map((cat) => {
          const selected = cat.id === categoryId;
          return (
            <Pressable
              key={cat.id}
              onPress={() => {
                setCategoryId(cat.id);
                setError(null);
              }}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                height: 40,
                paddingHorizontal: 12,
                borderRadius: 20,
                backgroundColor: selected ? hexA(cat.color, theme.dark ? 0.3 : 0.18) : theme.surfaceAlt,
                borderWidth: 1.5,
                borderColor: selected ? cat.color : 'transparent',
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Ionicons name={cat.icon as IconName} size={15} color={selected ? cat.color : theme.textMuted} />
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
      </View>

      <TextField
        label={`Monthly limit (${currency})`}
        value={formatAmountInput(limitStr, currency)}
        onChangeText={(t) => {
          setLimitStr(sanitizeAmountInput(t, currency));
          setError(null);
        }}
        placeholder="0"
        keyboardType="decimal-pad"
        icon="pie-chart-outline"
        error={error ?? undefined}
        returnKeyType="done"
        onSubmitEditing={handleSave}
      />

      {lastMonthSpent > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted }}>
            Last month you spent {formatMoney(lastMonthSpent, currency)}.
          </Text>
          <Chip
            label="Use this amount"
            size="sm"
            icon="sparkles-outline"
            onPress={() => setLimitStr(String(Math.round(lastMonthSpent / 1000) * 1000))}
          />
        </View>
      ) : null}

      <View style={{ marginTop: 18 }}>
        <AppButton
          title={editing ? 'Save budget' : 'Create budget'}
          icon="checkmark"
          fullWidth
          onPress={handleSave}
        />
      </View>

      {editing ? (
        <View style={{ marginTop: 14 }}>
          {confirmRemove ? (
            <ConfirmInline
              message={`Remove the ${editing.name} budget? Your transactions stay untouched.`}
              confirmLabel="Remove budget"
              onCancel={() => setConfirmRemove(false)}
              onConfirm={() => {
                removeBudget(editing.budget.id);
                toast.show('Budget removed', { tone: 'success', icon: 'trash-outline' });
                onClose();
              }}
            />
          ) : (
            <AppButton
              title="Remove budget"
              icon="trash-outline"
              variant="danger"
              size="sm"
              fullWidth
              onPress={() => setConfirmRemove(true)}
            />
          )}
        </View>
      ) : null}
    </Sheet>
  );
}

// Main Budgets screen listing overall monthly usage and individual category budget cards.
export function BudgetsScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { state } = useApp();
  const currency = state.settings.currency;
  const now = new Date();
  const key = monthKeyOf(now);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetProgress | null>(null);

  const rows = useMemo(() => budgetProgress(state, key, now), [state, key]);
  const totals = budgetTotals(rows);
  const overCount = rows.filter((r) => r.status === 'over').length;
  const remainingCategories = EXPENSE_CATEGORIES.filter(
    (c) => c.id !== SAVINGS_CATEGORY_ID && !state.budgets.some((b) => b.categoryId === c.id),
  );

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (row: BudgetProgress) => {
    setEditing(row);
    setFormOpen(true);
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
            Budgets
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
          accessibilityLabel="Add budget"
        />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        {rows.length === 0 ? (
          <Card>
            <EmptyState
              icon="pie-chart-outline"
              title="No budgets yet"
              message="Set monthly limits for things like food, transport and shopping. We'll track them automatically as you spend."
              actionLabel="Create your first budget"
              onAction={openNew}
            />
          </Card>
        ) : (
          <>
            {/* Summary */}
            <Card>
              <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted }}>
                Spent this month
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                <Text style={{ fontFamily: fonts.extrabold, fontSize: 30, letterSpacing: -0.9, color: theme.text }}>
                  {formatMoney(totals.spent, currency)}
                </Text>
                <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: theme.textMuted, marginBottom: 5 }}>
                  of {formatMoney(totals.limit, currency)}
                </Text>
              </View>
              <View style={{ marginTop: 14 }}>
                <ProgressBar
                  value={totals.pct}
                  color={totals.pct >= 1 ? theme.negative : totals.pct >= 0.85 ? theme.accent : theme.primary}
                  height={10}
                />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 13.5, color: totals.remaining >= 0 ? theme.positive : theme.negative }}>
                  {totals.remaining >= 0
                    ? `${formatMoney(totals.remaining, currency)} left`
                    : `${formatMoney(Math.abs(totals.remaining), currency)} over budget`}
                </Text>
                <Badge
                  label={`${Math.round(totals.pct * 100)}% used`}
                  tone={overCount > 0 ? 'negative' : totals.pct >= 0.85 ? 'warning' : 'positive'}
                />
              </View>
              <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 10, lineHeight: 18 }}>
                {overCount > 0
                  ? `${overCount} budget${overCount === 1 ? '' : 's'} over the limit — trim spending where you can.`
                  : `You're on track across ${rows.length} budget${rows.length === 1 ? '' : 's'}.`}
              </Text>
            </Card>

            {/* Budget cards */}
            <View style={{ gap: 12, marginTop: 14 }}>
              {rows.map((b) => {
                const color = toneColor(theme, budgetStatusColor(b.status));
                return (
                  <Card key={b.budget.id} padded={16} onPress={() => openEdit(b)}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <IconBadge name={b.icon as IconName} color={b.color} size={42} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: theme.text }} numberOfLines={1}>
                          {b.name}
                        </Text>
                        <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted, marginTop: 2 }}>
                          {formatMoney(b.spent, currency)} of {formatMoney(b.limit, currency)}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontFamily: fonts.extrabold, fontSize: 16, color }}>
                          {Math.round(b.pct * 100)}%
                        </Text>
                        <Text style={{ fontFamily: fonts.semibold, fontSize: 11.5, color: theme.textMuted, marginTop: 1 }}>
                          {b.remaining >= 0
                            ? `${formatMoney(b.remaining, currency, { compact: true })} left`
                            : `${formatMoney(-b.remaining, currency, { compact: true })} over`}
                        </Text>
                      </View>
                    </View>
                    <View style={{ marginTop: 12 }}>
                      <ProgressBar value={b.pct} color={color} height={8} />
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, gap: 8 }}>
                      <Badge
                        label={b.status === 'over' ? 'Over budget' : b.status === 'near' ? 'Watch out' : 'On track'}
                        tone={b.status === 'over' ? 'negative' : b.status === 'near' ? 'warning' : 'positive'}
                      />
                      <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textMuted, flexShrink: 1, textAlign: 'right' }}>
                        {b.status === 'over'
                          ? `${b.txCount} transaction${b.txCount === 1 ? '' : 's'}`
                          : b.daysLeft > 0 && b.dailyLeft > 0
                            ? `${formatMoney(b.dailyLeft, currency, { compact: true })}/day left · ${b.daysLeft}d`
                            : `${b.txCount} transaction${b.txCount === 1 ? '' : 's'}`}
                      </Text>
                    </View>
                  </Card>
                );
              })}
            </View>
          </>
        )}

        {remainingCategories.length > 0 ? (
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
              Add a budget
            </Text>
          </Pressable>
        ) : null}

        <Text style={{ fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, color: theme.textFaint, textAlign: 'center', marginTop: 14 }}>
          Budgets reset automatically at the start of every month. Tap a budget to edit or remove it.
        </Text>
      </ScrollView>

      <BudgetFormSheet visible={formOpen} onClose={() => setFormOpen(false)} editing={editing} />
    </Screen>
  );
}
