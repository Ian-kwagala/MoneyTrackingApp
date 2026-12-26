// Theme system for the whole app.
// Holds font names, light/dark color palettes, React context, spacing/radius/shadow presets,
// and small color helper functions.
import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import type { ThemeMode } from './types';

// Manrope font family names loaded in App.tsx.
export const fonts = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
} as const;

export type FontWeight = keyof typeof fonts;

// All color slots required by both light and dark themes.
export interface ThemeColors {
  dark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  surfaceHigh: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textFaint: string;
  inverse: string;
  primary: string;
  primaryBright: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  positive: string;
  positiveSoft: string;
  negative: string;
  negativeSoft: string;
  warning: string;
  warningSoft: string;
  info: string;
  infoSoft: string;
  overlay: string;
  heroFrom: string;
  heroTo: string;
  heroText: string;
  heroMuted: string;
  heroChip: string;
}

// Light mode color palette (warm off-white background with deep green brand colors).
export const lightColors: ThemeColors = {
  dark: false,
  bg: '#F3F1EB',
  surface: '#FFFFFF',
  surfaceAlt: '#FAF9F5',
  surfaceHigh: '#EDEAE1',
  border: '#E7E3D9',
  borderStrong: '#D6D1C4',
  text: '#111A16',
  textMuted: '#5E6D66',
  textFaint: '#96A29C',
  inverse: '#FFFFFF',
  primary: '#0E6B4F',
  primaryBright: '#16A374',
  primarySoft: '#E2F1EA',
  onPrimary: '#FFFFFF',
  accent: '#EFA63A',
  accentSoft: '#FCF0DB',
  onAccent: '#3A2503',
  positive: '#12885C',
  positiveSoft: '#E0F2EA',
  negative: '#D6493F',
  negativeSoft: '#FBE8E5',
  warning: '#B8740F',
  warningSoft: '#FBEFD9',
  info: '#2E6BE6',
  infoSoft: '#E7EEFD',
  overlay: 'rgba(9, 18, 14, 0.45)',
  heroFrom: '#0A4433',
  heroTo: '#128A63',
  heroText: '#FFFFFF',
  heroMuted: 'rgba(255,255,255,0.74)',
  heroChip: 'rgba(255,255,255,0.14)',
};

// Dark mode color palette (deep dark green-tinted surfaces with brighter accents).
export const darkColors: ThemeColors = {
  dark: true,
  bg: '#0A100E',
  surface: '#121A17',
  surfaceAlt: '#17211D',
  surfaceHigh: '#1E2A25',
  border: '#222F29',
  borderStrong: '#2E3D36',
  text: '#F0F5F2',
  textMuted: '#9AA9A2',
  textFaint: '#68776F',
  inverse: '#0A100E',
  primary: '#37C491',
  primaryBright: '#52D8A6',
  primarySoft: '#113227',
  onPrimary: '#03170F',
  accent: '#F3B450',
  accentSoft: '#33270F',
  onAccent: '#2A1A00',
  positive: '#3FCF97',
  positiveSoft: '#0F2B21',
  negative: '#F07A70',
  negativeSoft: '#341B18',
  warning: '#EDB055',
  warningSoft: '#33260F',
  info: '#6D9BFF',
  infoSoft: '#15233F',
  overlay: 'rgba(0, 0, 0, 0.62)',
  heroFrom: '#0E3B2D',
  heroTo: '#0F6B50',
  heroText: '#F2FBF7',
  heroMuted: 'rgba(255,255,255,0.7)',
  heroChip: 'rgba(255,255,255,0.12)',
};

// Combined theme object returned by useTheme().
export type Theme = ThemeColors & { fonts: typeof fonts };

interface ThemeContextValue {
  theme: Theme;
  mode: ThemeMode;
  resolved: 'light' | 'dark';
}

// React context storing the active theme and whether it resolved to light or dark.
const ThemeContext = createContext<ThemeContextValue>({
  theme: { ...lightColors, fonts },
  mode: 'system',
  resolved: 'light',
});

// Provides the active light or dark theme to all child components.
// When mode is "system", it follows the phone's dark mode setting.
export function ThemeProvider({
  mode,
  children,
}: {
  mode: ThemeMode;
  children: React.ReactNode;
}) {
  const systemScheme = useColorScheme();
  const resolved: 'light' | 'dark' =
    mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;

  // Only rebuild the theme object when the mode or resolved scheme changes.
  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: { ...(resolved === 'dark' ? darkColors : lightColors), fonts },
      mode,
      resolved,
    }),
    [mode, resolved],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// Hook to read the active theme colors and fonts inside any component.
export function useTheme(): Theme {
  return useContext(ThemeContext).theme;
}

// Hook to read the full theme info, including the user's mode choice and resolved light/dark value.
export function useThemeInfo(): ThemeContextValue {
  return useContext(ThemeContext);
}

/** Convert a hex color to an rgba string using the given transparency (0 to 1). */
export function hexA(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return hex;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Pick dark or white text so labels stay easy to read on top of a background color. */
export function inkFor(bgHex: string): string {
  const clean = bgHex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.62 ? '#10201A' : '#FFFFFF';
}

// Reusable corner radius presets for buttons, cards, sheets, and pills.
export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 } as const;

// Reusable shadow presets for cards, floating bars, and hero banners.
export const shadows = {
  card: {
    shadowColor: '#0B1F17',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  float: {
    shadowColor: '#08140F',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  hero: {
    shadowColor: '#0A4433',
    shadowOpacity: 0.28,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
} as const;

// Named semantic status colors used by badges, alerts, charts, and scores.
export type Tone = 'positive' | 'negative' | 'warning' | 'info' | 'primary' | 'accent' | 'neutral';

// Returns the strong foreground color matching a tone name.
export function toneColor(theme: Theme, tone: Tone): string {
  switch (tone) {
    case 'positive':
      return theme.positive;
    case 'negative':
      return theme.negative;
    case 'warning':
      return theme.warning;
    case 'info':
      return theme.info;
    case 'primary':
      return theme.primary;
    case 'accent':
      return theme.accent;
    default:
      return theme.textMuted;
  }
}

// Returns the light background color matching a tone name.
export function toneSoftColor(theme: Theme, tone: Tone): string {
  switch (tone) {
    case 'positive':
      return theme.positiveSoft;
    case 'negative':
      return theme.negativeSoft;
    case 'warning':
      return theme.warningSoft;
    case 'info':
      return theme.infoSoft;
    case 'primary':
      return theme.primarySoft;
    case 'accent':
      return theme.accentSoft;
    default:
      return theme.surfaceHigh;
  }
}
