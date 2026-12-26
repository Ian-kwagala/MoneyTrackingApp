// Navigation route names and expected parameter shapes for React Navigation.
import type { TxType } from '../types';

// Routes inside the main root stack navigator (tabs plus pushed/modal screens).
export type RootStackParamList = {
  Tabs: undefined;
  AddTransaction:
    | { transactionId?: string; type?: TxType; walletId?: string; smsAlertId?: string }
    | undefined;
  WalletDetail: { walletId: string };
  Transactions:
    | { walletId?: string; type?: TxType; categoryId?: string; title?: string }
    | undefined;
  Budgets: undefined;
  Goals: undefined;
  Bills: undefined;
  SmsCapture: undefined;
  Settings: undefined;
};

// Routes shown inside the bottom tab bar.
export type TabParamList = {
  Home: undefined;
  Wallets: undefined;
  Insights: undefined;
  More: undefined;
};
