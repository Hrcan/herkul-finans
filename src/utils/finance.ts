import {
  Currency,
  ExchangeRates,
  FinanceState,
  Installment,
  Subscription,
  Transaction,
} from '../types/finance';

export function toTRY(amount: number, currency: Currency, rates: ExchangeRates): number {
  if (currency === 'USD') return amount * rates.USD;
  if (currency === 'EUR') return amount * rates.EUR;
  return amount;
}

export function subscriptionMonthlyTRY(sub: Subscription, rates: ExchangeRates): number {
  const inTry = toTRY(sub.amount, sub.currency, rates);
  if (sub.cycle === 'yearly') return inTry / 12;
  if (sub.cycle === 'quarterly') return inTry / 3;
  return inTry;
}

export function subscriptionYearlyTRY(sub: Subscription, rates: ExchangeRates): number {
  const inTry = toTRY(sub.amount, sub.currency, rates);
  if (sub.cycle === 'yearly') return inTry;
  if (sub.cycle === 'quarterly') return inTry * 4;
  return inTry * 12;
}

export function totalSubscriptionsMonthlyTRY(subs: Subscription[], rates: ExchangeRates): number {
  return subs
    .filter((s) => s.active)
    .reduce((sum, s) => sum + subscriptionMonthlyTRY(s, rates), 0);
}

export function totalSubscriptionsYearlyTRY(subs: Subscription[], rates: ExchangeRates): number {
  return subs
    .filter((s) => s.active)
    .reduce((sum, s) => sum + subscriptionYearlyTRY(s, rates), 0);
}

export function installmentMonthlyPayment(inst: Installment): number {
  if (inst.totalMonths <= 0) return 0;
  return inst.totalAmount / inst.totalMonths;
}

export function installmentRemainingMonths(inst: Installment): number {
  return Math.max(0, inst.totalMonths - inst.paidMonths);
}

export function installmentRemainingDebt(inst: Installment): number {
  return installmentMonthlyPayment(inst) * installmentRemainingMonths(inst);
}

export function totalInstallmentsMonthlyTRY(installments: Installment[]): number {
  return installments
    .filter((i) => i.active && installmentRemainingMonths(i) > 0)
    .reduce((sum, i) => sum + installmentMonthlyPayment(i), 0);
}

export function totalInstallmentsRemainingDebt(installments: Installment[]): number {
  return installments
    .filter((i) => i.active)
    .reduce((sum, i) => sum + installmentRemainingDebt(i), 0);
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getMonthlySummary(state: FinanceState, monthKey: string) {
  const monthTxs = state.transactions.filter(
    (t) => getMonthKey(t.date) === monthKey || t.recurring
  );

  // Deduplicate if a recurring transaction also falls in the selected month
  const seen = new Set<string>();
  const uniqueTxs: Transaction[] = [];
  for (const tx of monthTxs) {
    if (!seen.has(tx.id)) {
      seen.add(tx.id);
      uniqueTxs.push(tx);
    }
  }

  const income = uniqueTxs
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);

  const directExpenses = uniqueTxs
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  const subscriptionsMonthly = totalSubscriptionsMonthlyTRY(
    state.subscriptions,
    state.settings.rates
  );
  const subscriptionsYearly = totalSubscriptionsYearlyTRY(
    state.subscriptions,
    state.settings.rates
  );
  const installmentsMonthly = totalInstallmentsMonthlyTRY(state.installments);
  const installmentsRemainingDebt = totalInstallmentsRemainingDebt(state.installments);

  const totalOutflow = directExpenses + subscriptionsMonthly + installmentsMonthly;
  const netBalance = income - totalOutflow;

  return {
    income,
    directExpenses,
    subscriptionsMonthly,
    subscriptionsYearly,
    installmentsMonthly,
    installmentsRemainingDebt,
    totalOutflow,
    netBalance,
  };
}

let privacyMaskEnabled = false;

export function setPrivacyMasking(enabled: boolean): void {
  privacyMaskEnabled = enabled;
}

export function formatCurrency(amount: number, currency: Currency = 'TRY'): string {
  const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₺';
  if (privacyMaskEnabled) {
    return currency === 'TRY' ? `•••• ${symbol}` : `${symbol}••••`;
  }
  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: currency === 'TRY' ? 0 : 2,
  }).format(Math.abs(amount));
  const sign = amount < 0 ? '-' : '';
  return currency === 'TRY' ? `${sign}${formatted} ${symbol}` : `${sign}${symbol}${formatted}`;
}

export function installmentFinishMonthLabel(inst: Installment): string {
  const rem = installmentRemainingMonths(inst);
  if (rem <= 0) return 'Tamamlandı';
  const now = new Date();
  const finish = new Date(now.getFullYear(), now.getMonth() + rem - 1, 1);
  const months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  return `${months[finish.getMonth()]} ${finish.getFullYear()}`;
}

export function cycleLabel(cycle: Subscription['cycle']): string {
  if (cycle === 'yearly') return 'Yıllık';
  if (cycle === 'quarterly') return '3 Aylık';
  return 'Aylık';
}

export function daysUntilBillingDay(billingDay: number): number {
  const now = new Date();
  const today = now.getDate();
  if (billingDay >= today) return billingDay - today;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return daysInMonth - today + billingDay;
}

export interface ForecastMonth {
  index: number;
  label: string;
  income: number;
  fixedExpenses: number;
  subscriptions: number;
  installments: number;
  totalOutflow: number;
  net: number;
  cumulative: number;
  finishingInstallments: string[];
}

export interface ForecastResult {
  months: ForecastMonth[];
  avgMonthlyNet: number;
  totalPeriodNet: number;
  totalAnnualSpending: number;
  totalAnnualIncome: number;
  annualSubscriptions: number;
}

const MONTH_NAMES_TR = [
  'Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz',
  'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara',
];

export function generateForecast(
  state: FinanceState,
  horizonMonths = 12,
  extraMonthlyIncome = 0,
  extraMonthlyExpense = 0
): ForecastResult {
  const recurringIncome = state.transactions
    .filter((t) => t.type === 'income' && t.recurring)
    .reduce((s, t) => s + t.amount, 0);

  // Fallback to all income if user hasn't marked any as recurring
  const baseIncome =
    recurringIncome > 0
      ? recurringIncome
      : state.transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);

  const recurringExpense = state.transactions
    .filter((t) => t.type === 'expense' && t.recurring)
    .reduce((s, t) => s + t.amount, 0);

  const baseExpense =
    recurringExpense > 0
      ? recurringExpense
      : state.transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const monthlySubs = totalSubscriptionsMonthlyTRY(state.subscriptions, state.settings.rates);
  const annualSubscriptions = totalSubscriptionsYearlyTRY(state.subscriptions, state.settings.rates);

  const now = new Date();
  const months: ForecastMonth[] = [];
  let cumulative = 0;

  for (let i = 0; i < horizonMonths; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const label = `${MONTH_NAMES_TR[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;

    let instPayment = 0;
    const finishingInstallments: string[] = [];

    for (const inst of state.installments) {
      if (!inst.active) continue;
      const rem = installmentRemainingMonths(inst);
      if (i < rem) {
        instPayment += installmentMonthlyPayment(inst);
        if (i === rem - 1) {
          finishingInstallments.push(inst.title);
        }
      }
    }

    const income = baseIncome + extraMonthlyIncome;
    const fixedExpenses = baseExpense + extraMonthlyExpense;
    const totalOutflow = fixedExpenses + monthlySubs + instPayment;
    const net = income - totalOutflow;
    cumulative += net;

    months.push({
      index: i + 1,
      label,
      income,
      fixedExpenses,
      subscriptions: monthlySubs,
      installments: instPayment,
      totalOutflow,
      net,
      cumulative,
      finishingInstallments,
    });
  }

  const totalPeriodNet = months.reduce((s, m) => s + m.net, 0);
  const avgMonthlyNet = months.length > 0 ? totalPeriodNet / months.length : 0;
  const totalAnnualSpending = months.reduce((s, m) => s + m.totalOutflow, 0);
  const totalAnnualIncome = months.reduce((s, m) => s + m.income, 0);

  return {
    months,
    avgMonthlyNet,
    totalPeriodNet,
    totalAnnualSpending,
    totalAnnualIncome,
    annualSubscriptions,
  };
}

export interface CategorySlice {
  category: string;
  annualAmount: number;
  percent: number;
  color: string;
}

const SLICE_COLORS = [
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#F59E0B',
  '#EF4444',
  '#06B6D4',
  '#EC4899',
  '#6366F1',
];

export function getAnnualCategoryBreakdown(state: FinanceState): CategorySlice[] {
  const map = new Map<string, number>();

  for (const tx of state.transactions) {
    if (tx.type !== 'expense') continue;
    const annual = tx.recurring ? tx.amount * 12 : tx.amount;
    map.set(tx.category, (map.get(tx.category) ?? 0) + annual);
  }

  const annualSubs = totalSubscriptionsYearlyTRY(state.subscriptions, state.settings.rates);
  if (annualSubs > 0) {
    map.set('Abonelikler', (map.get('Abonelikler') ?? 0) + annualSubs);
  }

  // Installment payments over the next 12 months
  let inst12 = 0;
  for (const inst of state.installments) {
    if (!inst.active) continue;
    const monthsInYear = Math.min(12, installmentRemainingMonths(inst));
    inst12 += installmentMonthlyPayment(inst) * monthsInYear;
  }
  if (inst12 > 0) {
    map.set('Taksitler', (map.get('Taksitler') ?? 0) + inst12);
  }

  const total = Array.from(map.values()).reduce((s, v) => s + v, 0);
  if (total <= 0) return [];

  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([category, annualAmount], idx) => ({
      category,
      annualAmount,
      percent: Math.round((annualAmount / total) * 100),
      color: SLICE_COLORS[idx % SLICE_COLORS.length],
    }));
}

