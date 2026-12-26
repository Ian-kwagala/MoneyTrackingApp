// Small wrapper around expo-haptics for gentle phone vibrations on taps and saves.
// Skips haptics on web and safely ignores errors on devices without vibration support.
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

// Light selection buzz when tapping keypad buttons or picking chips.
export function tapHaptic(): void {
  if (Platform.OS === 'web') return;
  Haptics.selectionAsync().catch(() => {});
}

// Positive confirmation buzz when a transaction is saved.
export function successHaptic(): void {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

// Soft physical tap feedback for important button presses.
export function impactHaptic(): void {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}
