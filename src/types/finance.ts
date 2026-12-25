export type Currency = 'TRY' | 'USD' | 'EUR';

export type TransactionType = 'income' | 'expense';

export type BillingCycle = 'monthly' | 'quarterly' | 'yearly';

export type ThemeMode = 'dark' | 'light' | 'system';

export interface Transaction {
  id: string;
  title: string;
  amount: number; // Always in TRY
  type: TransactionType;
  category: string;
  date: string; // YYYY-MM-DD
  recurring: boolean;
  note?: string;
}

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  currency: Currency;
  cycle: BillingCycle;
  billingDay: number; // 1..31
  category: string;
  active: boolean;
  color: string;
}

export interface Installment {
  id: string;
  title: string;
  totalAmount: number; // Total in TRY
  totalMonths: number;
  paidMonths: number;
  startDate: string; // YYYY-MM-DD
  category: string;
  active: boolean;
}

export interface ExchangeRates {
  USD: number;
  EUR: number;
  updatedAt: string;
}

export interface AppSettings {
  deviceName: string;
  theme: ThemeMode;
  rates: ExchangeRates;
}

export interface FinanceState {
  schemaVersion: number;
  transactions: Transaction[];
  subscriptions: Subscription[];
  installments: Installment[];
  settings: AppSettings;
}

export const INCOME_CATEGORIES = [
  'Maaş',
  'Freelance / Ek Gelir',
  'Yatırım / Faiz',
  'Kira Geliri',
  'Prim / İkramiye',
  'Diğer Gelir',
];

export const EXPENSE_CATEGORIES = [
  'Kira / Konut',
  'Market / Gıda',
  'Faturalar',
  'Ulaşım / Akaryakıt',
  'Yeme-İçme',
  'Sağlık',
  'Giyim / Kişisel',
  'Eğlence / Hobi',
  'Eğitim',
  'Evcil Hayvan',
  'Diğer Gider',
];

export const SUBSCRIPTION_CATEGORIES = [
  'Dijital / Yayın',
  'Bulut / Yazılım',
  'Yapay Zeka',
  'Müzik',
  'Oyun',
  'Spor / Sağlık',
  'İnternet / GSM',
  'Diğer',
];

export const SUBSCRIPTION_COLORS = [
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#F59E0B',
  '#EF4444',
  '#EC4899',
  '#06B6D4',
  '#6366F1',
];
