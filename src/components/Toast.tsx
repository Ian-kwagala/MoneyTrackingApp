// Toast notification system for brief pop-up feedback messages (like "Expense added").
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../theme';
import type { IconName } from './ui';

type ToastTone = 'default' | 'success' | 'error' | 'info';

interface ToastOptions {
  tone?: ToastTone;
  icon?: IconName;
}

interface ToastContextValue {
  show: (message: string, opts?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue>({ show: () => {} });

// Native driver is disabled on web because React Native Web does not support it for all animated styles.
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// Wraps the app so any screen can trigger a short animated message at the bottom of the screen.
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const [toast, setToast] = useState<{ message: string; tone: ToastTone; icon?: IconName } | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(18)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clean up any pending hide timer when the provider unmounts.
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  // Displays a toast message, animates it in, and fades it out automatically after 2.4 seconds.
  const show = useCallback(
    (message: string, opts?: ToastOptions) => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ message, tone: opts?.tone ?? 'default', icon: opts?.icon });
      opacity.setValue(0);
      translateY.setValue(18);
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: USE_NATIVE_DRIVER,
          damping: 18,
          stiffness: 220,
          mass: 0.8,
        }),
      ]).start();
      timer.current = setTimeout(() => {
        Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: USE_NATIVE_DRIVER }).start(
          ({ finished }) => {
            if (finished) setToast(null);
          },
        );
      }, 2400);
    },
    [opacity, translateY],
  );

  const value = useMemo(() => ({ show }), [show]);

  const bg = theme.dark ? theme.surfaceHigh : '#101815';
  const fg = theme.dark ? theme.text : '#FFFFFF';
  const iconColor =
    toast?.tone === 'success'
      ? '#4FD6A3'
      : toast?.tone === 'error'
        ? '#FF8A80'
        : toast?.tone === 'info'
          ? '#8FB4FF'
          : '#F3B450';

  return (
    <ToastContext.Provider value={value}>
      <View style={{ flex: 1 }}>
        {children}
        {toast ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 20,
              right: 20,
              bottom: 104,
              alignItems: 'center',
              opacity,
              transform: [{ translateY }],
              zIndex: 999,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 9,
                backgroundColor: bg,
                borderRadius: 20,
                paddingVertical: 12,
                paddingHorizontal: 16,
                maxWidth: 440,
                shadowColor: '#000000',
                shadowOpacity: 0.25,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 8 },
                elevation: 12,
              }}
            >
              <Ionicons
                name={toast.icon ?? (toast.tone === 'error' ? 'alert-circle' : toast.tone === 'success' ? 'checkmark-circle' : 'information-circle')}
                size={19}
                color={iconColor}
              />
              <Text style={{ fontFamily: theme.fonts.semibold, fontSize: 13.5, color: fg, flexShrink: 1 }}>
                {toast.message}
              </Text>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

// Hook to trigger toast messages from any component.
export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
