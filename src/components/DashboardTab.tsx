import React, { useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  CreditCard,
  LineChart,
  Repeat,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { FinanceState } from '../types/finance';
import {
  cycleLabel,
  daysUntilBillingDay,
  formatCurrency,
  frequencyLabel,
  generateForecast,
  getCategoryEmoji,
  getCurrentMonthKey,
  getMonthlySummary,
  getTransactionFrequency,
  subscriptionMonthlyTRY,
  subscriptionYearlyTRY,
  totalReceivablesOpenTRY,
} from '../utils/finance';
import { hasSampleRecords } from '../utils/storage';
import { PaymentCalendar } from './PaymentCalendar';

interface DashboardTabProps {
  state: FinanceState;
  onNavigate: (tab: 'forecast' | 'transactions' | 'subscriptions' | 'installments') => void;
  onClearSampleData: () => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  state,
  onNavigate,
  onClearSampleData,
}) => {
  const monthKey = getCurrentMonthKey();
  const summary = useMemo(() => getMonthlySummary(state, monthKey), [state, monthKey]);
  const forecast12 = useMemo(() => generateForecast(state, 12), [state]);
  const isPositive = summary.netBalance >= 0;

  const hasSampleData = hasSampleRecords(state);

  const openReceivables = useMemo(() => totalReceivablesOpenTRY(state), [state]);
  const cashBalance = state.cashBalance ?? 0;
  const nextMonthForecast = forecast12.months[0];
  const upcomingOneTimeCC = useMemo(
    () =>
      state.transactions
        .filter(
          (t) =>
            t.type === 'expense' &&
            t.category === 'Kredi Kartı / Yapılandırma' &&
            getTransactionFrequency(t) === 'once' &&
            t.date.slice(0, 7) > monthKey
        )
        .reduce((s, t) => s + t.amount, 0),
    [state.transactions, monthKey]
  );
  const grandTotalDebt = summary.installmentsRemainingDebt + upcomingOneTimeCC;

  const savingsRate =
    summary.income > 0 ? Math.round((summary.netBalance / summary.income) * 100) : 0;

  // Cashflow bar segments relative to max(income, totalOutflow)
  const barDenom = Math.max(1, summary.income, summary.totalOutflow);
  const fixedPct = summary.hasActualRecordedStatement
    ? Math.round((summary.actualMonthBillsAndSubs / barDenom) * 100)
    : Math.round((summary.recurringExpenses / barDenom) * 100);
  const oneTimePct = summary.hasActualRecordedStatement
    ? Math.round((summary.actualMonthTransfers / barDenom) * 100)
    : Math.round((summary.oneTimeExpenses / barDenom) * 100);
  const instPct = summary.hasActualRecordedStatement
    ? Math.round((summary.actualMonthLoanAndCC / barDenom) * 100)
    : Math.round((summary.installmentsMonthly / barDenom) * 100);
  const subsPct = summary.hasActualRecordedStatement
    ? Math.round((summary.actualMonthOther / barDenom) * 100)
    : Math.round((summary.subscriptionsMonthly / barDenom) * 100);

  // Donut Ring SVG data for monthly outflow breakdown
  const outflowTotal = Math.max(1, summary.totalOutflow);
  const segments = (
    summary.hasActualRecordedStatement
      ? [
          { label: 'Kredi, KK & KMH', value: summary.actualMonthLoanAndCC, color: '#F59E0B' },
          { label: 'Transfer / EFT', value: summary.actualMonthTransfers, color: '#A855F7' },
          { label: 'Harcama & POS', value: summary.actualMonthOther, color: '#10B981' },
          { label: 'Faturalar & Bağış', value: summary.actualMonthBillsAndSubs, color: '#38BDF8' },
        ]
      : [
          { label: 'Sabit Gider', value: summary.recurringExpenses, color: '#38BDF8' },
          { label: 'Tek Seferlik (Bu Ay)', value: summary.oneTimeExpenses, color: '#A855F7' },
          { label: 'Kredi & Taksit', value: summary.installmentsMonthly, color: '#F59E0B' },
          { label: 'Abonelik', value: summary.subscriptionsMonthly, color: '#10B981' },
        ]
  ).filter((s) => s.value > 0);

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  const upcomingSubs = [...state.subscriptions]
    .filter((s) => s.active)
    .sort((a, b) => daysUntilBillingDay(a.billingDay) - daysUntilBillingDay(b.billingDay))
    .slice(0, 4);

  const recentTxs = [...state.transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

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

      {/* Premium Metal Hero Kasa Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#0E1E2D] to-[#063A2E] p-6 text-white shadow-2xl shadow-slate-950/30 border border-white/10">
        <div className="absolute -right-14 -top-14 h-52 w-52 rounded-full bg-emerald-400/20 blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-20 h-44 w-44 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />

        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 backdrop-blur-sm">
              {isPositive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5 text-rose-400" />}
              <span>
                {summary.income > 0
                  ? isPositive
                    ? `%${savingsRate} Tasarruf Oranı`
                    : `%${Math.abs(savingsRate)} Bütçe Açığı`
                  : 'Bu Ayki Net Nakit Akışı'}
              </span>
            </div>

            <p
              className={`mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums ${
                isPositive ? 'text-white' : 'text-rose-300'
              }`}
            >
              {isPositive ? '+' : ''}
              {formatCurrency(summary.netBalance)}
            </p>
            <p className="mt-1 text-xs text-slate-300/80">
              {summary.hasActualRecordedStatement ? (
                <>
                  Bu ay hesaba giren tüm paralar ve tüm çıkışların gerçek net farkı.
                </>
              ) : summary.oneTimeExpenses > 0 && summary.recurringIncome > 0 ? (
                <>
                  Düzenli aylık net:{' '}
                  <strong
                    className={
                      summary.recurringNetBalance >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }
                  >
                    {summary.recurringNetBalance >= 0 ? '+' : ''}
                    {formatCurrency(summary.recurringNetBalance)}
                  </strong>{' '}
                  • Bu ay {formatCurrency(summary.oneTimeExpenses)} tek seferlik harcama dahil.
                </>
              ) : summary.oneTimeExpenses > 0 ? (
                <>
                  Bu ay {formatCurrency(summary.oneTimeExpenses)} tek seferlik harcama/transfer +{' '}
                  {formatCurrency(summary.installmentsMonthly + summary.subscriptionsMonthly)} kredi &
                  abonelik dahil.
                </>
              ) : isPositive ? (
                'Tüm gider, abonelik ve kredi taksitlerinden sonra bu ay kalan net tutar.'
              ) : (
                'Bu ayki toplam çıkışlar gelirini aşıyor — Öngörü sekmesini kontrol et.'
              )}
            </p>
          </div>
        </div>

        {/* Income vs Outflow Visual Ratio Bar */}
        <div className="relative mt-5">
          <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden flex gap-0.5">
            {fixedPct > 0 && (
              <div
                className="h-full bg-sky-400 transition-all duration-500"
                style={{ width: `${Math.min(100, fixedPct)}%` }}
              />
            )}
            {oneTimePct > 0 && (
              <div
                className="h-full bg-purple-400 transition-all duration-500"
                style={{ width: `${Math.min(100, oneTimePct)}%` }}
              />
            )}
            {instPct > 0 && (
              <div
                className="h-full bg-amber-400 transition-all duration-500"
                style={{ width: `${Math.min(100, instPct)}%` }}
              />
            )}
            {subsPct > 0 && (
              <div
                className="h-full bg-emerald-400 transition-all duration-500"
                style={{ width: `${Math.min(100, subsPct)}%` }}
              />
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300/85">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              {summary.hasActualRecordedStatement ? 'Faturalar' : 'Sabit Gider'}
            </span>
            {(summary.oneTimeExpenses > 0 || summary.actualMonthTransfers > 0) && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-purple-400" />
                {summary.hasActualRecordedStatement ? 'Transfer / EFT' : 'Tek Seferlik'}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              {summary.hasActualRecordedStatement ? 'Kredi, KK & KMH' : 'Kredi & Taksit'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {summary.hasActualRecordedStatement ? 'Harcama & POS' : 'Abonelik'}
            </span>
          </div>
        </div>

        {/* Income & Outflow Bottom Row */}
        <div className="relative mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300">
              <ArrowDownLeft className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-slate-300/80">Bu Ay Toplam Giriş</p>
              <p className="text-base font-bold tabular-nums text-white">
                {formatCurrency(summary.income)}
              </p>
              {summary.salaryIncome > 0 && summary.otherIncome > 0 && (
                <p className="text-[10px] text-emerald-200/80 tabular-nums truncate">
                  Maaş: {formatCurrency(summary.salaryIncome)} • Diğer: {formatCurrency(summary.otherIncome)}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-400/15 text-rose-300">
              <ArrowUpRight className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-slate-300/80">Bu Ay Toplam Çıkış</p>
              <p className="text-base font-bold tabular-nums text-white">
                {formatCurrency(summary.totalOutflow)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Clear 3-Card Net Position Strip: Total Debt | Cash & Receivables | Next Month Payment */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('installments')}
          className="text-left rounded-3xl p-4 border border-rose-500/25 bg-gradient-to-br from-rose-500/10 to-amber-500/5 hover:border-rose-500/45 transition-all"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-300">
            Toplam Borcun
          </p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(grandTotalDebt)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Kredi + KK Yapılandırma + KMH
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('installments')}
          className="text-left rounded-3xl p-4 border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 to-teal-500/5 hover:border-emerald-500/45 transition-all"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">
            Nakit & Alacakların
          </p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            +{formatCurrency(cashBalance + openReceivables)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Banka: {formatCurrency(cashBalance)} • Alacak: {formatCurrency(openReceivables)}
          </p>
        </button>

        {nextMonthForecast && (
          <button
            type="button"
            onClick={() => onNavigate('forecast')}
            className="text-left rounded-3xl p-4 border border-amber-500/30 bg-gradient-to-br from-amber-500/15 to-orange-500/5 hover:border-amber-500/50 transition-all"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                {nextMonthForecast.label} Ödemen
              </p>
              <ChevronRight className="h-3.5 w-3.5 text-amber-500" />
            </div>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(nextMonthForecast.totalOutflow)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {nextMonthForecast.items.length} kalem — kalem kalem görmek için tıkla
            </p>
          </button>
        )}
      </div>

      {/* Donut Chart + 3 Key KPI Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Donut Spending Ring */}
        <section className="glass-card lg:col-span-5 rounded-3xl p-5 flex items-center gap-5">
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
                Bu Ay Çıkış
              </span>
              <span className="text-xs font-extrabold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(summary.totalOutflow)}
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Bu Ay Çıkış Dağılımı
            </h2>
            {segments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">Henüz gider kaydı yok.</p>
            ) : (
              segments.map((seg) => (
                <div key={seg.label} className="flex items-center justify-between text-xs gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 truncate">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    {seg.label}
                  </span>
                  <span className="font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                    {formatCurrency(seg.value)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* 3 Actionable KPI Cards */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate('subscriptions')}
            className="glass-card text-left rounded-3xl p-4 hover:border-emerald-500/40 transition-all group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
                <Repeat className="h-4 w-4" />
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
            </div>
            <div className="mt-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Yıllık Abonelik
              </p>
              <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(summary.subscriptionsYearly)}
              </p>
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                {formatCurrency(summary.subscriptionsMonthly)}/ay
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('installments')}
            className="glass-card text-left rounded-3xl p-4 hover:border-amber-500/40 transition-all group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
                <CreditCard className="h-4 w-4" />
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
            </div>
            <div className="mt-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Kalan Kredi & Taksit
              </p>
              <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(summary.installmentsRemainingDebt)}
              </p>
              <p className="text-[11px] text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
                Bu ay {formatCurrency(summary.installmentsMonthly)}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('forecast')}
            className="glass-card text-left rounded-3xl p-4 hover:border-sky-500/40 transition-all group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500">
                <LineChart className="h-4 w-4" />
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
            </div>
            {forecast12.totalAnnualIncome === 0 ? (
              <div className="mt-3">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  12 Ay Ort. Sabit Yük
                </p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                  {formatCurrency(
                    forecast12.months.length > 0
                      ? forecast12.totalAnnualSpending / forecast12.months.length
                      : 0
                  )}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  Yıllık toplam: {formatCurrency(forecast12.totalAnnualSpending)}
                </p>
              </div>
            ) : (
              <div className="mt-3">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  12 Ay Ort. {forecast12.avgMonthlyNet >= 0 ? 'Birikim' : 'Açık'}
                </p>
                <p
                  className={`mt-0.5 text-lg font-extrabold tabular-nums ${
                    forecast12.avgMonthlyNet >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {forecast12.avgMonthlyNet >= 0 ? '+' : ''}
                  {formatCurrency(forecast12.avgMonthlyNet)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  Yıl sonu: {formatCurrency(forecast12.totalPeriodNet)}
                </p>
              </div>
            )}
          </button>
        </div>
      </div>

      {/* Monthly Payment Calendar */}
      <PaymentCalendar state={state} />

      {/* Upcoming Subscriptions & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Yaklaşan Abonelikler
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

          {upcomingSubs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              Henüz aktif abonelik eklenmedi.
            </p>
          ) : (
            <div className="space-y-2.5">
              {upcomingSubs.map((sub) => {
                const days = daysUntilBillingDay(sub.billingDay);
                const monthlyTry = subscriptionMonthlyTRY(sub, state.settings.rates);
                const yearlyTry = subscriptionYearlyTRY(sub, state.settings.rates);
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
                          <span className={days <= 3 ? 'text-amber-500 font-semibold' : ''}>
                            {days === 0 ? 'Bugün' : `${days} gün sonra`}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {formatCurrency(monthlyTry)}/ay
                      </p>
                      <p className="text-[11px] tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(yearlyTry)}/yıl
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
              Son Gelir & Giderler
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Tümü
            </button>
          </div>

          {recentTxs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              Henüz işlem eklenmedi.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentTxs.map((tx) => (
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
    </div>
  );
};
