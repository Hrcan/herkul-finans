export type Currency = 'TRY' | 'USD' | 'EUR';

export type TransactionType = 'income' | 'expense';

export type BillingCycle = 'monthly' | 'quarterly' | 'semiannual' | 'yearly';

export type TransactionFrequency = 'once' | 'monthly' | 'quarterly' | 'semiannual' | 'yearly';

export type ThemeMode = 'dark' | 'light' | 'system';

export interface Transaction {
  id: string;
  title: string;
  amount: number; // Always in TRY
  type: TransactionType;
  category: string;
  date: string; // YYYY-MM-DD
  recurring: boolean;
  frequency?: TransactionFrequency;
  bankName?: string; // Paying / receiving bank (e.g. İş Bankası, Garanti BBVA, Halkbank)
  note?: string;
  groupId?: string; // Optional link to a PaymentGroup (emanet / bağlı ödeme)
}

export const BANK_OPTIONS = [
  'Halkbank',
  'İş Bankası',
  'Garanti BBVA',
  'VakıfBank',
  'Ziraat Bankası',
  'Nakit / Diğer',
];

export interface PaymentGroup {
  id: string;
  name: string;
  description?: string;
  excludeFromBudget?: boolean; // true = pass-through / emanet (excluded from personal budget math)
  createdAt: string;
}

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  currency: Currency;
  cycle: BillingCycle;
  billingDay: number; // 1..31
  category: string;
  bankName?: string; // Which bank / card pays this subscription
  active: boolean;
  color: string;
}

export type LoanType = 'loan' | 'kmh' | 'installment';

export interface Installment {
  id: string;
  title: string;
  loanType?: LoanType; // 'loan' (faizli kredi/yapılandırma), 'kmh' (revolving overdraft), 'installment' (0% taksit)
  bankName?: string;
  totalAmount: number; // Principal (anapara) for 'loan', used balance for 'kmh', total for 'installment'
  totalMonths: number; // Ignored for 'kmh'
  paidMonths: number; // Ignored for 'kmh'
  interestRate?: number; // Monthly interest rate %, e.g. 2.69 or 3.0
  includeTax?: boolean; // Turkish KKDF (%15) + BSMV (%15) = 1.30x on interest (default true for loan/kmh)
  kmhLimit?: number; // Optional overdraft limit for 'kmh'
  startDate: string; // YYYY-MM-DD
  paymentDay?: number; // 1..31
  firstPaymentMonth?: string; // Optional YYYY-MM for delayed first installment
  firstPaymentAmount?: number; // Optional different first installment amount (e.g. broken period interest)
  customMonthlyPayment?: number; // Optional fixed installment payment override
  kmhBillingMonths?: number[]; // Optional 1..12 billing months for quarterly KMH interest (e.g. [1, 4, 7, 10])
  category: string;
  active: boolean;
}

export interface Receivable {
  id: string;
  person: string;
  amount: number;
  date: string; // YYYY-MM-DD
  dueDate?: string; // Optional expected repayment date
  note?: string;
  paid: boolean;
}

export interface ExchangeRates {
  USD: number;
  EUR: number;
  updatedAt: string;
}

export interface CustomCategory {
  name: string;
  emoji: string;
  type: TransactionType;
}

export interface ReminderSettings {
  enabled: boolean;
  daysBefore: number;
  hour: number;
}

export interface AppSettings {
  deviceName: string;
  theme: ThemeMode;
  rates: ExchangeRates;
  privacyMode?: boolean;
  lastBackupAt?: string;
  customCategories?: CustomCategory[];
  reminders?: ReminderSettings;
  categoryBudgets?: Record<string, number>; // Optional monthly TRY limit per expense category
}

export interface InternalTransfer {
  id: string;
  date: string; // YYYY-MM-DD
  fromBank: string;
  toBank: string;
  amount: number;
  note?: string;
}

export interface CreditCardExpense {
  id: string;
  date: string; // YYYY-MM-DD
  cardName: string;
  statementMonth: string; // YYYY-MM or '2026-12 (Dönem İçi)'
  title: string;
  category: string;
  amount: number;
}

export type PaymentStatus = 'paid' | 'unpaid';

export interface FinanceState {
  schemaVersion: number;
  transactions: Transaction[];
  subscriptions: Subscription[];
  installments: Installment[];
  internalTransfers?: InternalTransfer[];
  creditCardExpenses?: CreditCardExpense[];
  paymentGroups?: PaymentGroup[];
  receivables?: Receivable[];
  cashBalance?: number; // Current positive cash in checking accounts (e.g. İş + Garanti)
  paymentStatuses?: Record<string, PaymentStatus>; // Keyed by `${monthKey}::${itemKey}`
  settings: AppSettings;
}

export const INCOME_CATEGORIES = [
  'Maaş',
  'Prim / İkramiye',
  'Kredi / Nakit Avans',
  'Yatırım / Faiz',
  'Sağlık / Harcama İadesi',
  'Gelen Havale / EFT / FAST',
  'Freelance / Ek Gelir',
  'Kira Geliri',
  'Diğer Gelir',
];

export const EXPENSE_CATEGORIES = [
  'Market & Gıda',
  'Yemek & Kafe',
  'Akaryakıt',
  'Ulaşım & Otopark',
  'Araç Bakım & Sigorta',
  'İlaç / Eczane',
  'Sağlık',
  'Faturalar',
  'Alışveriş / Giyim',
  'Tatil & Konaklama',
  'Yatırım / Birikim',
  'Dijital Abonelik & Yazılım',
  'Oyun & Eğlence',
  'Sosyal Platformlar',
  'Eğitim',
  'Vergi & Resmi Ödeme',
  'Kişisel Bakım & Spor',
  'Kira / Konut',
  'Evcil Hayvan',
  'Bağış / Yardım',
  'Kredi / Banka',
  'Kredi Kartı / Yapılandırma',
  'Banka Masraf & Komisyon',
  'Havale / EFT / Transfer',
  'Nakit Çekim (ATM)',
  'Diğer Gider',
];

export const LOAN_CATEGORIES = [
  'Kredi / Banka',
  'Kredi Kartı / Yapılandırma',
  'Elektronik / Telefon',
  'Ev / Beyaz Eşya',
  'Araç / Taşıt',
  'Alışveriş / Giyim',
  'Eğitim / Sağlık',
  'Diğer Borç',
];

export const SUBSCRIPTION_CATEGORIES = [
  'Yapay Zeka',
  'Dijital / Yayın',
  'Bulut / Yazılım',
  'Müzik',
  'İnternet / GSM',
  'Oyun',
  'Spor / Sağlık',
  'Bağış / Yardım',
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

export const CATEGORY_EMOJI: Record<string, string> = {
  // Income
  'Maaş': '💼',
  'Prim / İkramiye': '🎁',
  'Kredi / Nakit Avans': '🏦',
  'Yatırım / Faiz': '📈',
  'Sağlık / Harcama İadesi': '♻️',
  'Gelen Havale / EFT / FAST': '📲',
  'Freelance / Ek Gelir': '💻',
  'Kira Geliri': '🏠',
  'Diğer Gelir': '✨',
  // Upgraded CPA Expense Categories
  'Market & Gıda': '🛒',
  'Yemek & Kafe': '🍽️',
  'Akaryakıt': '⛽',
  'Ulaşım & Otopark': '🅿️',
  'Araç Bakım & Sigorta': '🔧',
  'İlaç / Eczane': '💊',
  'Sağlık': '🩺',
  'Faturalar': '⚡',
  'Alışveriş / Giyim': '🛍️',
  'Tatil & Konaklama': '🏨',
  'Yatırım / Birikim': '📈',
  'Dijital Abonelik & Yazılım': '💻',
  'Oyun & Eğlence': '🎮',
  'Sosyal Platformlar': '📱',
  'Eğitim': '🎓',
  'Vergi & Resmi Ödeme': '🏛️',
  'Kişisel Bakım & Spor': '💈',
  'Kira / Konut': '🏠',
  'Evcil Hayvan': '🐱',
  'Bağış / Yardım': '🤝',
  'Kredi / Banka': '🏦',
  'Kredi Kartı / Yapılandırma': '💳',
  'Banka Masraf & Komisyon': '🧾',
  'Havale / EFT / Transfer': '💸',
  'Nakit Çekim (ATM)': '🏧',
  'Diğer Gider': '📦',
  // Legacy aliases (for smooth backward compatibility)
  'Market / Gıda': '🛒',
  'Yemek / Restoran': '🍽️',
  'Alışveriş': '🛍️',
  'Ulaşım / Akaryakıt': '🚗',
  'Yeme-İçme': '☕',
  'Giyim / Kişisel': '🛍️',
  'Eğlence / Hobi': '🎬',
  // Loans & Subscriptions
  'Elektronik / Telefon': '📱',
  'Ev / Beyaz Eşya': '🛋️',
  'Araç / Taşıt': '🚘',
  'Eğitim / Sağlık': '🎓',
  'Diğer Borç': '📋',
  'Yapay Zeka': '🤖',
  'Dijital / Yayın': '📺',
  'Bulut / Yazılım': '☁️',
  'Müzik': '🎵',
  'İnternet / GSM': '📡',
  'Oyun': '🎮',
  'Spor / Sağlık': '🏋️',
  'Diğer': '🔖',
};
