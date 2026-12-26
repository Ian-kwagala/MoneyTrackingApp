// SMS Capture screen that turns mobile money and bank SMS alerts into tracked transactions.
// Supports auto-capture toggle, reviewing pending alerts, pasting SMS from clipboard, sample alerts, and history.
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fonts, hexA, useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import { useToast } from '../components/Toast';
import {
  AppButton,
  Badge,
  Card,
  IconBadge,
  IconButton,
  Screen,
  SectionHeader,
  TextField,
  ToggleRow,
  type IconName,
} from '../components/ui';
import { CategoryPickerSheet, WalletPickerSheet } from '../components/pickers';
import { getCategory } from '../lib/categories';
import { dateLabel, formatMoney, formatTime } from '../lib/format';
import { getSampleSms, type SampleSms } from '../lib/smsParser';
import type { SmsAlert, SmsProvider } from '../types';
import type { RootStackParamList } from '../navigation/types';

// Display label, icon, and brand color for each SMS provider.
const PROVIDER_META: Record<SmsProvider, { label: string; icon: IconName; color: string }> = {
  mtn: { label: 'MTN MoMo', icon: 'phone-portrait', color: '#FFCB05' },
  airtel: { label: 'Airtel Money', icon: 'phone-portrait', color: '#E40000' },
  bank: { label: 'Bank', icon: 'business', color: '#274690' },
  unknown: { label: 'SMS', icon: 'chatbubble-ellipses', color: '#8A94A6' },
};

// ---------- Pending alert card ----------

// Card for a parsed SMS waiting for user confirmation (lets user adjust wallet, category, or balance sync).
function PendingAlertCard({ alert }: { alert: SmsAlert }) {
  const theme = useTheme();
  const toast = useToast();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { state, confirmSms, dismissSms } = useApp();
  const currency = state.settings.currency;
  const parsed = alert.parsed;
  const isIn = parsed?.direction === 'in';
  const meta = PROVIDER_META[alert.provider];

  const [walletId, setWalletId] = useState(alert.walletId ?? state.wallets[0]?.id ?? '');
  const [categoryId, setCategoryId] = useState(
    alert.categoryId ?? (isIn ? 'other_income' : 'other'),
  );
  const [syncBalance, setSyncBalance] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);

  if (!parsed) return null;

  const wallet = state.wallets.find((w) => w.id === walletId);
  const cat = getCategory(categoryId);
  const amountColor = isIn ? theme.positive : theme.text;

  const handleConfirm = () => {
    const tx = confirmSms(alert.id, { walletId, categoryId, syncBalance });
    if (tx) {
      toast.show(
        `${isIn ? 'Income' : 'Expense'} of ${formatMoney(parsed.amount, currency)} logged`,
        { tone: 'success', icon: 'checkmark-circle' },
      );
    } else {
      toast.show('Could not add this alert', { tone: 'error' });
    }
  };

  return (
    <Card style={{ marginBottom: 12, borderColor: theme.accent, borderWidth: 1.5 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconBadge name={meta.icon} color={meta.color} size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 14.5, color: theme.text }} numberOfLines={1}>
            {parsed.action}
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted, marginTop: 2 }} numberOfLines={1}>
            {meta.label} · {dateLabel(alert.receivedAt)} {formatTime(alert.receivedAt)}
          </Text>
        </View>
        <Text style={{ fontFamily: fonts.extrabold, fontSize: 17, color: amountColor }} numberOfLines={1}>
          {isIn ? '+' : '-'}
          {formatMoney(parsed.amount, currency)}
        </Text>
      </View>

      <View style={{ backgroundColor: theme.surfaceAlt, borderRadius: 14, padding: 11, marginTop: 12 }}>
        <Text style={{ fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: theme.textMuted }} numberOfLines={4}>
          {alert.raw}
        </Text>
      </View>

      {(parsed.counterparty || parsed.fee || parsed.balance !== undefined) ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {parsed.counterparty ? (
            <Badge label={parsed.counterparty} tone="neutral" icon="person-outline" />
          ) : null}
          {parsed.fee ? (
            <Badge label={`Fee ${formatMoney(parsed.fee, currency)}`} tone="neutral" icon="cash-outline" />
          ) : null}
          {parsed.balance !== undefined ? (
            <Badge label={`Balance ${formatMoney(parsed.balance, currency)}`} tone="neutral" icon="wallet-outline" />
          ) : null}
        </View>
      ) : null}

      {/* Detected wallet + category */}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Pressable
          onPress={() => setWalletOpen(true)}
          style={({ pressed }) => ({
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7,
            height: 42,
            paddingHorizontal: 10,
            borderRadius: 14,
            backgroundColor: theme.surfaceAlt,
            borderWidth: 1,
            borderColor: theme.border,
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: wallet?.color ?? theme.textFaint }} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 10.5, color: theme.textFaint }}>Wallet</Text>
            <Text style={{ fontFamily: fonts.bold, fontSize: 12.5, color: theme.text }} numberOfLines={1}>
              {wallet?.name ?? 'Choose wallet'}
            </Text>
          </View>
          <Ionicons name="chevron-down" size={15} color={theme.textFaint} />
        </Pressable>
        <Pressable
          onPress={() => setCatOpen(true)}
          style={({ pressed }) => ({
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7,
            height: 42,
            paddingHorizontal: 10,
            borderRadius: 14,
            backgroundColor: theme.surfaceAlt,
            borderWidth: 1,
            borderColor: theme.border,
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <Ionicons name={cat.icon as IconName} size={15} color={cat.color} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 10.5, color: theme.textFaint }}>Category</Text>
            <Text style={{ fontFamily: fonts.bold, fontSize: 12.5, color: theme.text }} numberOfLines={1}>
              {cat.name}
            </Text>
          </View>
          <Ionicons name="chevron-down" size={15} color={theme.textFaint} />
        </Pressable>
      </View>

      {parsed.balance !== undefined ? (
        <Pressable
          onPress={() => setSyncBalance((v) => !v)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 12 }}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 7,
              borderWidth: 1.5,
              borderColor: syncBalance ? theme.primary : theme.borderStrong,
              backgroundColor: syncBalance ? theme.primary : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {syncBalance ? <Ionicons name="checkmark" size={15} color={theme.onPrimary} /> : null}
          </View>
          <Text style={{ flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted }}>
            Update {wallet?.name ?? 'wallet'} balance to {formatMoney(parsed.balance, currency)} from the SMS
          </Text>
        </Pressable>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        <AppButton
          title="Dismiss"
          variant="outline"
          size="sm"
          onPress={() => {
            dismissSms(alert.id);
            toast.show('Alert dismissed', { icon: 'close-circle-outline' });
          }}
        />
        <AppButton
          title="Edit"
          icon="create-outline"
          variant="outline"
          size="sm"
          onPress={() => navigation.navigate('AddTransaction', { smsAlertId: alert.id })}
        />
        <AppButton
          title="Confirm"
          icon="checkmark"
          size="sm"
          style={{ flex: 1 }}
          onPress={handleConfirm}
        />
      </View>

      <WalletPickerSheet
        visible={walletOpen}
        onClose={() => setWalletOpen(false)}
        onSelect={setWalletId}
        selectedId={walletId}
        title="Choose wallet"
      />
      <CategoryPickerSheet
        visible={catOpen}
        onClose={() => setCatOpen(false)}
        onSelect={setCategoryId}
        selectedId={categoryId}
        type={isIn ? 'income' : 'expense'}
      />
    </Card>
  );
}

// ---------- History row ----------

// Row displaying a past SMS alert that was already added, dismissed, or ignored.
function AlertHistoryRow({ alert }: { alert: SmsAlert }) {
  const theme = useTheme();
  const { state, deleteSmsAlert } = useApp();
  const currency = state.settings.currency;
  const parsed = alert.parsed;
  const meta = PROVIDER_META[alert.provider];
  const isAdded = alert.status === 'added';
  const isUnrecognized = alert.status === 'unrecognized';

  const title = isUnrecognized
    ? 'Not a money alert'
    : parsed
      ? `${parsed.action} · ${meta.label}`
      : 'SMS alert';
  const subtitle = parsed
    ? `${parsed.direction === 'in' ? '+' : '-'}${formatMoney(parsed.amount, currency)}${
        parsed.counterparty ? ` · ${parsed.counterparty}` : ''
      }`
    : alert.raw.slice(0, 70);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
        paddingVertical: 11,
      }}
    >
      <IconBadge
        name={isAdded ? 'checkmark-circle' : isUnrecognized ? 'help-circle-outline' : 'close-circle-outline'}
        color={isAdded ? theme.positive : theme.textFaint}
        size={38}
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 13.5, color: theme.text, flexShrink: 1 }} numberOfLines={1}>
            {title}
          </Text>
          {isAdded && alert.auto ? <Badge label="Auto" tone="primary" /> : null}
        </View>
        <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted, marginTop: 2 }} numberOfLines={1}>
          {subtitle}
        </Text>
        <Text style={{ fontFamily: fonts.medium, fontSize: 11.5, color: theme.textFaint, marginTop: 2 }}>
          {dateLabel(alert.receivedAt)} · {formatTime(alert.receivedAt)}
          {alert.status === 'dismissed' ? ' · dismissed' : isUnrecognized ? ' · ignored' : ''}
        </Text>
      </View>
      {!isAdded ? (
        <IconButton
          name="trash-outline"
          size={17}
          color={theme.textFaint}
          onPress={() => deleteSmsAlert(alert.id)}
          accessibilityLabel="Remove alert"
        />
      ) : null}
    </View>
  );
}

// ---------- Screen ----------

// Main SMS Capture screen.
export function SmsCaptureScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const toast = useToast();
  const { state, ingestSms, updateSettings } = useApp();
  const currency = state.settings.currency;

  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  const samples = useMemo(() => getSampleSms(new Date()), []);
  const pending = state.smsAlerts.filter((a) => a.status === 'pending');
  const history = state.smsAlerts.filter((a) => a.status !== 'pending');

  // Feeds an SMS string through the parser and shows a toast describing what happened.
  const handleIngest = (raw: string, sender: string) => {
    const res = ingestSms(raw, sender);
    if (res.autoAdded && res.alert.parsed) {
      const p = res.alert.parsed;
      toast.show(
        `Captured ${p.direction === 'in' ? '+' : '-'}${formatMoney(p.amount, currency)} · ${PROVIDER_META[res.alert.provider].label}`,
        { tone: 'success', icon: 'checkmark-circle' },
      );
    } else if (res.pending) {
      toast.show('Money alert detected — confirm it below', { tone: 'info', icon: 'chatbubble-ellipses' });
    } else {
      toast.show("That doesn't look like a money alert", { icon: 'information-circle' });
    }
    return res;
  };

  // Reads text from the device clipboard into the paste box.
  const handlePasteFromClipboard = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text && text.trim()) {
        setPasteText(text.trim());
        setPasteError(null);
      } else {
        setPasteError('Clipboard is empty. Copy a money SMS first.');
      }
    } catch {
      setPasteError('Clipboard is not available on this device.');
    }
  };

  // Captures the manually pasted SMS text and clears the box.
  const handleCapturePaste = () => {
    const text = pasteText.trim();
    if (!text) {
      setPasteError('Paste an SMS first, or try a sample alert below.');
      return;
    }
    handleIngest(text, 'Pasted SMS');
    setPasteText('');
    setPasteError(null);
  };

  const handleSample = (s: SampleSms) => {
    handleIngest(s.raw, s.sender);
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
            SMS Capture
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 1 }}>
            Turn alerts into transactions
          </Text>
        </View>
        {pending.length > 0 ? <Badge label={`${pending.length} to review`} tone="warning" icon="time-outline" /> : null}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Auto-capture toggle */}
        <Card>
          <ToggleRow
            icon="flash"
            iconColor={theme.accent}
            title="Auto-capture money alerts"
            subtitle="MTN MoMo, Airtel Money and bank alerts are read, matched to a wallet and logged the moment they arrive."
            value={state.settings.autoCapture}
            onValueChange={(v) => {
              updateSettings({ autoCapture: v });
              toast.show(
                v ? 'Auto-capture is on' : 'Auto-capture is off — new alerts will wait for review',
                { icon: 'flash', tone: v ? 'success' : 'default' },
              );
            }}
          />
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 7,
              marginTop: 14,
              paddingTop: 12,
              borderTopWidth: 1,
              borderTopColor: theme.border,
            }}
          >
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: state.settings.autoCapture ? theme.positive : theme.textFaint,
              }}
            />
            <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textMuted, flex: 1 }}>
              {state.settings.autoCapture
                ? 'On · high-confidence alerts are logged instantly; unclear ones wait for you.'
                : 'Off · every detected alert waits for your confirmation.'}
            </Text>
          </View>
        </Card>

        {/* Needs review */}
        {pending.length > 0 ? (
          <View style={{ marginTop: 22 }}>
            <SectionHeader title={`Needs review · ${pending.length}`} />
            {pending.map((a) => (
              <PendingAlertCard key={a.id} alert={a} />
            ))}
          </View>
        ) : null}

        {/* Paste SMS */}
        <View style={{ marginTop: 22 }}>
          <SectionHeader title="Paste an SMS" />
          <Card>
            <TextField
              value={pasteText}
              onChangeText={(t) => {
                setPasteText(t);
                setPasteError(null);
              }}
              placeholder="Paste a mobile money or bank SMS here…"
              multiline
              error={pasteError ?? undefined}
              inputStyle={{ fontSize: 13.5, lineHeight: 19 }}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <AppButton
                title="From clipboard"
                icon="clipboard-outline"
                variant="secondary"
                size="sm"
                style={{ flex: 1 }}
                onPress={handlePasteFromClipboard}
              />
              <AppButton
                title="Capture SMS"
                icon="arrow-forward-circle-outline"
                size="sm"
                style={{ flex: 1 }}
                onPress={handleCapturePaste}
              />
            </View>
          </Card>
        </View>

        {/* Sample alerts */}
        <View style={{ marginTop: 22 }}>
          <SectionHeader title="Try a sample alert" />
          <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginBottom: 10, marginTop: -4 }}>
            Demo stream — each sample runs through the exact same parser as a real SMS.
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 8 }}>
            {samples.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => handleSample(s)}
                style={({ pressed }) => ({
                  width: 118,
                  backgroundColor: theme.surface,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: theme.border,
                  padding: 12,
                  gap: 8,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 12,
                    backgroundColor: s.expected === 'in' ? theme.positiveSoft : s.expected === 'out' ? theme.surfaceHigh : theme.warningSoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons
                    name={s.icon as IconName}
                    size={17}
                    color={s.expected === 'in' ? theme.positive : s.expected === 'out' ? theme.text : theme.warning}
                  />
                </View>
                <Text style={{ fontFamily: fonts.bold, fontSize: 12.5, color: theme.text }} numberOfLines={2}>
                  {s.label}
                </Text>
                <Text style={{ fontFamily: fonts.medium, fontSize: 11, color: theme.textFaint }} numberOfLines={1}>
                  {s.sender}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* History */}
        <View style={{ marginTop: 22 }}>
          <SectionHeader title={`Captured alerts${history.length > 0 ? ` · ${history.length}` : ''}`} />
          <Card padded={16}>
            {history.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 18 }}>
                <Ionicons name="mail-open-outline" size={26} color={theme.textFaint} />
                <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: theme.textMuted, marginTop: 8, textAlign: 'center' }}>
                  No alerts yet. Try a sample or paste an SMS above.
                </Text>
              </View>
            ) : (
              history.map((a, i) => (
                <View key={a.id}>
                  <AlertHistoryRow alert={a} />
                  {i < history.length - 1 ? (
                    <View style={{ height: 1, backgroundColor: theme.border, marginLeft: 49 }} />
                  ) : null}
                </View>
              ))
            )}
          </Card>
        </View>

        {/* How it works */}
        <View style={{ marginTop: 22 }}>
          <SectionHeader title="How capture works" />
          <Card>
            {[
              { icon: 'chatbubble-ellipses-outline' as IconName, title: '1. An alert arrives', text: 'MTN MoMo, Airtel Money or your bank sends a transaction SMS.' },
              { icon: 'scan-outline' as IconName, title: '2. We read the details', text: 'Amount, direction, fee, balance, counterparty and reference are extracted.' },
              { icon: 'checkmark-done-outline' as IconName, title: '3. It lands in your books', text: 'The wallet is matched, a category is guessed and the transaction is logged.' },
            ].map((step, i) => (
              <View
                key={step.title}
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: 12,
                  marginBottom: i === 2 ? 0 : 14,
                }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    backgroundColor: hexA(theme.primary, theme.dark ? 0.24 : 0.12),
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name={step.icon} size={18} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 13.5, color: theme.text }}>{step.title}</Text>
                  <Text style={{ fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: theme.textMuted, marginTop: 2 }}>
                    {step.text}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
          <Text
            style={{
              fontFamily: fonts.medium,
              fontSize: 12,
              lineHeight: 18,
              color: theme.textFaint,
              textAlign: 'center',
              marginTop: 14,
              paddingHorizontal: 6,
            }}
          >
            In this preview, alerts arrive from the sample stream, your clipboard or pasted text — all handled by the
            same parser. On Android builds, forward money SMS from your SIM inbox to capture them hands-free.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
