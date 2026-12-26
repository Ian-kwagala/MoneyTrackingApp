// Main navigation setup combining a bottom tab navigator and a native stack navigator.
// Registers every screen in the app and passes the active theme colors to React Navigation.
import React, { useMemo } from 'react';
import { DefaultTheme, NavigationContainer, type Theme as NavTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useTheme } from '../theme';
import { TabBar } from './TabBar';
import type { RootStackParamList, TabParamList } from './types';
import { DashboardScreen } from '../screens/DashboardScreen';
import { WalletsScreen } from '../screens/WalletsScreen';
import { AnalyticsScreen } from '../screens/AnalyticsScreen';
import { MoreScreen } from '../screens/MoreScreen';
import { AddTransactionScreen } from '../screens/AddTransactionScreen';
import { WalletDetailScreen } from '../screens/WalletDetailScreen';
import { TransactionsScreen } from '../screens/TransactionsScreen';
import { BudgetsScreen } from '../screens/BudgetsScreen';
import { GoalsScreen } from '../screens/GoalsScreen';
import { BillsScreen } from '../screens/BillsScreen';
import { SmsCaptureScreen } from '../screens/SmsCaptureScreen';
import { SettingsScreen } from '../screens/SettingsScreen';

// Create typed stack and tab navigator instances.
const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

// Bottom tab navigator holding the 4 main top-level screens.
function Tabs() {
  const theme = useTheme();
  return (
    <Tab.Navigator
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: theme.bg },
      }}
    >
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="Wallets" component={WalletsScreen} />
      <Tab.Screen name="Insights" component={AnalyticsScreen} />
      <Tab.Screen name="More" component={MoreScreen} />
    </Tab.Navigator>
  );
}

// Root navigation container managing tabs, detail screens, and the add-transaction modal.
export function RootNavigator() {
  const theme = useTheme();

  // Map our app theme colors into the shape React Navigation expects.
  const navTheme = useMemo<NavTheme>(() => {
    const base = DefaultTheme;
    return {
      ...base,
      dark: theme.dark,
      colors: {
        ...base.colors,
        primary: theme.primary,
        background: theme.bg,
        card: theme.surface,
        text: theme.text,
        border: theme.border,
        notification: theme.accent,
      },
    };
  }, [theme]);

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.bg },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen
          name="AddTransaction"
          component={AddTransactionScreen}
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="WalletDetail" component={WalletDetailScreen} />
        <Stack.Screen name="Transactions" component={TransactionsScreen} />
        <Stack.Screen name="Budgets" component={BudgetsScreen} />
        <Stack.Screen name="Goals" component={GoalsScreen} />
        <Stack.Screen name="Bills" component={BillsScreen} />
        <Stack.Screen name="SmsCapture" component={SmsCaptureScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
