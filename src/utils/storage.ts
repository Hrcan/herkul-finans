import { FinanceState } from '../types/finance';

const STORAGE_KEY = 'herkul_finans_local_state_v1';

export const DEFAULT_USD_RATE = 51.51;
export const DEFAULT_EUR_RATE = 55.03;

export function createStarterState(): FinanceState {
  const today = new Date().toISOString().slice(0, 10);
  const monthPrefix = today.slice(0, 7);

  return {
    schemaVersion: 1,
    settings: {
      deviceName: 'Telefonum',
      theme: 'dark',
      rates: {
        USD: DEFAULT_USD_RATE,
        EUR: DEFAULT_EUR_RATE,
        updatedAt: '2026-12-26',
      },
    },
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
    const parsed = JSON.parse(raw) as Partial<FinanceState>;
    const fallback = createEmptyState();
    const rawUsd = parsed.settings?.rates?.USD;
    const rawEur = parsed.settings?.rates?.EUR;
    const isLegacyUntouchedRates = rawUsd === 36.5 && rawEur === 39.2;
    const rawReminders = parsed.settings?.reminders;
    return {
      schemaVersion: parsed.schemaVersion ?? 2,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
      installments: Array.isArray(parsed.installments) ? parsed.installments : [],
      internalTransfers: Array.isArray(parsed.internalTransfers) ? parsed.internalTransfers : [],
      creditCardExpenses: Array.isArray(parsed.creditCardExpenses) ? parsed.creditCardExpenses : [],
      paymentGroups: Array.isArray(parsed.paymentGroups) ? parsed.paymentGroups : [],
      receivables: Array.isArray(parsed.receivables) ? parsed.receivables : [],
      cashBalance: typeof parsed.cashBalance === 'number' ? parsed.cashBalance : 0,
      settings: {
        deviceName: parsed.settings?.deviceName || fallback.settings.deviceName,
        theme: parsed.settings?.theme || 'dark',
        privacyMode: Boolean(parsed.settings?.privacyMode),
        lastBackupAt: parsed.settings?.lastBackupAt,
        customCategories: Array.isArray(parsed.settings?.customCategories)
          ? parsed.settings!.customCategories
          : [],
        reminders: {
          enabled: rawReminders?.enabled ?? true,
          daysBefore:
            typeof rawReminders?.daysBefore === 'number' && rawReminders.daysBefore >= 0
              ? rawReminders.daysBefore
              : 1,
          hour:
            typeof rawReminders?.hour === 'number' && rawReminders.hour >= 0 && rawReminders.hour <= 23
              ? rawReminders.hour
              : 9,
        },
        rates: {
          USD: isLegacyUntouchedRates ? DEFAULT_USD_RATE : (rawUsd ?? DEFAULT_USD_RATE),
          EUR: isLegacyUntouchedRates ? DEFAULT_EUR_RATE : (rawEur ?? DEFAULT_EUR_RATE),
          updatedAt: isLegacyUntouchedRates
            ? '2026-12-26'
            : (parsed.settings?.rates?.updatedAt ?? fallback.settings.rates.updatedAt),
        },
      },
    };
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
  return {
    ...state,
    transactions: state.transactions.filter((t) => !SAMPLE_TX_IDS.has(t.id)),
    subscriptions: state.subscriptions.filter((s) => !SAMPLE_SUB_IDS.has(s.id)),
    installments: state.installments.filter((i) => !SAMPLE_INST_IDS.has(i.id)),
  };
}

export function saveState(state: FinanceState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Yerel veri kaydedilemedi:', err);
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
