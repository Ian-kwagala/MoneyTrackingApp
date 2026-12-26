// Reusable UI building blocks shared across all screens.
// Includes layout wrappers, cards, buttons, badges, inputs, bottom sheets, and inline confirmation prompts.
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { hexA, radius, shadows, useTheme } from '../theme';

export type IconName = keyof typeof Ionicons.glyphMap;

// ---------- Layout ----------

// Full-screen wrapper that applies the theme background color and top safe-area inset.
export function Screen({
  children,
  style,
  padded = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        { flex: 1, backgroundColor: theme.bg, paddingTop: insets.top },
        padded && { paddingHorizontal: 20 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

// Standard top header row with optional back button, title, subtitle, and right-side action.
export function AppHeader({
  title,
  subtitle,
  onBack,
  right,
  large = false,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  large?: boolean;
}) {
  const theme = useTheme();
  return (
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
      {onBack ? <IconButton name="chevron-back" onPress={onBack} variant="surface" accessibilityLabel="Go back" /> : null}
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontFamily: theme.fonts.extrabold,
            fontSize: large ? 26 : 20,
            color: theme.text,
            letterSpacing: -0.5,
          }}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={{
              fontFamily: theme.fonts.medium,
              fontSize: 13,
              color: theme.textMuted,
              marginTop: 2,
            }}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

// Rounded surface container with subtle border and shadow; becomes pressable when onPress is provided.
export function Card({
  children,
  style,
  onPress,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean | number;
}) {
  const theme = useTheme();
  const padding = padded === false ? 0 : padded === true || padded === undefined ? 18 : padded;
  const base: StyleProp<ViewStyle> = [
    {
      backgroundColor: theme.surface,
      borderRadius: radius.xl,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      padding,
    },
    theme.dark ? null : shadows.card,
    style,
  ];
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [base, { opacity: pressed ? 0.9 : 1 }]}
        android_ripple={{ color: theme.surfaceHigh }}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={base}>{children}</View>;
}

// ---------- Buttons ----------

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent' | 'outline';

// Pill-shaped action button supporting multiple color styles, sizes, icons, and a loading spinner.
export function AppButton({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled,
  fullWidth,
  style,
  loading,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  loading?: boolean;
}) {
  const theme = useTheme();
  const palettes: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: theme.primary, fg: theme.onPrimary },
    secondary: { bg: theme.primarySoft, fg: theme.primary },
    ghost: { bg: 'transparent', fg: theme.primary },
    danger: { bg: theme.negativeSoft, fg: theme.negative },
    accent: { bg: theme.accent, fg: theme.onAccent },
    outline: { bg: 'transparent', fg: theme.text, border: theme.borderStrong },
  };
  const palette = palettes[variant];
  const height = size === 'sm' ? 38 : size === 'lg' ? 54 : 46;
  const fontSize = size === 'sm' ? 13 : size === 'lg' ? 16 : 14.5;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        {
          height,
          borderRadius: radius.pill,
          paddingHorizontal: size === 'sm' ? 14 : 20,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 7,
          backgroundColor: palette.bg,
          borderWidth: palette.border ? 1.5 : 0,
          borderColor: palette.border,
          opacity: disabled ? 0.45 : pressed ? 0.82 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : icon ? (
        <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={palette.fg} />
      ) : null}
      <Text style={{ fontFamily: theme.fonts.bold, fontSize, color: palette.fg }} numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

// Circular icon-only button with an optional small notification badge.
export function IconButton({
  name,
  onPress,
  size = 20,
  color,
  variant = 'plain',
  badge,
  accessibilityLabel,
  style,
}: {
  name: IconName;
  onPress?: () => void;
  size?: number;
  color?: string;
  variant?: 'plain' | 'surface' | 'soft';
  badge?: number | boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const bg =
    variant === 'surface' ? theme.surface : variant === 'soft' ? theme.primarySoft : 'transparent';
  const fg = color ?? (variant === 'soft' ? theme.primary : theme.text);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? name}
      hitSlop={8}
      style={({ pressed }) => [
        {
          width: 42,
          height: 42,
          borderRadius: 21,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: bg,
          borderWidth: variant === 'surface' ? StyleSheet.hairlineWidth : 0,
          borderColor: theme.border,
          opacity: pressed ? 0.7 : 1,
        },
        style,
      ]}
    >
      <Ionicons name={name} size={size} color={fg} />
      {badge ? (
        <View
          style={{
            position: 'absolute',
            top: 7,
            right: 7,
            minWidth: 16,
            height: 16,
            borderRadius: 8,
            paddingHorizontal: 3,
            backgroundColor: theme.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {typeof badge === 'number' ? (
            <Text style={{ fontFamily: theme.fonts.bold, fontSize: 9.5, color: theme.onAccent }}>
              {badge > 9 ? '9+' : badge}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

// Square rounded icon container with a soft tinted or solid background color.
export function IconBadge({
  name,
  color,
  size = 42,
  iconSize,
  soft = true,
}: {
  name: IconName;
  color?: string;
  size?: number;
  iconSize?: number;
  soft?: boolean;
}) {
  const theme = useTheme();
  const tint = color ?? theme.primary;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.34,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: soft ? hexA(tint, theme.dark ? 0.24 : 0.15) : tint,
      }}
    >
      <Ionicons name={name} size={iconSize ?? size * 0.5} color={soft ? tint : '#FFFFFF'} />
    </View>
  );
}

// Small selectable pill button used for filters, quick amounts, and choices.
export function Chip({
  label,
  icon,
  selected,
  onPress,
  tint,
  style,
  size = 'md',
}: {
  label: string;
  icon?: IconName;
  selected?: boolean;
  onPress?: () => void;
  tint?: string;
  style?: StyleProp<ViewStyle>;
  size?: 'sm' | 'md';
}) {
  const theme = useTheme();
  const height = size === 'sm' ? 32 : 38;
  const bg = selected ? (tint ? hexA(tint, theme.dark ? 0.28 : 0.18) : theme.primary) : theme.surface;
  const borderColor = selected ? (tint ?? theme.primary) : theme.border;
  const fg = selected ? (tint ? theme.text : theme.onPrimary) : theme.textMuted;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        {
          height,
          paddingHorizontal: size === 'sm' ? 11 : 14,
          borderRadius: radius.pill,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          backgroundColor: bg,
          borderWidth: 1.5,
          borderColor,
          opacity: pressed ? 0.75 : 1,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={size === 'sm' ? 14 : 16} color={fg} /> : null}
      <Text style={{ fontFamily: theme.fonts.semibold, fontSize: size === 'sm' ? 12.5 : 13.5, color: fg }}>
        {label}
      </Text>
    </Pressable>
  );
}

// Multi-option pill switch (used for Expense/Income/Transfer, Daily/Weekly/Monthly, and theme mode).
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { label: string; value: T; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          backgroundColor: theme.dark ? theme.surface : theme.surfaceHigh,
          borderRadius: radius.pill,
          padding: 4,
          gap: 2,
        },
        style,
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={({ pressed }) => [
              {
                flex: 1,
                height: 38,
                borderRadius: radius.pill,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                backgroundColor: active ? (theme.dark ? theme.surfaceHigh : theme.surface) : 'transparent',
                opacity: pressed ? 0.8 : 1,
              },
              active && !theme.dark ? shadows.card : null,
            ]}
          >
            {opt.icon ? (
              <Ionicons name={opt.icon} size={15} color={active ? theme.text : theme.textMuted} />
            ) : null}
            <Text
              style={{
                fontFamily: active ? theme.fonts.bold : theme.fonts.semibold,
                fontSize: 13.5,
                color: active ? theme.text : theme.textMuted,
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Horizontal fill bar showing progress from 0 to 1 (clamped between 0% and 100%).
export function ProgressBar({
  value,
  color,
  height = 8,
  trackColor,
}: {
  value: number;
  color?: string;
  height?: number;
  trackColor?: string;
}) {
  const theme = useTheme();
  const pct = Math.min(1, Math.max(0, value));
  return (
    <View
      style={{
        height,
        borderRadius: height,
        backgroundColor: trackColor ?? theme.surfaceHigh,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          width: `${pct * 100}%`,
          height: '100%',
          borderRadius: height,
          backgroundColor: color ?? theme.primary,
        }}
      />
    </View>
  );
}

// Compact colored label pill for statuses like "On track", "Auto", or "Reached".
export function Badge({
  label,
  tone = 'neutral',
  icon,
}: {
  label: string;
  tone?: 'positive' | 'negative' | 'warning' | 'info' | 'neutral' | 'primary';
  icon?: IconName;
}) {
  const theme = useTheme();
  const map: Record<string, { bg: string; fg: string }> = {
    positive: { bg: theme.positiveSoft, fg: theme.positive },
    negative: { bg: theme.negativeSoft, fg: theme.negative },
    warning: { bg: theme.warningSoft, fg: theme.warning },
    info: { bg: theme.infoSoft, fg: theme.info },
    neutral: { bg: theme.surfaceHigh, fg: theme.textMuted },
    primary: { bg: theme.primarySoft, fg: theme.primary },
  };
  const c = map[tone];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 9,
        height: 25,
        borderRadius: radius.pill,
        backgroundColor: c.bg,
        alignSelf: 'flex-start',
      }}
    >
      {icon ? <Ionicons name={icon} size={12} color={c.fg} /> : null}
      <Text style={{ fontFamily: theme.fonts.bold, fontSize: 11.5, color: c.fg }}>{label}</Text>
    </View>
  );
}

// Section heading with an optional right-side "See all" style link.
export function SectionHeader({
  title,
  actionLabel,
  onAction,
  style,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
        },
        style,
      ]}
    >
      <Text style={{ fontFamily: theme.fonts.bold, fontSize: 17, color: theme.text, letterSpacing: -0.2 }}>
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Text style={{ fontFamily: theme.fonts.semibold, fontSize: 13.5, color: theme.primary }}>
            {actionLabel}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={theme.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

// Friendly placeholder view shown when a list or screen has no data yet.
export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon: IconName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 34, paddingHorizontal: 24 }}>
      <IconBadge name={icon} size={64} iconSize={30} />
      <Text
        style={{
          fontFamily: theme.fonts.bold,
          fontSize: 17,
          color: theme.text,
          marginTop: 14,
          textAlign: 'center',
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          fontFamily: theme.fonts.regular,
          fontSize: 13.5,
          lineHeight: 20,
          color: theme.textMuted,
          marginTop: 6,
          textAlign: 'center',
        }}
      >
        {message}
      </Text>
      {actionLabel && onAction ? (
        <AppButton title={actionLabel} onPress={onAction} icon="add" style={{ marginTop: 16 }} size="sm" />
      ) : null}
    </View>
  );
}

// ---------- Forms ----------

// Styled text input with optional label, leading icon, focus border highlight, and error message.
export function TextField({
  label,
  error,
  icon,
  style,
  inputStyle,
  ...props
}: TextInputProps & {
  label?: string;
  error?: string;
  icon?: IconName;
  inputStyle?: StyleProp<TextStyle>;
}) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={style}>
      {label ? (
        <Text
          style={{
            fontFamily: theme.fonts.semibold,
            fontSize: 12.5,
            color: theme.textMuted,
            marginBottom: 6,
            marginLeft: 4,
          }}
        >
          {label}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: theme.surfaceAlt,
          borderRadius: 16,
          borderWidth: 1.5,
          borderColor: error ? theme.negative : focused ? theme.primary : theme.border,
          paddingHorizontal: 14,
          minHeight: 50,
        }}
      >
        {icon ? (
          <Ionicons
            name={icon}
            size={18}
            color={focused ? theme.primary : theme.textFaint}
            style={{ marginRight: 8 }}
          />
        ) : null}
        <TextInput
          placeholderTextColor={theme.textFaint}
          {...props}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[
            {
              flex: 1,
              fontFamily: theme.fonts.semibold,
              fontSize: 15,
              color: theme.text,
              paddingVertical: 12,
            },
            props.multiline ? { minHeight: 92, textAlignVertical: 'top' } : null,
            inputStyle,
          ]}
        />
      </View>
      {error ? (
        <Text
          style={{
            fontFamily: theme.fonts.medium,
            fontSize: 12,
            color: theme.negative,
            marginTop: 5,
            marginLeft: 4,
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

// Settings-style row with an icon, title, helper text, and an on/off switch.
export function ToggleRow({
  icon,
  iconColor,
  title,
  subtitle,
  value,
  onValueChange,
}: {
  icon: IconName;
  iconColor?: string;
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <IconBadge name={icon} color={iconColor} size={42} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: theme.fonts.bold, fontSize: 14.5, color: theme.text }}>{title}</Text>
        {subtitle ? (
          <Text
            style={{
              fontFamily: theme.fonts.regular,
              fontSize: 12.5,
              lineHeight: 17.5,
              color: theme.textMuted,
              marginTop: 2,
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: theme.borderStrong, true: theme.primary }}
        thumbColor={Platform.OS === 'android' ? '#FFFFFF' : undefined}
        ios_backgroundColor={theme.borderStrong}
      />
    </View>
  );
}

// Two-column key/value row used inside detail sheets.
export function InfoRow({
  label,
  value,
  icon,
  valueColor,
}: {
  label: string;
  value: string;
  icon?: IconName;
  valueColor?: string;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 11,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 }}>
        {icon ? <Ionicons name={icon} size={16} color={theme.textFaint} /> : null}
        <Text style={{ fontFamily: theme.fonts.medium, fontSize: 13.5, color: theme.textMuted }}>
          {label}
        </Text>
      </View>
      <Text
        style={{
          fontFamily: theme.fonts.semibold,
          fontSize: 13.5,
          color: valueColor ?? theme.text,
          flexShrink: 1,
          textAlign: 'right',
        }}
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

// Thin hairline horizontal separator line.
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: theme.border }, style]} />;
}

// ---------- Bottom sheet ----------

// Modal slide-up panel anchored to the bottom of the screen with backdrop tap-to-close.
export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'flex-end' }}
      >
        <Pressable
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay }]}
          accessibilityLabel="Close"
        />
        <View
          style={{
            backgroundColor: theme.surface,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingHorizontal: 20,
            paddingTop: 10,
            paddingBottom: Math.max(insets.bottom, 16),
            maxHeight: '92%',
            width: '100%',
            maxWidth: 560,
            alignSelf: 'center',
          }}
        >
          <View
            style={{
              width: 40,
              height: 4,
              borderRadius: 2,
              backgroundColor: theme.borderStrong,
              alignSelf: 'center',
              marginBottom: 12,
            }}
          />
          {title ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: theme.fonts.bold, fontSize: 19, color: theme.text }}>{title}</Text>
                {subtitle ? (
                  <Text
                    style={{
                      fontFamily: theme.fonts.regular,
                      fontSize: 13,
                      color: theme.textMuted,
                      marginTop: 2,
                    }}
                  >
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              <IconButton name="close" onPress={onClose} variant="surface" size={18} />
            </View>
          ) : null}
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 6 }}
          >
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingTop: 12 }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Small inline confirmation box used instead of native Alert (works reliably on web and mobile). */
export function ConfirmInline({
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
}: {
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme.negativeSoft,
        borderRadius: 18,
        padding: 14,
        gap: 10,
      }}
    >
      <Text style={{ fontFamily: theme.fonts.semibold, fontSize: 13.5, color: theme.negative, lineHeight: 19 }}>
        {message}
      </Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <AppButton title="Cancel" variant="outline" size="sm" onPress={onCancel} style={{ flex: 1 }} />
        <AppButton title={confirmLabel} variant="danger" size="sm" onPress={onConfirm} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
