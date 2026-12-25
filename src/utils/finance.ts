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

export function formatCurrency(amount: number, currency: Currency = 'TRY'): string {
  const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₺';
  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: currency === 'TRY' ? 0 : 2,
  }).format(Math.abs(amount));
  const sign = amount < 0 ? '-' : '';
  return currency === 'TRY' ? `${sign}${formatted} ${symbol}` : `${sign}${symbol}${formatted}`;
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
