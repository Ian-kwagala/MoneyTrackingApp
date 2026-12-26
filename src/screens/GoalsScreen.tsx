// Savings goals screen for creating goals, adding money toward them, and reviewing contribution history.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fonts, hexA, radius, useTheme } from '../theme';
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
import { GOAL_COLORS, GOAL_ICONS } from '../lib/categories';
import {
  addMonths,
  dateLabel,
  formatAmountInput,
  formatDateLong,
  formatMoney,
  parseAmount,
  sanitizeAmountInput,
} from '../lib/format';
import { goalsProgress, type GoalProgress } from '../lib/selectors';
import type { RootStackParamList } from '../navigation/types';

// Formats a friendly countdown text for a goal's deadline.
function deadlineText(g: GoalProgress): string {
  if (g.completed) return 'Goal reached';
  if (g.daysLeft === undefined) return 'No deadline';
  if (g.daysLeft < 0) return `Deadline passed ${Math.abs(g.daysLeft)}d ago`;
  if (g.daysLeft === 0) return 'Due today';
  return `${g.daysLeft} days left`;
}

// ---------- Add goal sheet ----------

// Bottom sheet form for creating a new savings goal with name, target, deadline, icon, and color.
function AddGoalSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const theme = useTheme();
  const toast = useToast();
  const { state, addGoal } = useApp();
  const currency = state.settings.currency;

  const [name, setName] = useState('');
  const [targetStr, setTargetStr] = useState('');
  const [months, setMonths] = useState<number | null>(6);
  const [icon, setIcon] = useState<string>(GOAL_ICONS[0]);
  const [color, setColor] = useState<string>(GOAL_COLORS[0]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName('');
    setTargetStr('');
    setMonths(6);
    setIcon(GOAL_ICONS[0]);
    setColor(GOAL_COLORS[0]);
    setError(null);
  }, [visible]);

  const deadlineDate = useMemo(() => {
    if (!months) return null;
    const d = addMonths(new Date(), months);
    return new Date(d.getFullYear(), d.getMonth(), 28);
  }, [months]);

  const handleSave = () => {
    const target = parseAmount(targetStr);
    if (!name.trim()) {
      setError('Give your goal a name.');
      return;
    }
    if (target <= 0) {
      setError('Enter a target amount greater than zero.');
      return;
    }
    addGoal({
      name: name.trim(),
      target,
      deadline: deadlineDate ? deadlineDate.toISOString() : undefined,
      icon,
      color,
    });
    toast.show(`Goal "${name.trim()}" created`, { tone: 'success', icon: 'flag' });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="New savings goal"
      subtitle="Name it, set a target and pick a target date."
    >
      <TextField
        label="Goal name"
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError(null);
        }}
        placeholder="e.g. Emergency fund"
        icon="flag-outline"
        maxLength={32}
        returnKeyType="next"
      />
      <TextField
        label={`Target amount (${currency})`}
        value={formatAmountInput(targetStr, currency)}
        onChangeText={(t) => {
          setTargetStr(sanitizeAmountInput(t, currency));
          setError(null);
        }}
        placeholder="0"
        keyboardType="decimal-pad"
        icon="trophy-outline"
        error={error ?? undefined}
        style={{ marginTop: 12 }}
        returnKeyType="done"
      />

      <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted, marginTop: 16, marginBottom: 8, marginLeft: 4 }}>
        Target date
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {[
          { label: '3 months', value: 3 },
          { label: '6 months', value: 6 },
          { label: '12 months', value: 12 },
        ].map((opt) => (
          <Chip
            key={opt.value}
            label={opt.label}
            selected={months === opt.value}
            onPress={() => setMonths(opt.value)}
          />
        ))}
        <Chip label="No deadline" selected={months === null} onPress={() => setMonths(null)} />
      </View>
      <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 9, marginLeft: 4 }}>
        {deadlineDate ? `Target date: ${formatDateLong(deadlineDate)}` : 'No deadline — save at your own pace.'}
      </Text>

      <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted, marginTop: 16, marginBottom: 8, marginLeft: 4 }}>
        Icon & color
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {GOAL_ICONS.map((ic) => {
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
                backgroundColor: selected ? hexA(color, theme.dark ? 0.32 : 0.2) : theme.surfaceAlt,
                borderWidth: 1.5,
                borderColor: selected ? color : 'transparent',
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Ionicons name={ic as IconName} size={20} color={selected ? color : theme.textMuted} />
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {GOAL_COLORS.map((c) => {
          const selected = c === color;
          return (
            <Pressable
              key={c}
              onPress={() => setColor(c)}
              style={({ pressed }) => ({
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: c,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: selected ? 3 : 0,
                borderColor: theme.surface,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              {selected ? <Ionicons name="checkmark" size={18} color="#FFFFFF" /> : null}
            </Pressable>
          );
        })}
      </View>

      <View style={{ marginTop: 18 }}>
        <AppButton title="Create goal" icon="flag" fullWidth onPress={handleSave} />
      </View>
    </Sheet>
  );
}

// ---------- Contribute sheet ----------

// Bottom sheet for transferring money from a chosen wallet into a savings goal.
function ContributeSheet({
  visible,
  onClose,
  goal,
}: {
  visible: boolean;
  onClose: () => void;
  goal: GoalProgress | null;
}) {
  const theme = useTheme();
  const toast = useToast();
  const { state, contributeToGoal } = useApp();
  const currency = state.settings.currency;

  const [amountStr, setAmountStr] = useState('');
  const [walletId, setWalletId] = useState(state.wallets[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setAmountStr('');
    setWalletId(state.wallets[0]?.id ?? '');
    setError(null);
  }, [visible]);

  if (!goal) {
    return (
      <Sheet visible={visible} onClose={onClose} title="Add money">
        <View />
      </Sheet>
    );
  }

  const quickAmounts = [50000, 100000, 250000, 500000];

  const handleSave = () => {
    const amount = parseAmount(amountStr);
    if (amount <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (!walletId) {
      setError('Choose a wallet to move money from.');
      return;
    }
    const tx = contributeToGoal(goal.goal.id, amount, walletId);
    if (tx) {
      toast.show(`${formatMoney(amount, currency)} added to ${goal.goal.name}`, {
        tone: 'success',
        icon: 'shield-checkmark',
      });
      onClose();
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Add money to goal"
      subtitle="Money moves from the wallet you pick and counts as savings, not spending."
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          backgroundColor: theme.surfaceAlt,
          borderRadius: 18,
          padding: 12,
          marginBottom: 16,
        }}
      >
        <IconBadge name={goal.goal.icon as IconName} color={goal.goal.color} size={42} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 14.5, color: theme.text }}>{goal.goal.name}</Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted, marginTop: 1 }}>
            {formatMoney(goal.goal.saved, currency)} of {formatMoney(goal.goal.target, currency)} saved
          </Text>
        </View>
        <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: goal.goal.color }}>
          {Math.round(Math.min(1, goal.pct) * 100)}%
        </Text>
      </View>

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
        returnKeyType="done"
        onSubmitEditing={handleSave}
      />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        {quickAmounts.map((a) => (
          <Chip
            key={a}
            label={formatMoney(a, currency, { compact: true })}
            size="sm"
            onPress={() => {
              setAmountStr(String(a));
              setError(null);
            }}
          />
        ))}
      </View>

      <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted, marginTop: 16, marginBottom: 8, marginLeft: 4 }}>
        Move money from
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
      <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textFaint, marginTop: 8, marginLeft: 4 }}>
        Balance: {formatMoney(state.wallets.find((w) => w.id === walletId)?.balance ?? 0, currency)}
      </Text>

      <View style={{ marginTop: 18 }}>
        <AppButton title="Add to goal" icon="add" fullWidth onPress={handleSave} />
      </View>
    </Sheet>
  );
}

// ---------- Goal detail sheet ----------

// Bottom sheet showing a goal's full progress, contribution history, and delete option.
function GoalDetailSheet({
  visible,
  onClose,
  goal,
  onContribute,
}: {
  visible: boolean;
  onClose: () => void;
  goal: GoalProgress | null;
  onContribute: (g: GoalProgress) => void;
}) {
  const theme = useTheme();
  const toast = useToast();
  const { state, deleteGoal } = useApp();
  const currency = state.settings.currency;
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) setConfirmDelete(false);
  }, [visible]);

  if (!goal) {
    return (
      <Sheet visible={visible} onClose={onClose} title="Goal">
        <View />
      </Sheet>
    );
  }

  const contributions = [...goal.goal.contributions].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  return (
    <Sheet visible={visible} onClose={onClose} title="Goal details">
      <View style={{ alignItems: 'center', paddingBottom: 6 }}>
        <IconBadge name={goal.goal.icon as IconName} color={goal.goal.color} size={60} iconSize={28} />
        <Text style={{ fontFamily: fonts.extrabold, fontSize: 20, color: theme.text, marginTop: 10 }}>
          {goal.goal.name}
        </Text>
        <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: theme.textMuted, marginTop: 2 }}>
          {formatMoney(goal.goal.saved, currency)} saved of {formatMoney(goal.goal.target, currency)}
        </Text>
        <View style={{ width: '100%', marginTop: 14 }}>
          <ProgressBar value={goal.pct} color={goal.goal.color} height={10} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 8 }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: goal.goal.color }}>
            {Math.round(Math.min(1, goal.pct) * 100)}% complete
          </Text>
          <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted }}>
            {deadlineText(goal)}
          </Text>
        </View>
        {!goal.completed && goal.monthlyNeeded ? (
          <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 8, textAlign: 'center' }}>
            Save about {formatMoney(goal.monthlyNeeded, currency, { compact: true })} per month to reach it on time.
          </Text>
        ) : null}
      </View>

      <View style={{ height: 1, backgroundColor: theme.border, marginVertical: 14 }} />

      <Text style={{ fontFamily: fonts.bold, fontSize: 14.5, color: theme.text, marginBottom: 6 }}>
        Contributions ({contributions.length})
      </Text>
      {contributions.length === 0 ? (
        <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: theme.textMuted, paddingVertical: 10 }}>
          No contributions yet. Add money to get started.
        </Text>
      ) : (
        contributions.map((c, i) => {
          const wallet = state.wallets.find((w) => w.id === c.walletId);
          return (
            <View
              key={c.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingVertical: 10,
                borderBottomWidth: i === contributions.length - 1 ? 0 : 1,
                borderBottomColor: theme.border,
              }}
            >
              <IconBadge name="arrow-down-circle" color={goal.goal.color} size={34} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 13.5, color: theme.text }}>
                  {formatMoney(c.amount, currency)}
                </Text>
                <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted, marginTop: 1 }}>
                  {dateLabel(c.date)}
                  {wallet ? ` · from ${wallet.name}` : ''}
                </Text>
              </View>
            </View>
          );
        })
      )}

      <View style={{ marginTop: 16, gap: 10 }}>
        {!goal.completed ? (
          <AppButton
            title="Add money"
            icon="add"
            fullWidth
            onPress={() => {
              onClose();
              onContribute(goal);
            }}
          />
        ) : null}
        {confirmDelete ? (
          <ConfirmInline
            message={`Delete "${goal.goal.name}"? Past contributions stay in your transaction history as savings.`}
            confirmLabel="Delete goal"
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() => {
              deleteGoal(goal.goal.id);
              toast.show('Goal deleted', { tone: 'success', icon: 'trash-outline' });
              onClose();
            }}
          />
        ) : (
          <AppButton
            title="Delete goal"
            icon="trash-outline"
            variant="danger"
            size="sm"
            fullWidth
            onPress={() => setConfirmDelete(true)}
          />
        )}
      </View>
    </Sheet>
  );
}

// ---------- Screen ----------

// Main Savings Goals screen displaying total saved across all goals and individual goal cards.
export function GoalsScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { state } = useApp();
  const currency = state.settings.currency;
  const now = useMemo(() => new Date(), [state]);

  const [addOpen, setAddOpen] = useState(false);
  const [contributeGoal, setContributeGoal] = useState<GoalProgress | null>(null);
  const [detailGoal, setDetailGoal] = useState<GoalProgress | null>(null);

  const goals = useMemo(() => goalsProgress(state, now), [state, now]);
  const totalSaved = goals.reduce((s, g) => s + g.goal.saved, 0);
  const totalTarget = goals.reduce((s, g) => s + g.goal.target, 0);
  const overallPct = totalTarget > 0 ? totalSaved / totalTarget : 0;
  const completed = goals.filter((g) => g.completed).length;

  // Keep sheets in sync with live state
  const liveContribute = contributeGoal
    ? goals.find((g) => g.goal.id === contributeGoal.goal.id) ?? null
    : null;
  const liveDetail = detailGoal ? goals.find((g) => g.goal.id === detailGoal.goal.id) ?? null : null;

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
            Savings goals
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 1 }}>
            {goals.length} goal{goals.length === 1 ? '' : 's'}
            {completed > 0 ? ` · ${completed} reached` : ''}
          </Text>
        </View>
        <IconButton
          name="add"
          variant="soft"
          color={theme.primary}
          size={24}
          onPress={() => setAddOpen(true)}
          accessibilityLabel="Add goal"
        />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        {goals.length === 0 ? (
          <Card>
            <EmptyState
              icon="flag-outline"
              title="No savings goals yet"
              message="Create a goal for something that matters — an emergency fund, a trip or a new laptop — and watch it grow."
              actionLabel="Create your first goal"
              onAction={() => setAddOpen(true)}
            />
          </Card>
        ) : (
          <>
            <Card>
              <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted }}>
                Total saved toward goals
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                <Text style={{ fontFamily: fonts.extrabold, fontSize: 30, letterSpacing: -0.9, color: theme.text }}>
                  {formatMoney(totalSaved, currency)}
                </Text>
                <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: theme.textMuted, marginBottom: 5 }}>
                  of {formatMoney(totalTarget, currency)}
                </Text>
              </View>
              <View style={{ marginTop: 14 }}>
                <ProgressBar value={overallPct} color={theme.primary} height={10} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: theme.primary }}>
                  {Math.round(overallPct * 100)}% of all goals funded
                </Text>
                <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted }}>
                  {formatMoney(Math.max(0, totalTarget - totalSaved), currency, { compact: true })} to go
                </Text>
              </View>
            </Card>

            <View style={{ gap: 12, marginTop: 14 }}>
              {goals.map((g) => {
                const savedPct = Math.min(1, g.pct);
                return (
                  <Card key={g.goal.id} padded={16}>
                    <Pressable onPress={() => setDetailGoal(g)} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <IconBadge name={g.goal.icon as IconName} color={g.goal.color} size={46} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={{ fontFamily: fonts.bold, fontSize: 15.5, color: theme.text }} numberOfLines={1}>
                            {g.goal.name}
                          </Text>
                          <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: g.completed ? theme.positive : theme.textMuted, marginTop: 2 }}>
                            {deadlineText(g)}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ fontFamily: fonts.extrabold, fontSize: 17, color: g.goal.color }}>
                            {Math.round(savedPct * 100)}%
                          </Text>
                          {g.completed ? <Badge label="Reached" tone="positive" icon="trophy" /> : null}
                        </View>
                      </View>
                      <View style={{ marginTop: 12 }}>
                        <ProgressBar value={g.pct} color={g.goal.color} height={8} />
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                        <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: theme.text }}>
                          {formatMoney(g.goal.saved, currency)}
                        </Text>
                        <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted }}>
                          of {formatMoney(g.goal.target, currency)}
                        </Text>
                      </View>
                      {!g.completed && g.monthlyNeeded ? (
                        <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textFaint, marginTop: 6 }}>
                          Save {formatMoney(g.monthlyNeeded, currency, { compact: true })}/month to finish on time
                        </Text>
                      ) : null}
                    </Pressable>

                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                      {!g.completed ? (
                        <AppButton
                          title="Add money"
                          icon="add"
                          variant="secondary"
                          size="sm"
                          style={{ flex: 1 }}
                          onPress={() => setContributeGoal(g)}
                        />
                      ) : null}
                      <AppButton
                        title="Details"
                        icon="list-outline"
                        variant="outline"
                        size="sm"
                        style={{ flex: 1 }}
                        onPress={() => setDetailGoal(g)}
                      />
                    </View>
                  </Card>
                );
              })}
            </View>
          </>
        )}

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
            Add a savings goal
          </Text>
        </Pressable>
      </ScrollView>

      <AddGoalSheet visible={addOpen} onClose={() => setAddOpen(false)} />
      <ContributeSheet
        visible={!!contributeGoal}
        onClose={() => setContributeGoal(null)}
        goal={liveContribute}
      />
      <GoalDetailSheet
        visible={!!detailGoal}
        onClose={() => setDetailGoal(null)}
        goal={liveDetail}
        onContribute={(g) => setContributeGoal(g)}
      />
    </Screen>
  );
}
