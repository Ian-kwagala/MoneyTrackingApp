// Root component of the Pesa money-tracking app.
// Loads fonts, sets up global providers (gestures, safe areas, app state, theme, toasts),
// shows a loading screen while saved data is read, and displays onboarding on first launch.
import React from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './src/store/AppStore';
import { ThemeProvider, fonts, useTheme } from './src/theme';
import { ToastProvider } from './src/components/Toast';
import { RootNavigator } from './src/navigation';
import { Onboarding } from './src/screens/Onboarding';

// Inner app shell that waits for saved data to load before showing the screens.
function Shell() {
  const { state, ready, updateSettings } = useApp();
  const theme = useTheme();

  // Show a simple splash/loading view while AsyncStorage data is being read.
  if (!ready) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.bg,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
        }}
      >
        <View
          style={{
            width: 68,
            height: 68,
            borderRadius: 24,
            backgroundColor: theme.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="wallet" size={32} color={theme.onPrimary} />
        </View>
        <Text style={{ fontFamily: fonts.extrabold, fontSize: 22, color: theme.text, letterSpacing: 2 }}>
          PESA
        </Text>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  // Once data is ready, show the status bar, toast host, main navigation,
  // and the welcome onboarding modal if the user has not completed it yet.
  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <ToastProvider>
        <RootNavigator />
      </ToastProvider>
      <Onboarding
        visible={!state.settings.onboarded}
        onDone={() => updateSettings({ onboarded: true })}
      />
    </>
  );
}

// Reads the user's saved theme preference (light, dark, or system) and passes it to ThemeProvider.
function ThemedApp() {
  const { state } = useApp();
  return (
    <ThemeProvider mode={state.settings.themeMode}>
      <Shell />
    </ThemeProvider>
  );
}

// On web, replace the browser's default black focus outline with a soft brand-colored ring.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const styleId = 'pesa-focus-ring';
  if (!document.getElementById(styleId)) {
    const el = document.createElement('style');
    el.id = styleId;
    el.textContent =
      '[role="button"]:focus-visible, [role="tab"]:focus-visible, button:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid rgba(14,107,79,0.45); outline-offset: 2px; }';
    document.head.appendChild(el);
  }
}

// Main exported App component that loads fonts and wraps the whole app in root providers.
export default function App() {
  // Load Ionicons and Manrope font weights so text and icons look the same on web and mobile.
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  // Wait until fonts finish loading, but still render if loading fails so the app never gets stuck blank.
  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider>
          <ThemedApp />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
