import {
  AppSettings,
  BillingCycle,
  CreditCardExpense,
  Currency,
  CustomCategory,
  FinanceState,
  Installment,
  InternalTransfer,
  LoanType,
  PaymentGroup,
  PaymentStatus,
  Receivable,
  Subscription,
  ThemeMode,
  Transaction,
  TransactionFrequency,
  TransactionType,
} from '../types/finance';

const STORAGE_KEY = 'herkul_finans_local_state_v1';

export const DEFAULT_USD_RATE = 51.51;
export const DEFAULT_EUR_RATE = 55.03;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function getLocalTodayISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function safeJsonParse<T = unknown>(raw: string): T {
  return JSON.parse(raw, (key, value) => {
    if (FORBIDDEN_KEYS.has(key)) return undefined;
    return value;
  }) as T;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function asFiniteNumber(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function asOptionalString(val: unknown, maxLen = 500): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : undefined;
}

const VALID_CURRENCIES = new Set<Currency>(['TRY', 'USD', 'EUR']);
const VALID_CYCLES = new Set<BillingCycle>(['monthly', 'quarterly', 'semiannual', 'yearly']);
const VALID_FREQS = new Set<TransactionFrequency>(['once', 'monthly', 'quarterly', 'semiannual', 'yearly']);
const VALID_THEMES = new Set<ThemeMode>(['dark', 'light', 'system']);
const VALID_LOAN_TYPES = new Set<LoanType>(['loan', 'kmh', 'installment']);
const VALID_TX_TYPES = new Set<TransactionType>(['income', 'expense']);

function sanitizeTransactions(raw: unknown): Transaction[] {
  if (!Array.isArray(raw)) return [];
  const out: Transaction[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = asOptionalString(item.id, 120);
    const title = asOptionalString(item.title, 300);
    const date = asOptionalString(item.date, 30);
    const category = asOptionalString(item.category, 120);
    const amount = asFiniteNumber(item.amount, NaN);
    const type = item.type as TransactionType;
    if (!id || !title || !date || !category || !Number.isFinite(amount) || !VALID_TX_TYPES.has(type)) {
      continue;
    }
    const freq =
      typeof item.frequency === 'string' && VALID_FREQS.has(item.frequency as TransactionFrequency)
        ? (item.frequency as TransactionFrequency)
        : undefined;
    out.push({
      id,
      title,
      amount: Math.abs(amount),
      type,
      category,
      date,
      recurring: Boolean(item.recurring),
      ...(freq ? { frequency: freq } : {}),
      ...(asOptionalString(item.bankName, 120) ? { bankName: asOptionalString(item.bankName, 120) } : {}),
      ...(asOptionalString(item.note, 500) ? { note: asOptionalString(item.note, 500) } : {}),
      ...(asOptionalString(item.groupId, 120) ? { groupId: asOptionalString(item.groupId, 120) } : {}),
    });
  }
  return out;
}

function sanitizeSubscriptions(raw: unknown): Subscription[] {
  if (!Array.isArray(raw)) return [];
  const out: Subscription[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = asOptionalString(item.id, 120);
    const name = asOptionalString(item.name, 200);
    const category = asOptionalString(item.category, 120) ?? 'Diğer';
    const amount = asFiniteNumber(item.amount, NaN);
    const currency = VALID_CURRENCIES.has(item.currency as Currency) ? (item.currency as Currency) : 'TRY';
    const cycle = VALID_CYCLES.has(item.cycle as BillingCycle) ? (item.cycle as BillingCycle) : 'monthly';
    const billingDayRaw = asFiniteNumber(item.billingDay, 1);
    const billingDay = Math.min(31, Math.max(1, Math.round(billingDayRaw)));
    if (!id || !name || !Number.isFinite(amount) || amount < 0) continue;
    out.push({
      id,
      name,
      amount,
      currency,
      cycle,
      billingDay,
      category,
      ...(asOptionalString(item.bankName, 120) ? { bankName: asOptionalString(item.bankName, 120) } : {}),
      active: item.active !== false,
      color: asOptionalString(item.color, 30) ?? '#10B981',
    });
  }
  return out;
}

function sanitizeInstallments(raw: unknown): Installment[] {
  if (!Array.isArray(raw)) return [];
  const out: Installment[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = asOptionalString(item.id, 120);
    const title = asOptionalString(item.title, 200);
    const totalAmount = asFiniteNumber(item.totalAmount, NaN);
    if (!id || !title || !Number.isFinite(totalAmount) || totalAmount < 0) continue;
    const loanType =
      typeof item.loanType === 'string' && VALID_LOAN_TYPES.has(item.loanType as LoanType)
        ? (item.loanType as LoanType)
        : undefined;
    const totalMonths = Math.max(0, Math.round(asFiniteNumber(item.totalMonths, 0)));
    const paidMonths = Math.max(0, Math.round(asFiniteNumber(item.paidMonths, 0)));
    const startDate = asOptionalString(item.startDate, 30) ?? getLocalTodayISO();
    const category = asOptionalString(item.category, 120) ?? 'Diğer Borç';
    const interestRate =
      typeof item.interestRate === 'number' && Number.isFinite(item.interestRate) && item.interestRate >= 0
        ? item.interestRate
        : undefined;
    const kmhLimit =
      typeof item.kmhLimit === 'number' && Number.isFinite(item.kmhLimit) && item.kmhLimit >= 0
        ? item.kmhLimit
        : undefined;
    const paymentDay =
      typeof item.paymentDay === 'number' && Number.isFinite(item.paymentDay)
        ? Math.min(31, Math.max(1, Math.round(item.paymentDay)))
        : undefined;
    const firstPaymentMonth =
      typeof item.firstPaymentMonth === 'string' && /^\d{4}-\d{2}$/.test(item.firstPaymentMonth.trim())
        ? item.firstPaymentMonth.trim()
        : undefined;
    const firstPaymentAmount =
      typeof item.firstPaymentAmount === 'number' &&
      Number.isFinite(item.firstPaymentAmount) &&
      item.firstPaymentAmount > 0
        ? item.firstPaymentAmount
        : undefined;
    const customMonthlyPayment =
      typeof item.customMonthlyPayment === 'number' &&
      Number.isFinite(item.customMonthlyPayment) &&
      item.customMonthlyPayment > 0
        ? item.customMonthlyPayment
        : undefined;
    const kmhBillingMonths = Array.isArray(item.kmhBillingMonths)
      ? item.kmhBillingMonths
          .filter((m): m is number => typeof m === 'number' && Number.isInteger(m) && m >= 1 && m <= 12)
      : undefined;

    out.push({
      id,
      title,
      ...(loanType ? { loanType } : {}),
      ...(asOptionalString(item.bankName, 120) ? { bankName: asOptionalString(item.bankName, 120) } : {}),
      totalAmount,
      totalMonths,
      paidMonths,
      ...(interestRate !== undefined ? { interestRate } : {}),
      ...(typeof item.includeTax === 'boolean' ? { includeTax: item.includeTax } : {}),
      ...(kmhLimit !== undefined ? { kmhLimit } : {}),
      startDate,
      ...(paymentDay !== undefined ? { paymentDay } : {}),
      ...(firstPaymentMonth ? { firstPaymentMonth } : {}),
      ...(firstPaymentAmount !== undefined ? { firstPaymentAmount } : {}),
      ...(customMonthlyPayment !== undefined ? { customMonthlyPayment } : {}),
      ...(kmhBillingMonths && kmhBillingMonths.length > 0 ? { kmhBillingMonths } : {}),
      category,
      active: item.active !== false,
    });
  }
  return out;
}

function sanitizeInternalTransfers(raw: unknown): InternalTransfer[] {
  if (!Array.isArray(raw)) return [];
  const out: InternalTransfer[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = asOptionalString(item.id, 120);
    const date = asOptionalString(item.date, 30);
    const fromBank = asOptionalString(item.fromBank, 120);
    const toBank = asOptionalString(item.toBank, 120);
    const amount = asFiniteNumber(item.amount, NaN);
    if (!id || !date || !fromBank || !toBank || !Number.isFinite(amount) || amount < 0) continue;
    out.push({
      id,
      date,
      fromBank,
      toBank,
      amount,
      ...(asOptionalString(item.note, 500) ? { note: asOptionalString(item.note, 500) } : {}),
    });
  }
  return out;
}

function sanitizeCreditCardExpenses(raw: unknown): CreditCardExpense[] {
  if (!Array.isArray(raw)) return [];
  const out: CreditCardExpense[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = asOptionalString(item.id, 120);
    const date = asOptionalString(item.date, 30);
    const cardName = asOptionalString(item.cardName, 120);
    const statementMonth = asOptionalString(item.statementMonth, 60);
    const title = asOptionalString(item.title, 300);
    const category = asOptionalString(item.category, 120) ?? 'Diğer Gider';
    const amount = asFiniteNumber(item.amount, NaN);
    if (!id || !date || !cardName || !statementMonth || !title || !Number.isFinite(amount)) continue;
    out.push({ id, date, cardName, statementMonth, title, category, amount });
  }
  return out;
}

function sanitizePaymentGroups(raw: unknown): PaymentGroup[] {
  if (!Array.isArray(raw)) return [];
  const out: PaymentGroup[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = asOptionalString(item.id, 120);
    const name = asOptionalString(item.name, 160);
    if (!id || !name) continue;
    out.push({
      id,
      name,
      ...(asOptionalString(item.description, 400)
        ? { description: asOptionalString(item.description, 400) }
        : {}),
      ...(typeof item.excludeFromBudget === 'boolean'
        ? { excludeFromBudget: item.excludeFromBudget }
        : {}),
      createdAt: asOptionalString(item.createdAt, 30) ?? getLocalTodayISO(),
    });
  }
  return out;
}

function sanitizeReceivables(raw: unknown): Receivable[] {
  if (!Array.isArray(raw)) return [];
  const out: Receivable[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = asOptionalString(item.id, 120);
    const person = asOptionalString(item.person, 160);
    const amount = asFiniteNumber(item.amount, NaN);
    const date = asOptionalString(item.date, 30) ?? getLocalTodayISO();
    if (!id || !person || !Number.isFinite(amount) || amount < 0) continue;
    out.push({
      id,
      person,
      amount,
      date,
      ...(asOptionalString(item.dueDate, 30) ? { dueDate: asOptionalString(item.dueDate, 30) } : {}),
      ...(asOptionalString(item.note, 400) ? { note: asOptionalString(item.note, 400) } : {}),
      paid: Boolean(item.paid),
    });
  }
  return out;
}

function sanitizePaymentStatuses(raw: unknown): Record<string, PaymentStatus> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, PaymentStatus> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!k || k.length > 200 || FORBIDDEN_KEYS.has(k)) continue;
    if (v === 'paid' || v === 'unpaid') {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeCustomCategories(raw: unknown): CustomCategory[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomCategory[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const name = asOptionalString(item.name, 80);
    const emoji = asOptionalString(item.emoji, 16) ?? '📦';
    const type = item.type as TransactionType;
    if (!name || !VALID_TX_TYPES.has(type)) continue;
    out.push({ name, emoji, type });
  }
  return out;
}

function sanitizeCategoryBudgets(raw: unknown): Record<string, number> | undefined {
  if (!isPlainObject(raw)) return undefined;
  const out: Record<string, number> = {};
  let hasAny = false;
  for (const [k, v] of Object.entries(raw)) {
    if (!k || k.length > 120 || FORBIDDEN_KEYS.has(k)) continue;
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
      out[k] = Math.round(v);
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

export function sanitizeFinanceState(
  raw: unknown,
  fallbackSettings?: Partial<AppSettings>
): FinanceState | null {
  if (!isPlainObject(raw)) return null;
  if (
    !Array.isArray(raw.transactions) ||
    !Array.isArray(raw.subscriptions) ||
    !Array.isArray(raw.installments)
  ) {
    return null;
  }

  const fallback = createEmptyState();
  const rawSettings = isPlainObject(raw.settings) ? raw.settings : {};
  const rawRates = isPlainObject(rawSettings.rates) ? rawSettings.rates : {};
  const rawUsd = rawRates.USD;
  const rawEur = rawRates.EUR;
  const isLegacyUntouchedRates = rawUsd === 36.5 && rawEur === 39.2;

  const usd =
    isLegacyUntouchedRates
      ? DEFAULT_USD_RATE
      : typeof rawUsd === 'number' && Number.isFinite(rawUsd) && rawUsd > 0 && rawUsd < 100000
        ? rawUsd
        : DEFAULT_USD_RATE;
  const eur =
    isLegacyUntouchedRates
      ? DEFAULT_EUR_RATE
      : typeof rawEur === 'number' && Number.isFinite(rawEur) && rawEur > 0 && rawEur < 100000
        ? rawEur
        : DEFAULT_EUR_RATE;

  const rawReminders = isPlainObject(rawSettings.reminders) ? rawSettings.reminders : undefined;
  const rawCash = raw.cashBalance;
  const cashBalance =
    typeof rawCash === 'number' && Number.isFinite(rawCash) && rawCash >= 0 ? rawCash : 0;

  const theme: ThemeMode = VALID_THEMES.has(rawSettings.theme as ThemeMode)
    ? (rawSettings.theme as ThemeMode)
    : (fallbackSettings?.theme ?? 'dark');

  const categoryBudgets = sanitizeCategoryBudgets(rawSettings.categoryBudgets);

  return {
    schemaVersion:
      typeof raw.schemaVersion === 'number' && Number.isFinite(raw.schemaVersion)
        ? Math.max(1, Math.round(raw.schemaVersion))
        : 2,
    transactions: sanitizeTransactions(raw.transactions),
    subscriptions: sanitizeSubscriptions(raw.subscriptions),
    installments: sanitizeInstallments(raw.installments),
    internalTransfers: sanitizeInternalTransfers(raw.internalTransfers),
    creditCardExpenses: sanitizeCreditCardExpenses(raw.creditCardExpenses),
    paymentGroups: sanitizePaymentGroups(raw.paymentGroups),
    receivables: sanitizeReceivables(raw.receivables),
    cashBalance,
    paymentStatuses: sanitizePaymentStatuses(raw.paymentStatuses),
    settings: {
      deviceName:
        asOptionalString(rawSettings.deviceName, 80) ||
        fallbackSettings?.deviceName ||
        fallback.settings.deviceName,
      theme,
      privacyMode: Boolean(rawSettings.privacyMode),
      ...(asOptionalString(rawSettings.lastBackupAt, 80)
        ? { lastBackupAt: asOptionalString(rawSettings.lastBackupAt, 80) }
        : {}),
      customCategories: sanitizeCustomCategories(rawSettings.customCategories),
      reminders: {
        enabled: typeof rawReminders?.enabled === 'boolean' ? rawReminders.enabled : true,
        daysBefore:
          typeof rawReminders?.daysBefore === 'number' &&
          Number.isFinite(rawReminders.daysBefore) &&
          rawReminders.daysBefore >= 0 &&
          rawReminders.daysBefore <= 30
            ? Math.round(rawReminders.daysBefore)
            : 1,
        hour:
          typeof rawReminders?.hour === 'number' &&
          Number.isFinite(rawReminders.hour) &&
          rawReminders.hour >= 0 &&
          rawReminders.hour <= 23
            ? Math.round(rawReminders.hour)
            : 9,
      },
      ...(categoryBudgets ? { categoryBudgets } : {}),
      rates: {
        USD: usd,
        EUR: eur,
        updatedAt: isLegacyUntouchedRates
          ? '2026-12-26'
          : (asOptionalString(rawRates.updatedAt, 30) ?? fallback.settings.rates.updatedAt),
      },
    },
  };
}

export function createStarterState(): FinanceState {
  const today = getLocalTodayISO();
  const monthPrefix = today.slice(0, 7);

  return {
    schemaVersion: 2,
    settings: {
      deviceName: 'Telefonum',
      theme: 'dark',
      rates: {
        USD: DEFAULT_USD_RATE,
        EUR: DEFAULT_EUR_RATE,
        updatedAt: '2026-12-26',
      },
    },
    paymentStatuses: {},
    transactions: [
      {
        id: 'tx-1',
        title: 'Aylık Maaş',
        amount: 68000,
        type: 'income',
        category: 'Maaş',
        date: `${monthPrefix}-01`,
        recurring: true,
        note: 'Düzenli aylık gelir',
      },
      {
        id: 'tx-2',
        title: 'Ev Kirası',
        amount: 22000,
        type: 'expense',
        category: 'Kira / Konut',
        date: `${monthPrefix}-05`,
        recurring: true,
      },
      {
        id: 'tx-3',
        title: 'Market & Mutfak',
        amount: 11500,
        type: 'expense',
        category: 'Market / Gıda',
        date: `${monthPrefix}-10`,
        recurring: true,
      },
      {
        id: 'tx-4',
        title: 'Elektrik, Su & Doğalgaz',
        amount: 3800,
        type: 'expense',
        category: 'Faturalar',
        date: `${monthPrefix}-14`,
        recurring: true,
      },
      {
        id: 'tx-5',
        title: 'Herkül Kedi Maması & Kum',
        amount: 1650,
        type: 'expense',
        category: 'Evcil Hayvan',
        date: `${monthPrefix}-12`,
        recurring: true,
        note: 'Herkül için aylık rutin 🐱',
      },
    ],
    subscriptions: [
      {
        id: 'sub-1',
        name: 'Spotify Duo',
        amount: 79.99,
        currency: 'TRY',
        cycle: 'monthly',
        billingDay: 8,
        category: 'Müzik',
        active: true,
        color: '#10B981',
      },
      {
        id: 'sub-2',
        name: 'YouTube Premium',
        amount: 79.99,
        currency: 'TRY',
        cycle: 'monthly',
        billingDay: 15,
        category: 'Dijital / Yayın',
        active: true,
        color: '#EF4444',
      },
      {
        id: 'sub-3',
        name: 'ChatGPT Plus',
        amount: 20,
        currency: 'USD',
        cycle: 'monthly',
        billingDay: 21,
        category: 'Yapay Zeka',
        active: true,
        color: '#8B5CF6',
      },
      {
        id: 'sub-4',
        name: 'Google One 200GB',
        amount: 499.99,
        currency: 'TRY',
        cycle: 'yearly',
        billingDay: 27,
        category: 'Bulut / Yazılım',
        active: true,
        color: '#3B82F6',
      },
      {
        id: 'sub-5',
        name: 'Ev İnterneti Fiber',
        amount: 649,
        currency: 'TRY',
        cycle: 'monthly',
        billingDay: 18,
        category: 'İnternet / GSM',
        active: true,
        color: '#06B6D4',
      },
    ],
    installments: [
      {
        id: 'inst-1',
        title: 'Telefon Taksiti',
        totalAmount: 36000,
        totalMonths: 6,
        paidMonths: 2,
        startDate: `${monthPrefix}-01`,
        category: 'Giyim / Kişisel',
        active: true,
      },
      {
        id: 'inst-2',
        title: 'Kışlık Alışveriş',
        totalAmount: 9600,
        totalMonths: 4,
        paidMonths: 1,
        startDate: `${monthPrefix}-01`,
        category: 'Giyim / Kişisel',
        active: true,
      },
    ],
  };
}

export function createEmptyState(deviceName = 'Cihazım'): FinanceState {
  return {
    schemaVersion: 2,
    settings: {
      deviceName,
      theme: 'dark',
      rates: {
        USD: DEFAULT_USD_RATE,
        EUR: DEFAULT_EUR_RATE,
        updatedAt: '2026-12-26',
      },
      customCategories: [],
      reminders: { enabled: true, daysBefore: 1, hour: 9 },
    },
    transactions: [],
    subscriptions: [],
    installments: [],
    internalTransfers: [],
    creditCardExpenses: [],
    paymentGroups: [],
    receivables: [],
    cashBalance: 0,
    paymentStatuses: {},
  };
}

export function loadState(): FinanceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const starter = createStarterState();
      saveState(starter);
      return starter;
    }
    const parsed = safeJsonParse<unknown>(raw);
    const sanitized = sanitizeFinanceState(parsed);
    if (!sanitized) {
      return createStarterState();
    }
    return sanitized;
  } catch {
    return createStarterState();
  }
}

const SAMPLE_TX_IDS = new Set(['tx-1', 'tx-2', 'tx-3', 'tx-4', 'tx-5']);
const SAMPLE_SUB_IDS = new Set(['sub-1', 'sub-2', 'sub-3', 'sub-4', 'sub-5']);
const SAMPLE_INST_IDS = new Set(['inst-1', 'inst-2']);

export function hasSampleRecords(state: FinanceState): boolean {
  return (
    state.transactions.some((t) => SAMPLE_TX_IDS.has(t.id)) ||
    state.subscriptions.some((s) => SAMPLE_SUB_IDS.has(s.id)) ||
    state.installments.some((i) => SAMPLE_INST_IDS.has(i.id))
  );
}

export function stripSampleData(state: FinanceState): FinanceState {
  const nextStatuses: Record<string, PaymentStatus> = {};
  for (const [k, v] of Object.entries(state.paymentStatuses ?? {})) {
    const parts = k.split('::');
    const itemKey = parts[1] ?? '';
    const rawItem = itemKey.startsWith('carry:')
      ? itemKey.replace(/^carry:[^:]+:/, '')
      : itemKey;
    const [prefix, id] = rawItem.split(':');
    const isSample =
      (prefix === 'tx' && SAMPLE_TX_IDS.has(id)) ||
      (prefix === 'sub' && SAMPLE_SUB_IDS.has(id)) ||
      ((prefix === 'inst' || prefix === 'kmh') && SAMPLE_INST_IDS.has(id));
    if (!isSample) {
      nextStatuses[k] = v;
    }
  }
  return {
    ...state,
    transactions: state.transactions.filter((t) => !SAMPLE_TX_IDS.has(t.id)),
    subscriptions: state.subscriptions.filter((s) => !SAMPLE_SUB_IDS.has(s.id)),
    installments: state.installments.filter((i) => !SAMPLE_INST_IDS.has(i.id)),
    paymentStatuses: nextStatuses,
  };
}

export function saveState(state: FinanceState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function slugifyDevice(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ı/g, 'i')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'cihaz'
  );
}
