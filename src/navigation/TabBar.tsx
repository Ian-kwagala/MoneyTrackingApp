// Custom floating bottom tab bar with a centered green "+" button to quickly add a transaction.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { fonts, shadows, useTheme } from '../theme';

type IconName = keyof typeof Ionicons.glyphMap;

// Label and icon pairs (inactive and active) for each tab route.
const META: Record<string, { label: string; icon: IconName; active: IconName }> = {
  Home: { label: 'Home', icon: 'home-outline', active: 'home' },
  Wallets: { label: 'Wallets', icon: 'wallet-outline', active: 'wallet' },
  Insights: { label: 'Insights', icon: 'stats-chart-outline', active: 'stats-chart' },
  More: { label: 'More', icon: 'grid-outline', active: 'grid' },
};

// Renders the 4 tab items split evenly around the center "Add transaction" button.
export function TabBar({ state, navigation }: BottomTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const routes = state.routes;
  // Split tabs into two on the left (Home, Wallets) and two on the right (Insights, More).
  const left = routes.slice(0, 2);
  const right = routes.slice(2);

  // Renders a single tab button and handles navigation when pressed.
  const renderTab = (route: (typeof routes)[number]) => {
    const index = routes.findIndex((r) => r.key === route.key);
    const focused = state.index === index;
    const meta = META[route.name] ?? { label: route.name, icon: 'ellipse-outline' as IconName, active: 'ellipse' as IconName };
    const onPress = () => {
      const event = navigation.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) {
        (navigation as unknown as { navigate: (name: string, params?: object) => void }).navigate(
          route.name,
          route.params,
        );
      }
    };
    return (
      <Pressable
        key={route.key}
        onPress={onPress}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={meta.label}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, height: 60 }}
      >
        <View
          style={{
            width: 46,
            height: 28,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: focused ? theme.primarySoft : 'transparent',
          }}
        >
          <Ionicons name={focused ? meta.active : meta.icon} size={20} color={focused ? theme.primary : theme.textFaint} />
        </View>
        <Text
          style={{
            fontFamily: focused ? fonts.bold : fonts.semibold,
            fontSize: 10.5,
            color: focused ? theme.primary : theme.textFaint,
          }}
        >
          {meta.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        backgroundColor: theme.bg,
        paddingHorizontal: 16,
        paddingTop: 6,
        paddingBottom: Math.max(insets.bottom, 10),
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: theme.surface,
          borderRadius: 28,
          height: 64,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: theme.border,
          ...(theme.dark ? {} : shadows.float),
        }}
      >
        {/* Left pair of tabs */}
        {left.map(renderTab)}
        {/* Center quick-add button */}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Pressable
            onPress={() =>
              (navigation as unknown as { navigate: (name: string) => void }).navigate('AddTransaction')
            }
            accessibilityRole="button"
            accessibilityLabel="Add transaction"
            style={({ pressed }) => ({
              width: 52,
              height: 52,
              borderRadius: 26,
              opacity: pressed ? 0.85 : 1,
              ...(theme.dark ? {} : shadows.card),
            })}
          >
            <LinearGradient
              colors={[theme.primaryBright, theme.primary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ flex: 1, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="add" size={28} color={theme.dark ? '#03170F' : '#FFFFFF'} />
            </LinearGradient>
          </Pressable>
        </View>
        {/* Right pair of tabs */}
        {right.map(renderTab)}
      </View>
    </View>
  );
}
