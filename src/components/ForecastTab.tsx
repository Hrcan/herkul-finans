import React, { useMemo, useState } from 'react';
import {
  CalendarRange,
  PieChart,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { FinanceState } from '../types/finance';
import {
  formatCurrency,
  generateForecast,
  getAnnualCategoryBreakdown,
  subscriptionYearlyTRY,
} from '../utils/finance';

interface ForecastTabProps {
  state: FinanceState;
}

export const ForecastTab: React.FC<ForecastTabProps> = ({ state }) => {
  const [horizon, setHorizon] = useState<3 | 6 | 12>(12);
  const [extraIncome, setExtraIncome] = useState(0);
  const [extraExpense, setExtraExpense] = useState(0);

  const forecast = useMemo(
    () => generateForecast(state, horizon, extraIncome, extraExpense),
    [state, horizon, extraIncome, extraExpense]
  );

  const categories = useMemo(() => getAnnualCategoryBreakdown(state), [state]);

  const topSubs = useMemo(
    () =>
      [...state.subscriptions]
        .filter((s) => s.active)
        .map((s) => ({
          ...s,
          yearlyTry: subscriptionYearlyTRY(s, state.settings.rates),
        }))
        .sort((a, b) => b.yearlyTry - a.yearlyTry)
        .slice(0, 5),
    [state.subscriptions, state.settings.rates]
  );

  const isSaving = forecast.avgMonthlyNet >= 0;
  const subSharePct =
    forecast.totalAnnualSpending > 0
      ? Math.round((forecast.annualSubscriptions / forecast.totalAnnualSpending) * 100)
      : 0;

  // SVG Chart geometry
  const chartW = 640;
  const chartH = 210;
  const padX = 28;
  const padY = 22;
  const values = forecast.months.map((m) => m.cumulative);
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(0, ...values);
  const range = Math.max(1, maxVal - minVal);

  const toX = (idx: number) =>
    forecast.months.length <= 1
      ? chartW / 2
      : padX + (idx / (forecast.months.length - 1)) * (chartW - padX * 2);
  const toY = (val: number) =>
    padY + ((maxVal - val) / range) * (chartH - padY * 2);

  const zeroY = toY(0);
  const linePoints = forecast.months.map((m, i) => `${toX(i)},${toY(m.cumulative)}`).join(' ');
  const areaPath =
    forecast.months.length > 0
      ? `M ${toX(0)},${zeroY} L ${forecast.months
          .map((m, i) => `${toX(i)},${toY(m.cumulative)}`)
          .join(' L ')} L ${toX(forecast.months.length - 1)},${zeroY} Z`
      : '';

  return (
    <div className="space-y-5">
      {/* Header & Horizon Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Gelecek Öngörüsü & Yıllık Analiz
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Aylık ortalama birikim veya borç tahmini ve yıllık harcama röntgeni
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/80 dark:bg-slate-800 p-1">
          {([3, 6, 12] as const).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setHorizon(h)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                horizon === h
                  ? 'bg-white dark:bg-emerald-500 text-slate-900 dark:text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {h} Ay
            </button>
          ))}
        </div>
      </div>

      {/* Key Forecast KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div
          className={`rounded-2xl p-5 border shadow-sm ${
            isSaving
              ? 'bg-emerald-500/10 border-emerald-500/30'
              : 'bg-rose-500/10 border-rose-500/30'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Aylık Ort. {isSaving ? 'Birikim' : 'Açık / Borç'}
            </span>
            {isSaving ? (
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            ) : (
              <TrendingDown className="h-4 w-4 text-rose-500" />
            )}
          </div>
          <p
            className={`mt-2 text-2xl sm:text-3xl font-bold tabular-nums ${
              isSaving ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {isSaving ? '+' : ''}
            {formatCurrency(forecast.avgMonthlyNet)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Önümüzdeki {horizon} ayın ortalaması
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {horizon} Ay Sonu Toplam
            </span>
            <Sparkles className="h-4 w-4 text-emerald-500" />
          </div>
          <p
            className={`mt-2 text-2xl sm:text-3xl font-bold tabular-nums ${
              forecast.totalPeriodNet >= 0
                ? 'text-slate-900 dark:text-white'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {forecast.totalPeriodNet >= 0 ? '+' : ''}
            {formatCurrency(forecast.totalPeriodNet)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {forecast.totalPeriodNet >= 0 ? 'Tahmini toplam birikim' : 'Tahmini toplam borç artışı'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {horizon} Aylık Toplam Harcama
            </span>
            <CalendarRange className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(forecast.totalAnnualSpending)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Abonelik payı: <span className="font-semibold text-emerald-500">%{subSharePct}</span>
          </p>
        </div>
      </div>

      {/* Cumulative Forecast SVG Area Chart */}
      <section className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Kümülatif Birikim / Borç Projeksiyonu ({horizon} Ay)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Taksitlerin bittiği aylarda aylık nakit akışın otomatik olarak iyileşir
            </p>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} ${chartH + 26}`}
            className="w-full h-52 min-w-[320px]"
            role="img"
            aria-label="Kümülatif birikim ve borç grafiği"
          >
            <defs>
              <linearGradient id="forecastGradPos" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
              </linearGradient>
              <linearGradient id="forecastGradNeg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Zero baseline */}
            <line
              x1={padX}
              y1={zeroY}
              x2={chartW - padX}
              y2={zeroY}
              stroke="currentColor"
              className="text-slate-300 dark:text-slate-700"
              strokeDasharray="4 4"
              strokeWidth="1.5"
            />

            {/* Area */}
            <path
              d={areaPath}
              fill={forecast.totalPeriodNet >= 0 ? 'url(#forecastGradPos)' : 'url(#forecastGradNeg)'}
            />

            {/* Line */}
            <polyline
              fill="none"
              stroke={forecast.totalPeriodNet >= 0 ? '#10B981' : '#F43F5E'}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={linePoints}
            />

            {/* Points & X-axis labels */}
            {forecast.months.map((m, i) => {
              const cx = toX(i);
              const cy = toY(m.cumulative);
              const showLabel = horizon <= 6 || i % 2 === 0 || i === forecast.months.length - 1;
              return (
                <g key={m.label}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={m.finishingInstallments.length > 0 ? 5.5 : 3.5}
                    fill={m.cumulative >= 0 ? '#10B981' : '#F43F5E'}
                    stroke="#0B1120"
                    strokeWidth="1.5"
                  />
                  {showLabel && (
                    <text
                      x={cx}
                      y={chartH + 16}
                      textAnchor="middle"
                      fontSize="11"
                      className="fill-slate-500 dark:fill-slate-400"
                    >
                      {m.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Installment completion milestones */}
        {forecast.months.some((m) => m.finishingInstallments.length > 0) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {forecast.months
              .filter((m) => m.finishingInstallments.length > 0)
              .map((m) => (
                <span
                  key={m.label}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                >
                  🎉 {m.label}: {m.finishingInstallments.join(', ')} bitiyor
                </span>
              ))}
          </div>
        )}
      </section>

      {/* What-If Simulator */}
      <section className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              &ldquo;Ne Olur?&rdquo; Simülatörü
            </h2>
          </div>
          {(extraIncome !== 0 || extraExpense !== 0) && (
            <button
              type="button"
              onClick={() => {
                setExtraIncome(0);
                setExtraExpense(0);
              }}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Sıfırla
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-slate-600 dark:text-slate-300">Aylık Ek Gelir / Tasarruf</span>
              <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                +{formatCurrency(extraIncome)}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="30000"
              step="500"
              value={extraIncome}
              onChange={(e) => setExtraIncome(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-slate-600 dark:text-slate-300">Yeni Aylık Gider / Abonelik</span>
              <span className="font-bold tabular-nums text-rose-600 dark:text-rose-400">
                +{formatCurrency(extraExpense)}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="30000"
              step="500"
              value={extraExpense}
              onChange={(e) => setExtraExpense(Number(e.target.value))}
              className="w-full accent-rose-500"
            />
          </div>
        </div>
      </section>

      {/* Annual Category Breakdown + Annual Subscriptions Ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <PieChart className="h-4 w-4 text-sky-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Yıllık Harcama Dağılımı
            </h2>
          </div>

          <div className="space-y-3">
            {categories.map((cat) => (
              <div key={cat.category}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {cat.category}
                  </span>
                  <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                    {formatCurrency(cat.annualAmount)}{' '}
                    <span className="text-slate-400 font-normal">(%{cat.percent})</span>
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(3, cat.percent)}%`, backgroundColor: cat.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Repeat className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                En Yüksek Yıllık Abonelikler
              </h2>
            </div>
            <span className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatCurrency(forecast.annualSubscriptions)}/yıl
            </span>
          </div>

          <div className="space-y-2.5">
            {topSubs.map((sub, idx) => (
              <div
                key={sub.id}
                className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-bold text-slate-400 w-4">{idx + 1}.</span>
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: sub.color }}
                  />
                  <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {sub.name}
                  </span>
                </div>
                <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                  {formatCurrency(sub.yearlyTry)}/yıl
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Month-by-Month Projection Table */}
      <section className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
          Ay Ay Nakit Akışı Tablosu
        </h2>
        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full text-left text-xs tabular-nums min-w-[500px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 font-semibold">Ay</th>
                <th className="py-2 font-semibold text-right">Gelir</th>
                <th className="py-2 font-semibold text-right">Gider + Abonelik</th>
                <th className="py-2 font-semibold text-right">Taksit</th>
                <th className="py-2 font-semibold text-right">Aylık Net</th>
                <th className="py-2 font-semibold text-right">Kümülatif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {forecast.months.map((m) => (
                <tr key={m.label}>
                  <td className="py-2.5 font-semibold text-slate-800 dark:text-slate-200">
                    {m.label}
                  </td>
                  <td className="py-2.5 text-right text-slate-600 dark:text-slate-300">
                    {formatCurrency(m.income)}
                  </td>
                  <td className="py-2.5 text-right text-slate-600 dark:text-slate-300">
                    {formatCurrency(m.fixedExpenses + m.subscriptions)}
                  </td>
                  <td className="py-2.5 text-right text-amber-600 dark:text-amber-400">
                    {formatCurrency(m.installments)}
                  </td>
                  <td
                    className={`py-2.5 text-right font-semibold ${
                      m.net >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {m.net >= 0 ? '+' : ''}
                    {formatCurrency(m.net)}
                  </td>
                  <td
                    className={`py-2.5 text-right font-bold ${
                      m.cumulative >= 0
                        ? 'text-slate-900 dark:text-white'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {m.cumulative >= 0 ? '+' : ''}
                    {formatCurrency(m.cumulative)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
