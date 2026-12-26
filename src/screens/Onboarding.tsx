// Full-screen welcome modal shown on first launch to introduce Pesa's main features.
import React from 'react';
import { Modal, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, useTheme } from '../theme';
import { AppButton, type IconName } from '../components/ui';

// Feature highlight cards displayed on the welcome screen.
const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'wallet',
    title: 'All wallets in one place',
    text: 'MTN MoMo, Airtel Money, bank accounts and cash with live balances.',
  },
  {
    icon: 'chatbubble-ellipses',
    title: 'Money SMS becomes transactions',
    text: 'Alerts are read, matched to a wallet and logged automatically.',
  },
  {
    icon: 'stats-chart',
    title: 'Budgets, goals, bills & insights',
    text: 'A spending score, clear charts and smart tips keep you on track.',
  },
];

// Modal welcome screen with a gradient background, feature summary, and "Get started" button.
export function Onboarding({ visible, onDone }: { visible: boolean; onDone: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="fade" transparent={false} statusBarTranslucent onRequestClose={onDone}>
      <LinearGradient
        colors={[theme.heroFrom, theme.heroTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          flex: 1,
          paddingTop: insets.top + 22,
          paddingBottom: Math.max(insets.bottom, 18) + 6,
          paddingHorizontal: 26,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            position: 'absolute',
            width: 280,
            height: 280,
            borderRadius: 140,
            backgroundColor: 'rgba(255,255,255,0.06)',
            top: -110,
            right: -90,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: 200,
            height: 200,
            borderRadius: 100,
            backgroundColor: 'rgba(255,255,255,0.05)',
            bottom: 60,
            left: -90,
          }}
        />

        {/* Brand header, headline, and feature list */}
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 15,
                backgroundColor: 'rgba(255,255,255,0.16)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="wallet" size={23} color={theme.heroText} />
            </View>
            <View>
              <Text style={{ fontFamily: fonts.extrabold, fontSize: 20, color: theme.heroText, letterSpacing: 2 }}>
                PESA
              </Text>
              <Text style={{ fontFamily: fonts.semibold, fontSize: 11.5, color: theme.heroMuted, letterSpacing: 0.4 }}>
                MONEY TRACKER
              </Text>
            </View>
          </View>

          <Text
            style={{
              fontFamily: fonts.extrabold,
              fontSize: 34,
              lineHeight: 40,
              letterSpacing: -1,
              color: theme.heroText,
              marginTop: 26,
            }}
          >
            Every wallet.{'\n'}One clear picture.
          </Text>
          <Text
            style={{
              fontFamily: fonts.medium,
              fontSize: 14.5,
              lineHeight: 22,
              color: theme.heroMuted,
              marginTop: 12,
            }}
          >
            Track mobile money, bank and cash together — and always know where your money stands.
          </Text>

          <View style={{ marginTop: 26, gap: 12 }}>
            {FEATURES.map((f) => (
              <View
                key={f.title}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  backgroundColor: 'rgba(255,255,255,0.1)',
                  borderRadius: 20,
                  padding: 14,
                }}
              >
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 14,
                    backgroundColor: 'rgba(255,255,255,0.16)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name={f.icon} size={20} color={theme.heroText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 14.5, color: theme.heroText }}>{f.title}</Text>
                  <Text
                    style={{
                      fontFamily: fonts.medium,
                      fontSize: 12.5,
                      lineHeight: 18,
                      color: theme.heroMuted,
                      marginTop: 2,
                    }}
                  >
                    {f.text}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Primary button to close onboarding and enter the dashboard */}
        <AppButton title="Get started" icon="arrow-forward" variant="accent" size="lg" fullWidth onPress={onDone} />
        <Text
          style={{
            fontFamily: fonts.medium,
            fontSize: 12,
            lineHeight: 17,
            color: theme.heroMuted,
            textAlign: 'center',
            marginTop: 12,
            paddingHorizontal: 8,
          }}
        >
          You're exploring with demo data. Restore or start fresh anytime in Settings.
        </Text>
      </LinearGradient>
    </Modal>
  );
}
