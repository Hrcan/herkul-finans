import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  History,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { FinanceState } from '../types/finance';
import { formatCurrency, generatePastHistory, getCategoryEmoji } from '../utils/finance';

interface PastHistoryViewProps {
  state: FinanceState;
}

function shortTRY(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}B`;
  return `${sign}${Math.round(abs)}`;
}

export const PastHistoryView: React.FC<PastHistoryViewProps> = ({ state }) => {
  const history = useMemo(() => generatePastHistory(state, 12), [state]);
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);

  const maxBar = useMemo(
    () => Math.max(1, ...history.months.map((m) => Math.max(m.income, m.expense))),
    [history.months]
  );

  const isPositiveNet = history.totalNet >= 0;

  return (
    <div className="space-y-5">
      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Son 12 Ay Gelir (Maaş + Kredi)
            </span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
            +{formatCurrency(history.totalIncome)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Aylık ort: {formatCurrency(history.avgMonthlyIncome)}
          </p>
        </div>

        <div className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Son 12 Ay Toplam Çıkış
            </span>
            <ArrowUpRight className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
            -{formatCurrency(history.totalExpense)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Aylık ort: {formatCurrency(history.avgMonthlyExpense)}
          </p>
        </div>

        <div
          className={`rounded-3xl p-5 border shadow-sm ${
            isPositiveNet
              ? 'bg-gradient-to-br from-emerald-500/15 to-teal-500/5 border-emerald-500/30'
              : 'bg-gradient-to-br from-rose-500/15 to-orange-500/5 border-rose-500/30'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Son 12 Ay Net Fark
            </span>
            {isPositiveNet ? (
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            ) : (
              <TrendingDown className="h-4 w-4 text-rose-500" />
            )}
          </div>
          <p
            className={`mt-2 text-2xl font-extrabold tabular-nums ${
              isPositiveNet
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {isPositiveNet ? '+' : ''}
            {formatCurrency(history.totalNet)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Hesaplar arası transferler hariç gerçek akış
          </p>
        </div>
      </div>

      {/* 12-Month Grouped Bar Chart (Gelir vs Gider) */}
      <section className="glass-card rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-emerald-500" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Son 12 Ay Gelir / Çıkış Karşılaştırması
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Yeşil: Maaş & Kredi Geliri • Kırmızı: Tüm Banka Çıkışları
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-1.5 items-end h-44 pt-4">
          {history.months.map((m) => {
            const incH = Math.max(m.income > 0 ? 6 : 0, Math.round((m.income / maxBar) * 100));
            const expH = Math.max(m.expense > 0 ? 6 : 0, Math.round((m.expense / maxBar) * 100));
            const isSel = expandedMonth === m.monthKey;
            return (
              <button
                key={m.monthKey}
                type="button"
                onClick={() => setExpandedMonth(isSel ? null : m.monthKey)}
                className="flex flex-col items-center h-full justify-end group"
                title={`${m.label}: Gelir ${shortTRY(m.income)} / Gider ${shortTRY(m.expense)}`}
              >
                <div className="flex items-end gap-0.5 w-full justify-center h-32">
                  <div
                    className="w-2 sm:w-3 rounded-t-md bg-emerald-500/85 group-hover:bg-emerald-400 transition-all"
                    style={{ height: `${incH}%` }}
                  />
                  <div
                    className="w-2 sm:w-3 rounded-t-md bg-rose-500/85 group-hover:bg-rose-400 transition-all"
                    style={{ height: `${expH}%` }}
                  />
                </div>
                <span
                  className={`mt-1.5 text-[9px] sm:text-[10px] font-bold truncate ${
                    isSel ? 'text-emerald-500' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {m.label.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Month-by-Month Expandable Ledger */}
      <section className="glass-card rounded-3xl p-5">
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Ay Ay Gerçekleşen Hareketler
          </h2>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Detay için aya dokun
          </span>
        </div>

        <div className="space-y-2">
          {[...history.months].reverse().map((m) => {
            const isOpen = expandedMonth === m.monthKey;
            return (
              <div
                key={m.monthKey}
                className="rounded-2xl bg-slate-100/70 dark:bg-white/[0.04] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedMonth(isOpen ? null : m.monthKey)}
                  className="w-full px-3.5 py-3 text-left transition-colors hover:bg-slate-200/40 dark:hover:bg-white/[0.03]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                      )}
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {m.label}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        ({m.txCount} işlem)
                      </span>
                    </div>
                    <span
                      className={`text-sm font-extrabold tabular-nums ${
                        m.net >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {m.net >= 0 ? '+' : ''}
                      {formatCurrency(m.net)}
                    </span>
                  </div>

                  <div className="mt-1.5 pl-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] tabular-nums">
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      Gelen: +{formatCurrency(m.income)}
                    </span>
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                      Giden: -{formatCurrency(m.expense)}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-200/70 dark:border-white/[0.06] px-4 py-3 space-y-2 bg-white/50 dark:bg-black/20">
                    {m.topCategories.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Bu ayda gider kaydı bulunmuyor.
                      </p>
                    ) : (
                      <>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          En Yüksek Gider Kategorileri
                        </p>
                        {m.topCategories.map((c) => (
                          <div
                            key={c.category}
                            className="flex items-center justify-between text-xs gap-2"
                          >
                            <span className="text-slate-700 dark:text-slate-200 truncate">
                              {getCategoryEmoji(c.category, state.settings.customCategories)}{' '}
                              {c.category}
                            </span>
                            <span className="font-bold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                              -{formatCurrency(c.amount)}
                            </span>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
