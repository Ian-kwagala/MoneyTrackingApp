// Settings screen for editing display name, currency, light/dark theme, SMS auto-capture, and resetting app data.
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fonts, useTheme } from '../theme';
import { useApp } from '../store/AppStore';
import { useToast } from '../components/Toast';
import {
  AppButton,
  Card,
  Chip,
  ConfirmInline,
  IconBadge,
  IconButton,
  Screen,
  SegmentedControl,
  TextField,
  ToggleRow,
} from '../components/ui';
import { CURRENCIES, CURRENCY_CODES } from '../lib/format';
import type { ThemeMode } from '../types';
import type { RootStackParamList } from '../navigation/types';

// Lets the user customize preferences or restore demo data / start fresh with inline confirmation.
export function SettingsScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const toast = useToast();
  const { state, updateSettings, resetDemo, startFresh } = useApp();
  const settings = state.settings;

  // Toggle states for the inline "Are you sure?" boxes on the two reset buttons.
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmFresh, setConfirmFresh] = useState(false);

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
            Settings
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 1 }}>
            Make Pesa work the way you do
          </Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 44 }}>
        {/* Profile */}
        <Card>
          <Text style={{ fontFamily: fonts.bold, fontSize: 15.5, color: theme.text, marginBottom: 12 }}>
            Your profile
          </Text>
          <TextField
            label="Display name"
            value={settings.name}
            onChangeText={(t) => updateSettings({ name: t })}
            placeholder="What should we call you?"
            icon="person-outline"
            maxLength={28}
            returnKeyType="done"
          />
          <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textFaint, marginTop: 8, marginLeft: 4 }}>
            Used for the greeting on your dashboard.
          </Text>
        </Card>

        {/* Currency */}
        <Card style={{ marginTop: 14 }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 15.5, color: theme.text }}>
            Currency
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 2, marginBottom: 12 }}>
            Display only — amounts are not converted between currencies.
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {CURRENCY_CODES.map((code) => (
              <Chip
                key={code}
                label={code}
                selected={settings.currency === code}
                onPress={() => {
                  updateSettings({ currency: code });
                  toast.show(`Currency set to ${code} (${CURRENCIES[code].name})`, { icon: 'cash-outline' });
                }}
              />
            ))}
          </View>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: theme.textFaint, marginTop: 10, marginLeft: 4 }}>
            Showing amounts in {CURRENCIES[settings.currency]?.name ?? settings.currency}. Decimal places follow the
            currency.
          </Text>
        </Card>

        {/* Appearance */}
        <Card style={{ marginTop: 14 }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 15.5, color: theme.text }}>
            Appearance
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 2, marginBottom: 12 }}>
            Choose light, dark or match your phone.
          </Text>
          <SegmentedControl<ThemeMode>
            options={[
              { label: 'System', value: 'system', icon: 'contrast-outline' },
              { label: 'Light', value: 'light', icon: 'sunny-outline' },
              { label: 'Dark', value: 'dark', icon: 'moon-outline' },
            ]}
            value={settings.themeMode}
            onChange={(mode) => updateSettings({ themeMode: mode })}
          />
        </Card>

        {/* SMS capture */}
        <Card style={{ marginTop: 14 }}>
          <ToggleRow
            icon="chatbubble-ellipses"
            iconColor={theme.accent}
            title="Auto-capture money SMS"
            subtitle="Log high-confidence MTN MoMo, Airtel Money and bank alerts automatically."
            value={settings.autoCapture}
            onValueChange={(v) => {
              updateSettings({ autoCapture: v });
              toast.show(v ? 'Auto-capture is on' : 'Auto-capture is off', { icon: 'flash' });
            }}
          />
          <View style={{ marginTop: 14 }}>
            <AppButton
              title="Open SMS Capture"
              icon="open-outline"
              variant="secondary"
              size="sm"
              fullWidth
              onPress={() => navigation.navigate('SmsCapture')}
            />
          </View>
        </Card>

        {/* Data */}
        <Card style={{ marginTop: 14 }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 15.5, color: theme.text }}>
            Data
          </Text>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 2, marginBottom: 12 }}>
            Everything is saved on this device. Resetting can't be undone.
          </Text>

          {confirmReset ? (
            <ConfirmInline
              message="Replace everything with fresh demo data? Your current wallets, transactions, budgets, goals and bills will be overwritten."
              confirmLabel="Restore demo"
              onCancel={() => setConfirmReset(false)}
              onConfirm={() => {
                resetDemo();
                setConfirmReset(false);
                toast.show('Demo data restored', { tone: 'success', icon: 'refresh' });
              }}
            />
          ) : (
            <AppButton
              title="Restore demo data"
              icon="refresh"
              variant="secondary"
              size="sm"
              fullWidth
              onPress={() => {
                setConfirmFresh(false);
                setConfirmReset(true);
              }}
            />
          )}

          <View style={{ height: 10 }} />

          {confirmFresh ? (
            <ConfirmInline
              message="Start fresh? All transactions, budgets, goals, bills and alerts will be cleared. Your four wallets stay, set to zero."
              confirmLabel="Start fresh"
              onCancel={() => setConfirmFresh(false)}
              onConfirm={() => {
                startFresh();
                setConfirmFresh(false);
                toast.show('Fresh start ready — add your first transaction', { tone: 'success', icon: 'sparkles' });
              }}
            />
          ) : (
            <AppButton
              title="Start fresh (clear everything)"
              icon="trash-outline"
              variant="danger"
              size="sm"
              fullWidth
              onPress={() => {
                setConfirmReset(false);
                setConfirmFresh(true);
              }}
            />
          )}
        </Card>

        {/* About */}
        <Card style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconBadge name="shield-checkmark" color={theme.primary} size={42} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 14.5, color: theme.text }}>Pesa 1.0.0</Text>
              <Text style={{ fontFamily: fonts.medium, fontSize: 12.5, color: theme.textMuted, marginTop: 2 }}>
                Every wallet, one clear picture.
              </Text>
            </View>
          </View>
          <Text style={{ fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 19, color: theme.textMuted, marginTop: 12 }}>
            Pesa keeps MTN Mobile Money, Airtel Money, bank accounts and cash in one place. Log income and expenses, set
            monthly budgets, grow savings goals, track bills and let money SMS alerts turn into transactions
            automatically.
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12 }}>
            <Ionicons name="lock-closed-outline" size={15} color={theme.primary} />
            <Text style={{ fontFamily: fonts.semibold, fontSize: 12.5, color: theme.textMuted, flex: 1 }}>
              No account, no cloud, no tracking. Your data never leaves this device.
            </Text>
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
}
