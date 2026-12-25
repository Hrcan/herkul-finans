import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CreditCard,
  Repeat,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { FinanceState } from '../types/finance';
import {
  cycleLabel,
  daysUntilBillingDay,
  formatCurrency,
  getCurrentMonthKey,
  getMonthlySummary,
  subscriptionMonthlyTRY,
  subscriptionYearlyTRY,
} from '../utils/finance';

interface DashboardTabProps {
  state: FinanceState;
  onNavigate: (tab: 'transactions' | 'subscriptions' | 'installments') => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({ state, onNavigate }) => {
  const monthKey = getCurrentMonthKey();
  const summary = getMonthlySummary(state, monthKey);
  const isPositive = summary.netBalance >= 0;

  const upcomingSubs = [...state.subscriptions]
    .filter((s) => s.active)
    .sort((a, b) => daysUntilBillingDay(a.billingDay) - daysUntilBillingDay(b.billingDay))
    .slice(0, 4);

  const recentTxs = [...state.transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  return (
    <div className="space-y-5">
      {/* Hero Net Balance Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 p-6 text-white shadow-xl shadow-slate-950/20 border border-slate-800/80">
        <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Aylık Net Nakit Akışı
            </p>
            <p
              className={`mt-2 text-3xl sm:text-4xl font-bold tracking-tight tabular-nums ${
                isPositive ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {isPositive ? '+' : ''}
              {formatCurrency(summary.netBalance)}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">
              {isPositive
                ? 'Bu ay gelirlerin tüm gider, abonelik ve taksitlerini karşılıyor.'
                : 'Dikkat: Bu ayki toplam çıkışların gelirini aşıyor.'}
            </p>
          </div>
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
              isPositive ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
            }`}
          >
            {isPositive ? <TrendingUp className="h-6 w-6" /> : <TrendingDown className="h-6 w-6" />}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <ArrowDownLeft className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Aylık Gelir</p>
              <p className="text-sm sm:text-base font-semibold tabular-nums text-white">
                {formatCurrency(summary.income)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <ArrowUpRight className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Toplam Çıkış</p>
              <p className="text-sm sm:text-base font-semibold tabular-nums text-white">
                {formatCurrency(summary.totalOutflow)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Quick KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('subscriptions')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900/90 p-4 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-500/50 transition-colors shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Yıllık Abonelik Yükü
            </span>
            <Repeat className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(summary.subscriptionsYearly)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Aylık ort. {formatCurrency(summary.subscriptionsMonthly)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('installments')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900/90 p-4 border border-slate-200/80 dark:border-slate-800 hover:border-amber-500/50 transition-colors shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Kalan Taksit Borcu
            </span>
            <CreditCard className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(summary.installmentsRemainingDebt)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Bu ay {formatCurrency(summary.installmentsMonthly)} taksit
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('transactions')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900/90 p-4 border border-slate-200/80 dark:border-slate-800 hover:border-sky-500/50 transition-colors shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tahmini Yıllık Harcama
            </span>
            <Wallet className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(summary.directExpenses * 12 + summary.subscriptionsYearly + summary.installmentsRemainingDebt)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Gider + Abonelik + Kalan Taksit
          </p>
        </button>
      </section>

      {/* Two-column details on tablet/desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Upcoming Subscriptions */}
        <section className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Yaklaşan Abonelikler
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('subscriptions')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Tümü
            </button>
          </div>

          {upcomingSubs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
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
                    className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: sub.color }}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {sub.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {cycleLabel(sub.cycle)} • {days === 0 ? 'Bugün' : `${days} gün sonra`}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatCurrency(monthlyTry)}/ay
                      </p>
                      <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        {formatCurrency(yearlyTry)}/yıl
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Transactions */}
        <section className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Son Gelir & Giderler
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Tümü
            </button>
          </div>

          {recentTxs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Henüz işlem eklenmedi.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentTxs.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {tx.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tx.category} • {tx.recurring ? 'Her ay' : tx.date}
                    </p>
                  </div>
                  <p
                    className={`text-sm font-semibold tabular-nums shrink-0 ${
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
