import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { FinanceState, PaymentStatus } from '../types/finance';
import {
  cycleLabel,
  daysUntilBillingDay,
  formatCurrency,
  frequencyLabel,
  getCategoryEmoji,
  getExcludedGroupIds,
  getMonthPaymentSchedule,
  getMonthlySummary,
  getTransactionFrequency,
  hasRecordedBankStatement,
  occursInMonth,
  subscriptionMonthlyTRY,
} from '../utils/finance';
import { hasSampleRecords } from '../utils/storage';
import { MonthlyPaymentChecklist } from './MonthlyPaymentChecklist';

interface DashboardTabProps {
  state: FinanceState;
  onNavigate: (
    tab: 'calendar' | 'forecast' | 'transactions' | 'subscriptions' | 'installments',
    monthOffset?: number
  ) => void;
  onClearSampleData: () => void;
  onSetPaymentStatus: (statusKey: string, status: PaymentStatus | null) => void;
  onQuickAddTransaction: () => void;
  onOpenBankInCalendar: (bankName: string, monthKey: string) => void;
}

const MONTH_FULL_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

export const DashboardTab: React.FC<DashboardTabProps> = ({
  state,
  onNavigate,
  onClearSampleData,
  onSetPaymentStatus,
  onQuickAddTransaction,
  onOpenBankInCalendar,
}) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const [monthOffset, setMonthOffset] = useState(0);
  const MIN_OFFSET = -12;
  const MAX_OFFSET = 12;

  const viewDate = new Date(currentYear, currentMonth + monthOffset, 1);
  const viewYear = viewDate.getFullYear();
  const viewMonth = viewDate.getMonth();
  const selectedMonthKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const monthLabelFull = `${MONTH_FULL_TR[viewMonth]} ${viewYear}`;

  const summary = useMemo(
    () => getMonthlySummary(state, selectedMonthKey),
    [state, selectedMonthKey]
  );
  const hasActualStatement = useMemo(
    () => hasRecordedBankStatement(state, selectedMonthKey),
    [state, selectedMonthKey]
  );
  const plannedSchedule = useMemo(
    () =>
      !hasActualStatement && monthOffset >= 0
        ? getMonthPaymentSchedule(state, selectedMonthKey)
        : undefined,
    [state, hasActualStatement, monthOffset, selectedMonthKey]
  );

  const hasSampleData = hasSampleRecords(state);

  const isPlanned = Boolean(plannedSchedule);
  const viewIncome = plannedSchedule ? plannedSchedule.income : summary.income;
  const viewSalaryIncome = summary.salaryIncome;
  const viewBorrowingIncome = summary.borrowingIncome;
  const viewOtherIncome = summary.otherIncome;
  const viewOutflow = plannedSchedule ? plannedSchedule.totalOutflow : summary.totalOutflow;
  const viewNet = plannedSchedule ? plannedSchedule.net : summary.netBalance;
  const isPositive = viewNet >= 0;

  const viewLoanCcKmh = plannedSchedule
    ? plannedSchedule.installments
    : summary.hasActualRecordedStatement
      ? summary.actualMonthLoanAndCC
      : summary.installmentsMonthly;

  const viewBillsAndSubs = plannedSchedule
    ? plannedSchedule.subscriptions + plannedSchedule.fixedExpenses
    : summary.hasActualRecordedStatement
      ? summary.actualMonthBillsAndSubs
      : summary.subscriptionsMonthly + summary.recurringExpenses;

  const savingsRate = viewIncome > 0 ? Math.round((viewNet / viewIncome) * 100) : 0;

  // Segments strictly for the selected month
  const segments = useMemo(() => {
    if (plannedSchedule) {
      return [
        { label: 'Bireysel Kredi', value: plannedSchedule.loanPayments, color: '#F59E0B' },
        { label: 'KK Yapılandırma', value: plannedSchedule.ccPayments, color: '#FB7185' },
        { label: 'KMH Faizi', value: plannedSchedule.kmhInterest, color: '#A855F7' },
        { label: 'Abonelik', value: plannedSchedule.subscriptions, color: '#10B981' },
        { label: 'Sabit Fatura', value: plannedSchedule.fixedExpenses, color: '#38BDF8' },
        { label: 'Önceki Aydan Devir', value: plannedSchedule.carryoverTotal, color: '#F43F5E' },
      ].filter((s) => s.value > 0);
    }
    if (summary.hasActualRecordedStatement) {
      return [
        { label: 'Kredi, KK & KMH', value: summary.actualMonthLoanAndCC, color: '#F59E0B' },
        { label: 'Yatırım / Birikim', value: summary.actualMonthInvestment, color: '#14B8A6' },
        { label: 'Transfer & ATM', value: summary.actualMonthTransfers, color: '#A855F7' },
        { label: 'Tüketim & POS', value: summary.actualMonthOther, color: '#10B981' },
        { label: 'Fatura & Abonelik', value: summary.actualMonthBillsAndSubs, color: '#38BDF8' },
      ].filter((s) => s.value > 0);
    }
    return [
      { label: 'Kredi & Taksit', value: summary.installmentsMonthly, color: '#F59E0B' },
      { label: 'Sabit Gider', value: summary.recurringExpenses, color: '#38BDF8' },
      { label: 'Tek Seferlik', value: summary.oneTimeExpenses, color: '#A855F7' },
      { label: 'Abonelik', value: summary.subscriptionsMonthly, color: '#10B981' },
    ].filter((s) => s.value > 0);
  }, [plannedSchedule, summary]);

  const barDenom = Math.max(1, viewIncome, viewOutflow);
  const outflowTotal = Math.max(1, viewOutflow);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  // Bank-based monthly outflow breakdown for the selected month
  const bankBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    if (plannedSchedule) {
      for (const item of plannedSchedule.items) {
        if (item.status === 'unpaid') continue;
        const key = item.bankName || 'Diğer / Belirtilmemiş';
        map.set(key, (map.get(key) ?? 0) + item.amount);
      }
    } else {
      const excluded = getExcludedGroupIds(state);
      for (const t of state.transactions) {
        if (t.type !== 'expense') continue;
        if (t.groupId && excluded.has(t.groupId)) continue;
        if (getTransactionFrequency(t) !== 'once') continue;
        if (t.date.slice(0, 7) !== selectedMonthKey) continue;
        const key = t.bankName || 'Diğer / Kart';
        map.set(key, (map.get(key) ?? 0) + t.amount);
      }
    }
    return Array.from(map.entries())
      .map(([bank, amount]) => ({ bank, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [plannedSchedule, state, selectedMonthKey]);

  // Selected month transactions (or planned items for future months)
  const monthTransactions = useMemo(() => {
    const excluded = getExcludedGroupIds(state);
    return state.transactions
      .filter(
        (t) =>
          (!t.groupId || !excluded.has(t.groupId)) &&
          getTransactionFrequency(t) === 'once' &&
          t.date.slice(0, 7) === selectedMonthKey
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount);
  }, [state, selectedMonthKey]);

  // Optional monthly category budgets progress for selected month (includes recurring bills)
  const budgetStatuses = useMemo(() => {
    const budgets = state.settings.categoryBudgets;
    if (!budgets) return [];
    const entries = Object.entries(budgets).filter(([, limit]) => limit > 0);
    if (entries.length === 0) return [];
    const excluded = getExcludedGroupIds(state);
    const spentMap = new Map<string, number>();
    for (const tx of state.transactions) {
      if (tx.type !== 'expense') continue;
      if (tx.groupId && excluded.has(tx.groupId)) continue;
      const freq = getTransactionFrequency(tx);
      const applies =
        freq === 'once'
          ? tx.date.slice(0, 7) === selectedMonthKey
          : occursInMonth(tx, viewYear, viewMonth);
      if (!applies) continue;
      spentMap.set(tx.category, (spentMap.get(tx.category) ?? 0) + tx.amount);
    }
    return entries
      .map(([category, limit]) => {
        const spent = spentMap.get(category) ?? 0;
        const pct = Math.round((spent / limit) * 100);
        return { category, limit, spent, pct };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [state, selectedMonthKey, viewYear, viewMonth]);

  const calendarItemCount = plannedSchedule
    ? plannedSchedule.items.length
    : monthTransactions.filter((t) => t.type === 'expense').length;

  // Active subscriptions occurring in the selected month (monthly figures only)
  const activeSubCount = useMemo(
    () => state.subscriptions.filter((s) => s.active).length,
    [state.subscriptions]
  );

  const monthSubs = useMemo(() => {
    return [...state.subscriptions]
      .filter((s) => s.active)
      .sort((a, b) => {
        if (monthOffset === 0) {
          return daysUntilBillingDay(a.billingDay) - daysUntilBillingDay(b.billingDay);
        }
        return a.billingDay - b.billingDay;
      })
      .slice(0, 5);
  }, [state.subscriptions, monthOffset]);

  return (
    <div className="space-y-5">
      {/* One-tap Clear Sample Data Banner */}
      {hasSampleData && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="h-4 w-4 text-emerald-500 shrink-0" />
            <p className="text-xs text-slate-700 dark:text-slate-200">
              Örnek kayıtlar hâlâ listede. Kendi eklediğin verileri koruyarak sadece örnekleri temizleyebilirsin.
            </p>
          </div>
          <button
            type="button"
            onClick={onClearSampleData}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white shrink-0 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Örnekleri Temizle
          </button>
        </div>
      )}

      {/* Monthly Summary Header & Month Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
            Aylık Özet
          </h1>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              isPlanned
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
            }`}
          >
            {isPlanned ? 'Planlanan' : 'Gerçekleşen'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMonthOffset(0)}
            className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
              monthOffset === 0
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-200/70 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
            }`}
          >
            Bu Ay
          </button>
          <button
            type="button"
            onClick={() => setMonthOffset(1)}
            className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
              monthOffset === 1
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-200/70 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
            }`}
          >
            Gelecek Ay
          </button>
          <div className="inline-flex items-center gap-1 rounded-xl bg-white dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] px-1 py-1">
            <button
              type="button"
              disabled={monthOffset <= MIN_OFFSET}
              onClick={() => setMonthOffset((p) => Math.max(MIN_OFFSET, p - 1))}
              aria-label="Önceki ay"
              className="rounded-lg p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[92px] text-center text-xs font-extrabold text-slate-900 dark:text-white">
              {monthLabelFull}
            </span>
            <button
              type="button"
              disabled={monthOffset >= MAX_OFFSET}
              onClick={() => setMonthOffset((p) => Math.min(MAX_OFFSET, p + 1))}
              aria-label="Sonraki ay"
              className="rounded-lg p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Premium Metal Hero Monthly Kasa Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#0E1E2D] to-[#063A2E] p-6 text-white shadow-2xl shadow-slate-950/30 border border-white/10">
        <div className="absolute -right-14 -top-14 h-52 w-52 rounded-full bg-emerald-400/20 blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-20 h-44 w-44 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />

        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 backdrop-blur-sm">
              {isPlanned && viewIncome === 0 ? (
                <CalendarDays className="h-3.5 w-3.5 text-amber-300" />
              ) : isPositive ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5 text-rose-400" />
              )}
              <span>
                {monthLabelFull} •{' '}
                {viewIncome > 0
                  ? isPositive
                    ? `%${savingsRate} Tasarruf`
                    : `%${Math.abs(savingsRate)} Bütçe Açığı`
                  : isPlanned
                    ? 'Planlanan Sabit Ödemeler'
                    : 'Aylık Net Akış'}
              </span>
            </div>

            <p
              className={`mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums ${
                isPlanned && viewIncome === 0
                  ? 'text-amber-300'
                  : isPositive
                    ? 'text-white'
                    : 'text-rose-300'
              }`}
            >
              {isPlanned && viewIncome === 0
                ? formatCurrency(viewOutflow)
                : `${isPositive ? '+' : ''}${formatCurrency(viewNet)}`}
            </p>
            <p className="mt-1 text-xs text-slate-300/80">
              {isPlanned && viewIncome === 0 ? (
                <>
                  {monthLabelFull} için planlanan toplam kredi, KK yapılandırma, KMH, abonelik ve sabit fatura ödemen.
                </>
              ) : summary.hasActualRecordedStatement ? (
                <>
                  {monthLabelFull} ayında hesaba giren tüm paralar ve tüm çıkışların gerçek aylık net farkı.
                </>
              ) : isPositive ? (
                `${monthLabelFull} ayında tüm gider ve ödemelerden sonra kalan aylık net tutar.`
              ) : (
                `${monthLabelFull} ayında toplam çıkışlar gelirini aşıyor.`
              )}
            </p>
          </div>
        </div>

        {/* Selected Month Visual Ratio Bar */}
        <div className="relative mt-5">
          <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden flex gap-0.5">
            {segments.map((seg) => {
              const pct = Math.round((seg.value / barDenom) * 100);
              if (pct <= 0) return null;
              return (
                <div
                  key={seg.label}
                  className="h-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, pct)}%`,
                    backgroundColor: seg.color,
                  }}
                />
              );
            })}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300/85">
            {segments.map((seg) => (
              <span key={seg.label} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: seg.color }}
                />
                {seg.label}
              </span>
            ))}
          </div>
        </div>

        {/* Monthly Income & Outflow Bottom Row */}
        <div className="relative mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300">
              <ArrowDownLeft className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-slate-300/80">Aylık Giriş</p>
              <p className="text-base font-bold tabular-nums text-white">
                {formatCurrency(viewIncome)}
              </p>
              {(viewSalaryIncome > 0 || viewBorrowingIncome > 0) && (
                <div className="mt-0.5 space-y-0.5 text-[10px] text-emerald-200/85 tabular-nums leading-tight">
                  {viewSalaryIncome > 0 && <p>Maaş: {formatCurrency(viewSalaryIncome)}</p>}
                  {viewBorrowingIncome > 0 && (
                    <p className="text-amber-200/90">
                      Kredi/Avans: {formatCurrency(viewBorrowingIncome)}
                    </p>
                  )}
                  {viewOtherIncome > 0 && <p>Diğer: {formatCurrency(viewOtherIncome)}</p>}
                </div>
              )}
              {isPlanned && viewIncome === 0 && (
                <p className="mt-0.5 text-[10px] text-slate-400">Maaş o ay girilecek</p>
              )}
            </div>
          </div>
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-400/15 text-rose-300">
              <ArrowUpRight className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-slate-300/80">Aylık Çıkış</p>
              <p className="text-base font-bold tabular-nums text-white">
                {formatCurrency(viewOutflow)}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-300/75 tabular-nums">
                {plannedSchedule ? (
                  <>
                    Ödenen {formatCurrency(plannedSchedule.paidTotal)} • Kalan{' '}
                    {formatCurrency(plannedSchedule.remainingToPay)}
                    {plannedSchedule.unpaidCarryoutTotal > 0
                      ? ` • Devreden ${formatCurrency(plannedSchedule.unpaidCarryoutTotal)}`
                      : ''}
                  </>
                ) : (
                  `${calendarItemCount} ödeme kalemi`
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Monthly Fixed Payments Checklist ("Ödendi / Ödenmedi" + Carryover) */}
      {plannedSchedule && (
        <MonthlyPaymentChecklist
          state={state}
          monthKey={selectedMonthKey}
          monthLabel={monthLabelFull}
          schedule={plannedSchedule}
          onSetPaymentStatus={onSetPaymentStatus}
        />
      )}

      {/* CPA 3-Bucket Quality Bar (Actual recorded months): Tüketim vs Borç vs Yatırım/Transfer */}
      {!isPlanned && summary.hasActualRecordedStatement && (
        <div className="grid grid-cols-3 gap-2">
          <div className="glass-card rounded-2xl px-3 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              🛍️ Gerçek Tüketim
            </p>
            <p className="mt-0.5 text-sm sm:text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(summary.actualMonthConsumption)}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              Market, yemek, sağlık, fatura
            </p>
          </div>
          <div className="glass-card rounded-2xl px-3 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              🏦 Borç & Kredi
            </p>
            <p className="mt-0.5 text-sm sm:text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(summary.actualMonthLoanAndCC)}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              Kredi, KK, KMH & masraf
            </p>
          </div>
          <div className="glass-card rounded-2xl px-3 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              📈 Yatırım & Transfer
            </p>
            <p className="mt-0.5 text-sm sm:text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(summary.actualMonthInvestment + summary.actualMonthTransfers)}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {summary.actualMonthInvestment > 0
                ? `Yatırım ${formatCurrency(summary.actualMonthInvestment)}`
                : 'Havale, EFT & ATM'}
            </p>
          </div>
        </div>
      )}

      {/* Optional Monthly Category Budget Progress Card */}
      {budgetStatuses.length > 0 && (
        <section className="glass-card rounded-3xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              🎯 {monthLabelFull} Kategori Bütçe Limitleri
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Limitleri Düzenle
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {budgetStatuses.slice(0, 6).map((b) => {
              const barColor =
                b.pct >= 100
                  ? 'bg-rose-500'
                  : b.pct >= 80
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';
              return (
                <div
                  key={b.category}
                  className="rounded-2xl bg-slate-100/70 dark:bg-white/[0.04] px-3 py-2 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                      {getCategoryEmoji(b.category, state.settings.customCategories)} {b.category}
                    </span>
                    <span className="tabular-nums text-[11px] font-bold shrink-0">
                      <span
                        className={
                          b.pct >= 100
                            ? 'text-rose-500'
                            : b.pct >= 80
                              ? 'text-amber-500'
                              : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {formatCurrency(b.spent)}
                      </span>{' '}
                      <span className="text-slate-400">/ {formatCurrency(b.limit)}</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(100, b.pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3 Strictly Monthly Action Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('installments')}
          className="text-left rounded-3xl p-4 border border-amber-500/25 bg-gradient-to-br from-amber-500/12 to-orange-500/5 hover:border-amber-500/45 transition-all"
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Aylık Kredi, KK & KMH
            </p>
            <CreditCard className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(viewLoanCcKmh)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {plannedSchedule
              ? `Kredi ${formatCurrency(plannedSchedule.loanPayments)} • KK ${formatCurrency(plannedSchedule.ccPayments)}${plannedSchedule.kmhInterest > 0 ? ` • KMH ${formatCurrency(plannedSchedule.kmhInterest)}` : ''}`
              : `${monthLabelFull} banka & kart ödemeleri`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('subscriptions')}
          className="text-left rounded-3xl p-4 border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 to-teal-500/5 hover:border-emerald-500/45 transition-all"
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Aylık Abonelik & Fatura
            </p>
            <Repeat className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(viewBillsAndSubs)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {plannedSchedule
              ? `Abonelik ${formatCurrency(plannedSchedule.subscriptions)} • Fatura ${formatCurrency(plannedSchedule.fixedExpenses)}`
              : `${activeSubCount} aktif abonelik & fatura`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('calendar', monthOffset)}
          className="text-left rounded-3xl p-4 border border-sky-500/25 bg-gradient-to-br from-sky-500/12 to-indigo-500/5 hover:border-sky-500/45 transition-all"
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
              {monthLabelFull} Takvimi
            </p>
            <ChevronRight className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {calendarItemCount} Kalem
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Gün gün ödeme takviminde incele
          </p>
        </button>
      </div>

      {/* Selected Month Donut Chart + Bank Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Donut Spending Ring */}
        <section className="glass-card lg:col-span-6 rounded-3xl p-5 flex items-center gap-5">
          <div className="relative h-28 w-28 shrink-0">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeWidth="11"
              />
              {segments.map((seg) => {
                const segLen = (seg.value / outflowTotal) * circumference;
                const dashArray = `${Math.max(2, segLen - 2)} ${circumference}`;
                const dashOffset = -runningOffset;
                runningOffset += segLen;
                return (
                  <circle
                    key={seg.label}
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="11"
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Aylık Çıkış
              </span>
              <span className="text-xs font-extrabold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(viewOutflow)}
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {monthLabelFull} Dağılımı
            </h2>
            {segments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bu ay için gider kaydı yok.
              </p>
            ) : (
              segments.map((seg) => {
                const pct = Math.round((seg.value / outflowTotal) * 100);
                return (
                  <div key={seg.label} className="flex items-center justify-between text-xs gap-2">
                    <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 truncate">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="truncate">{seg.label}</span>
                    </span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                      {formatCurrency(seg.value)}{' '}
                      <span className="text-[10px] font-medium text-slate-400">%{pct}</span>
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Bank-Based Monthly Outflow */}
        <section className="glass-card lg:col-span-6 rounded-3xl p-5">
          <div className="flex items-center justify-between mb-3.5">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Banka Bazlı Aylık Çıkış
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('calendar', monthOffset)}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Takvimde Gör
            </button>
          </div>

          {bankBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-5 text-center">
              Bu ay için banka çıkışı kaydı yok.
            </p>
          ) : (
            <div className="space-y-1.5">
              {bankBreakdown.slice(0, 5).map((row) => {
                const pct = Math.max(4, Math.round((row.amount / outflowTotal) * 100));
                return (
                  <button
                    key={row.bank}
                    type="button"
                    onClick={() => onOpenBankInCalendar(row.bank, selectedMonthKey)}
                    className="w-full text-left space-y-1 rounded-xl px-2 py-1.5 -mx-2 hover:bg-slate-100/90 dark:hover:bg-white/[0.05] active:scale-[0.99] transition-all group"
                  >
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-slate-700 dark:text-slate-200 truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        🏦 {row.bank}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                        {formatCurrency(row.amount)}
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-emerald-500 transition-colors" />
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500/80"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Selected Month Subscriptions & Transactions / Planned Items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {monthLabelFull} Abonelikleri
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('subscriptions')}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Tümü
            </button>
          </div>

          {monthSubs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              Bu ay için aktif abonelik yok.
            </p>
          ) : (
            <div className="space-y-2.5">
              {monthSubs.map((sub) => {
                const days = daysUntilBillingDay(sub.billingDay);
                const monthlyTry = subscriptionMonthlyTRY(sub, state.settings.rates);
                return (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-slate-100/70 dark:bg-white/[0.04] px-3.5 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white text-sm font-bold shadow-sm"
                        style={{ backgroundColor: sub.color }}
                      >
                        {sub.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {sub.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {sub.bankName ? `🏦 ${sub.bankName} • ` : ''}
                          {cycleLabel(sub.cycle)} •{' '}
                          {monthOffset === 0 ? (
                            <span className={days <= 3 ? 'text-amber-500 font-semibold' : ''}>
                              {days === 0 ? 'Bugün' : `${days} gün sonra`}
                            </span>
                          ) : (
                            `Ayın ${sub.billingDay}. günü`
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {formatCurrency(monthlyTry)}/ay
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {isPlanned ? `${monthLabelFull} Planlanan Ödemeler` : `${monthLabelFull} İşlemleri`}
            </h2>
            <button
              type="button"
              onClick={() =>
                isPlanned ? onNavigate('calendar', monthOffset) : onNavigate('transactions')
              }
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Tümü
            </button>
          </div>

          {plannedSchedule ? (
            plannedSchedule.items.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                Bu ay için planlanan ödeme yok.
              </p>
            ) : (
              <div className="space-y-2.5">
                {plannedSchedule.items.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-slate-100/70 dark:bg-white/[0.04] px-3.5 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-800 text-xs font-extrabold text-amber-600 dark:text-amber-400 shadow-sm">
                        {item.day}
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold truncate ${
                            item.status === 'paid'
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.bankName ? `🏦 ${item.bankName} • ` : ''}
                          {item.badge}
                        </p>
                      </div>
                    </div>
                    <p
                      className={`text-sm font-bold tabular-nums shrink-0 ${
                        item.status === 'paid'
                          ? 'text-emerald-600 dark:text-emerald-400 line-through opacity-75'
                          : item.status === 'unpaid'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      -{formatCurrency(item.amount)}
                    </p>
                  </div>
                ))}
              </div>
            )
          ) : monthTransactions.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              {monthLabelFull} için işlem kaydı yok.
            </p>
          ) : (
            <div className="space-y-2.5">
              {monthTransactions.slice(0, 6).map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-slate-100/70 dark:bg-white/[0.04] px-3.5 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-800 text-base shadow-sm">
                      {getCategoryEmoji(tx.category, state.settings.customCategories)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {tx.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {tx.bankName ? `🏦 ${tx.bankName} • ` : ''}
                        {tx.category} •{' '}
                        {getTransactionFrequency(tx) !== 'once'
                          ? frequencyLabel(getTransactionFrequency(tx))
                          : tx.date}
                      </p>
                    </div>
                  </div>
                  <p
                    className={`text-sm font-bold tabular-nums shrink-0 ${
                      tx.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amount)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* UX #1: Right-Thumb 1-Tap Quick-Add FAB */}
      <button
        type="button"
        onClick={onQuickAddTransaction}
        aria-label="Hızlı işlem ekle"
        title="Hızlı İşlem Ekle"
        className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-6 md:right-6 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 shadow-xl shadow-emerald-500/35 border border-emerald-300/40 transition-all"
      >
        <Plus className="h-6 w-6 stroke-[2.5]" />
      </button>
    </div>
  );
};
