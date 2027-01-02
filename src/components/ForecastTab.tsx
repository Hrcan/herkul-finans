import React, { useMemo, useState } from 'react';
import {
  CalendarRange,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  PieChart,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { FinanceState, PaymentStatus } from '../types/finance';
import {
  formatCurrency,
  generateForecast,
  getAnnualCategoryBreakdown,
  subscriptionYearlyTRY,
} from '../utils/finance';
import { PastHistoryView } from './PastHistoryView';

interface ForecastTabProps {
  state: FinanceState;
  mode?: 'future' | 'past';
  onModeChange?: (mode: 'future' | 'past') => void;
  onSetPaymentStatus?: (statusKey: string, status: PaymentStatus | null) => void;
}

function shortTRY(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}B`;
  return `${sign}${Math.round(abs)}`;
}

export const ForecastTab: React.FC<ForecastTabProps> = ({
  state,
  mode: controlledMode,
  onModeChange,
  onSetPaymentStatus,
}) => {
  const [internalMode, setInternalMode] = useState<'future' | 'past'>('future');
  const mode = controlledMode ?? internalMode;
  const setMode = (next: 'future' | 'past') => {
    if (onModeChange) onModeChange(next);
    else setInternalMode(next);
  };
  const [horizon, setHorizon] = useState<3 | 6 | 12>(12);
  const [extraIncome, setExtraIncome] = useState(0);
  const [extraExpense, setExtraExpense] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);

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
      ? Math.round((forecast.totalPeriodSubscriptions / forecast.totalAnnualSpending) * 100)
      : 0;

  // SVG Chart geometry
  const chartW = 640;
  const chartH = 215;
  const padLeft = 48;
  const padRight = 22;
  const padY = 22;
  const values = forecast.months.map((m) => m.cumulative);
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(0, ...values);
  const range = Math.max(1, maxVal - minVal);

  const toX = (idx: number) =>
    forecast.months.length <= 1
      ? (padLeft + chartW - padRight) / 2
      : padLeft + (idx / (forecast.months.length - 1)) * (chartW - padLeft - padRight);
  const toY = (val: number) => padY + ((maxVal - val) / range) * (chartH - padY * 2);

  const zeroY = toY(0);
  const linePoints = forecast.months.map((m, i) => `${toX(i)},${toY(m.cumulative)}`).join(' ');
  const areaPath =
    forecast.months.length > 0
      ? `M ${toX(0)},${zeroY} L ${forecast.months
          .map((m, i) => `${toX(i)},${toY(m.cumulative)}`)
          .join(' L ')} L ${toX(forecast.months.length - 1)},${zeroY} Z`
      : '';

  const activeMonth =
    selectedIdx !== null && forecast.months[selectedIdx]
      ? forecast.months[selectedIdx]
      : forecast.months[forecast.months.length - 1];

  return (
    <div className="space-y-5">
      {/* Header & Future / Past Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {mode === 'future' ? 'Gelecek Öngörüsü' : 'Son 1 Yıl (Geçmiş)'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {mode === 'future'
              ? 'Aylık ortalama birikim veya borç tahmini & yıllık harcama röntgeni'
              : 'Hangi ay ne kadar maaş/kredi geldi, ne kadar harcama ve ödeme çıktı'}
          </p>
        </div>

        <div className="inline-flex rounded-2xl bg-slate-200/80 dark:bg-white/[0.06] p-1">
          <button
            type="button"
            onClick={() => setMode('future')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
              mode === 'future'
                ? 'bg-white dark:bg-emerald-500 text-slate-900 dark:text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Gelecek 12 Ay
          </button>
          <button
            type="button"
            onClick={() => setMode('past')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
              mode === 'past'
                ? 'bg-white dark:bg-emerald-500 text-slate-900 dark:text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Son 12 Ay
          </button>
        </div>
      </div>

      {mode === 'past' ? (
        <PastHistoryView state={state} />
      ) : (
        <>
          {/* Horizon Switch for Future Forecast */}
          <div className="flex items-center justify-end">
            <div className="inline-flex rounded-2xl bg-slate-200/80 dark:bg-white/[0.06] p-1">
              {([3, 6, 12] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    setHorizon(h);
                    setSelectedIdx(null);
                  }}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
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
      {(() => {
        const obligationOnly = forecast.totalAnnualIncome === 0;
        const avgObligation =
          forecast.months.length > 0 ? forecast.totalAnnualSpending / forecast.months.length : 0;
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div
              className={`rounded-3xl p-5 border shadow-sm ${
                obligationOnly
                  ? 'bg-gradient-to-br from-amber-500/15 to-orange-500/5 border-amber-500/30'
                  : isSaving
                  ? 'bg-gradient-to-br from-emerald-500/15 to-teal-500/5 border-emerald-500/30'
                  : 'bg-gradient-to-br from-rose-500/15 to-orange-500/5 border-rose-500/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {obligationOnly
                    ? 'Aylık Ort. Sabit Yükümlülük'
                    : `Aylık Ort. ${isSaving ? 'Birikim' : 'Açık / Borç'}`}
                </span>
                {obligationOnly ? (
                  <CalendarRange className="h-4 w-4 text-amber-500" />
                ) : isSaving ? (
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-rose-500" />
                )}
              </div>
              <p
                className={`mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums ${
                  obligationOnly
                    ? 'text-amber-600 dark:text-amber-400'
                    : isSaving
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {obligationOnly
                  ? formatCurrency(avgObligation)
                  : `${isSaving ? '+' : ''}${formatCurrency(forecast.avgMonthlyNet)}`}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {obligationOnly
                  ? 'Sadece kesin borç + abonelik (tahmini maaş yok)'
                  : `Önümüzdeki ${horizon} ayın ortalaması`}
              </p>
            </div>

            <div className="glass-card rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {obligationOnly ? `${horizon} Aylık Kesin Yükümlülük` : `${horizon} Ay Sonu Toplam`}
                </span>
                <Sparkles className="h-4 w-4 text-emerald-500" />
              </div>
              <p
                className={`mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums ${
                  obligationOnly
                    ? 'text-slate-900 dark:text-white'
                    : forecast.totalPeriodNet >= 0
                    ? 'text-slate-900 dark:text-white'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {obligationOnly
                  ? formatCurrency(forecast.totalAnnualSpending)
                  : `${forecast.totalPeriodNet >= 0 ? '+' : ''}${formatCurrency(forecast.totalPeriodNet)}`}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {obligationOnly
                  ? 'Maaş senaryosu için aşağıdaki "Ne Olur?"u kullan'
                  : forecast.totalPeriodNet >= 0
                  ? 'Tahmini toplam birikim'
                  : 'Tahmini toplam borç artışı'}
              </p>
            </div>

            <div className="glass-card rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {horizon} Aylık Abonelik Payı
                </span>
                <CalendarRange className="h-4 w-4 text-sky-500" />
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(forecast.totalPeriodSubscriptions)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Toplam yük içindeki pay: <span className="font-bold text-emerald-500">%{subSharePct}</span>
              </p>
            </div>
          </div>
        );
      })()}

      {/* Cumulative Forecast SVG Area Chart */}
      <section className="glass-card rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Kümülatif Birikim / Borç Grafiği
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Noktalara dokunarak ay bazlı detayı görebilirsin
            </p>
          </div>
          {activeMonth && (
            <div className="rounded-xl bg-slate-100 dark:bg-white/[0.06] px-3 py-1.5 text-xs tabular-nums">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {activeMonth.label}:
              </span>{' '}
              <span
                className={`font-extrabold ${
                  activeMonth.cumulative >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {activeMonth.cumulative >= 0 ? '+' : ''}
                {formatCurrency(activeMonth.cumulative)}
              </span>
            </div>
          )}
        </div>

        <div className="w-full">
          <svg
            viewBox={`0 0 ${chartW} ${chartH + 26}`}
            className="w-full h-52"
            role="img"
            aria-label="Kümülatif birikim ve borç grafiği"
          >
            <defs>
              <linearGradient id="forecastGradPos" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
              </linearGradient>
              <linearGradient id="forecastGradNeg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Y-axis subtle guides */}
            {[maxVal, (maxVal + minVal) / 2, minVal].map((v, idx) => (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={toY(v)}
                  x2={chartW - padRight}
                  y2={toY(v)}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-white/[0.07]"
                  strokeDasharray="3 4"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={toY(v) + 4}
                  textAnchor="end"
                  fontSize="10"
                  className="fill-slate-400 tabular-nums"
                >
                  {state.settings.privacyMode ? '••••' : shortTRY(v)}
                </text>
              </g>
            ))}

            {/* Zero baseline */}
            <line
              x1={padLeft}
              y1={zeroY}
              x2={chartW - padRight}
              y2={zeroY}
              stroke="currentColor"
              className="text-slate-400 dark:text-slate-600"
              strokeWidth="1.5"
            />

            {/* Area & Line */}
            <path
              d={areaPath}
              fill={forecast.totalPeriodNet >= 0 ? 'url(#forecastGradPos)' : 'url(#forecastGradNeg)'}
            />
            <polyline
              fill="none"
              stroke={forecast.totalPeriodNet >= 0 ? '#10B981' : '#F43F5E'}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={linePoints}
            />

            {/* Interactive Points */}
            {forecast.months.map((m, i) => {
              const cx = toX(i);
              const cy = toY(m.cumulative);
              const isSelected = selectedIdx === i;
              const isLast = i === forecast.months.length - 1;
              const isSecondLast = i === forecast.months.length - 2;
              const showLabel = horizon <= 6 || isLast || (i % 2 === 0 && !isSecondLast);
              return (
                <g
                  key={m.label}
                  onClick={() => setSelectedIdx(i)}
                  className="cursor-pointer"
                >
                  <circle cx={cx} cy={cy} r="14" fill="transparent" />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 6.5 : m.finishingInstallments.length > 0 ? 5.5 : 3.8}
                    fill={m.cumulative >= 0 ? '#10B981' : '#F43F5E'}
                    className="stroke-white dark:stroke-[#070B14]"
                    strokeWidth="2"
                  />
                  {showLabel && (
                    <text
                      x={cx}
                      y={chartH + 16}
                      textAnchor="middle"
                      fontSize="11"
                      className={
                        isSelected
                          ? 'fill-emerald-500 font-bold'
                          : 'fill-slate-500 dark:fill-slate-400'
                      }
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
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  🎉 {m.label}: {m.finishingInstallments.join(', ')} bitiyor
                </span>
              ))}
          </div>
        )}
      </section>

      {/* What-If Simulator with LIVE Inline Result Banner */}
      <section className="glass-card rounded-3xl p-5 space-y-4">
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
              className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Sıfırla
            </button>
          )}
        </div>

        {/* Live Result Strip right inside the simulator */}
        <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] p-3">
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Simüle Aylık Ortalama
            </p>
            <p
              className={`text-base font-extrabold tabular-nums ${
                forecast.avgMonthlyNet >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {forecast.avgMonthlyNet >= 0 ? '+' : ''}
              {formatCurrency(forecast.avgMonthlyNet)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {horizon} Ay Sonu Tahmini
            </p>
            <p
              className={`text-base font-extrabold tabular-nums ${
                forecast.totalPeriodNet >= 0
                  ? 'text-slate-900 dark:text-white'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {forecast.totalPeriodNet >= 0 ? '+' : ''}
              {formatCurrency(forecast.totalPeriodNet)}
            </p>
          </div>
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
              max="150000"
              step="1000"
              value={extraIncome}
              onChange={(e) => setExtraIncome(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-slate-600 dark:text-slate-300">Yeni Aylık Gider / Taksit</span>
              <span className="font-bold tabular-nums text-rose-600 dark:text-rose-400">
                +{formatCurrency(extraExpense)}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100000"
              step="1000"
              value={extraExpense}
              onChange={(e) => setExtraExpense(Number(e.target.value))}
              className="w-full accent-rose-500"
            />
          </div>
        </div>
      </section>

      {/* Annual Category Breakdown + Annual Subscriptions Ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="glass-card rounded-3xl p-5">
          <div className="mb-4">
            <div className="flex items-center gap-2">
              <PieChart className="h-4 w-4 text-sky-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Gelecek 12 Ay Yük Dağılımı
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Sadece önümüzdeki 12 ayın kesinleşmiş kredi, KK yapılandırma, KMH faizi, abonelik ve sabit faturaları
            </p>
          </div>

          <div className="space-y-3">
            {categories.map((cat) => (
              <div key={cat.category}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {cat.category}
                  </span>
                  <span className="tabular-nums font-bold text-slate-900 dark:text-white">
                    {formatCurrency(cat.annualAmount)}{' '}
                    <span className="text-slate-400 font-normal">(%{cat.percent})</span>
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200/70 dark:bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(3, cat.percent)}%`, backgroundColor: cat.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Repeat className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                En Yüksek Yıllık Abonelikler
              </h2>
            </div>
            <span className="text-xs font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatCurrency(forecast.annualSubscriptions)}/yıl
            </span>
          </div>

          <div className="space-y-2.5">
            {topSubs.map((sub, idx) => (
              <div
                key={sub.id}
                className="flex items-center justify-between rounded-2xl bg-slate-100/70 dark:bg-white/[0.04] px-3.5 py-2.5 gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-bold text-slate-400 w-4">{idx + 1}.</span>
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: sub.color }}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {sub.name}
                    </p>
                    {sub.bankName && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        🏦 {sub.bankName}
                      </p>
                    )}
                  </div>
                </div>
                <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                  {formatCurrency(sub.yearlyTry)}/yıl
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Expandable Month-by-Month Itemized Payment Schedule */}
      <section className="glass-card rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Ay Ay Ödeme & Borç Takvimi
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Hangi ayda nereye ne ödeyeceğini görmek için aya dokun
            </p>
          </div>
          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            {forecast.totalAnnualIncome === 0 ? 'Aylık Toplam Borç' : 'Net / Kümülatif'}
          </span>
        </div>

        <div className="space-y-2.5">
          {forecast.months.map((m, idx) => {
            const isExpanded =
              expandedMonth === null ? idx === 0 : expandedMonth === m.monthKey;
            const obligationOnly = forecast.totalAnnualIncome === 0;
            return (
              <div
                key={m.monthKey}
                className="rounded-2xl bg-slate-100/70 dark:bg-white/[0.04] overflow-hidden border border-transparent hover:border-emerald-500/25 transition-colors"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedMonth(isExpanded ? '__none__' : m.monthKey)
                  }
                  className="w-full px-3.5 py-3 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-emerald-500 shrink-0" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                      )}
                      <span className="text-sm font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                        {m.label}
                      </span>
                      <span className="rounded-md bg-slate-200/80 dark:bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                        {m.items.length} kalem
                      </span>
                    </div>
                    <div className="text-right tabular-nums whitespace-nowrap">
                      {obligationOnly ? (
                        <span className="text-sm font-extrabold text-amber-600 dark:text-amber-400">
                          {formatCurrency(m.totalOutflow)}
                        </span>
                      ) : (
                        <>
                          <span
                            className={`text-sm font-extrabold ${
                              m.net >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {m.net >= 0 ? '+' : ''}
                            {formatCurrency(m.net)}
                          </span>
                          <span className="ml-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                            ({m.cumulative >= 0 ? '+' : ''}
                            {formatCurrency(m.cumulative)})
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-1.5 pl-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {!obligationOnly && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        Gelir: {formatCurrency(m.income)}
                      </span>
                    )}
                    {m.carryoverTotal > 0 && (
                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-300">
                        Önceki Aydan Devreden: {formatCurrency(m.carryoverTotal)}
                      </span>
                    )}
                    {m.loanPayments > 0 && (
                      <span>Kredi: {formatCurrency(m.loanPayments)}</span>
                    )}
                    {m.ccPayments > 0 && (
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        KK/Yap: {formatCurrency(m.ccPayments)}
                      </span>
                    )}
                    {m.kmhInterest > 0 && (
                      <span className="text-rose-600 dark:text-rose-400 font-medium">
                        KMH: {formatCurrency(m.kmhInterest)}
                      </span>
                    )}
                    <span>
                      Abn+Fat: {formatCurrency(m.subscriptions + m.fixedExpenses)}
                    </span>
                    {m.paidTotal > 0 && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        Ödenen: {formatCurrency(m.paidTotal)}
                      </span>
                    )}
                    {(m.paidTotal > 0 || m.unpaidCarryoutTotal > 0 || m.carryoverTotal > 0) && (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                        Kalan: {formatCurrency(m.remainingToPay)}
                      </span>
                    )}
                    {m.unpaidCarryoutTotal > 0 && (
                      <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold text-orange-700 dark:text-orange-300">
                        Devreden: {formatCurrency(m.unpaidCarryoutTotal)}
                      </span>
                    )}
                    {m.finishingInstallments.length > 0 && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        🎉 {m.finishingInstallments.length} borç bitiyor
                      </span>
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-slate-200/70 dark:border-white/[0.06] bg-white/60 dark:bg-black/20 px-3.5 py-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 pb-0.5">
                      <span>{m.label} Ödenecek Kalemler (Gün Sırasıyla)</span>
                      <span className="tabular-nums text-amber-600 dark:text-amber-400">
                        Toplam: {formatCurrency(m.totalOutflow)}
                      </span>
                    </div>

                    {/* Ödenen / Kalan / Devreden breakdown strip */}
                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-100/90 dark:bg-white/[0.04] p-2.5 text-center tabular-nums">
                      <div>
                        <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          Ödenen
                        </p>
                        <p className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(m.paidTotal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          Kalan
                        </p>
                        <p className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                          {formatCurrency(m.remainingToPay)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {m.carryoverTotal > 0 && m.unpaidCarryoutTotal === 0
                            ? 'Önceki Aydan'
                            : 'Sonraki Aya'}
                        </p>
                        <p className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                          {formatCurrency(
                            m.carryoverTotal > 0 && m.unpaidCarryoutTotal === 0
                              ? m.carryoverTotal
                              : m.unpaidCarryoutTotal
                          )}
                        </p>
                      </div>
                    </div>

                    {m.items.map((it) => {
                      const isPaid = it.status === 'paid';
                      const isUnpaid = it.status === 'unpaid';
                      const canToggle = Boolean(onSetPaymentStatus && !it.isSimulated);
                      return (
                        <div
                          key={it.id}
                          className={`rounded-xl px-2.5 py-2 text-xs border transition-colors ${
                            isPaid
                              ? 'bg-emerald-500/8 dark:bg-emerald-500/[0.06] border-emerald-500/20'
                              : isUnpaid
                              ? 'bg-rose-500/8 dark:bg-rose-500/[0.07] border-rose-500/25'
                              : it.isCarryover || it.kind === 'carryover'
                              ? 'bg-rose-500/6 dark:bg-rose-500/[0.05] border-rose-500/20'
                              : 'bg-slate-100/80 dark:bg-white/[0.04] border-transparent'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-6 shrink-0 text-center rounded-md bg-slate-200/90 dark:bg-white/[0.08] py-0.5 text-[10px] font-extrabold tabular-nums text-slate-700 dark:text-slate-200">
                                {String(it.day).padStart(2, '0')}
                              </span>
                              <div className="min-w-0">
                                <p
                                  className={`font-semibold truncate ${
                                    isPaid
                                      ? 'line-through text-slate-500 dark:text-slate-400'
                                      : 'text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  {it.title}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                  {it.bankName && (
                                    <span className="rounded bg-sky-500/15 px-1.5 py-0.2 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                                      🏦 {it.bankName}
                                    </span>
                                  )}
                                  {it.badge && (
                                    <span
                                      className={`rounded px-1.5 py-0.2 text-[10px] font-bold ${
                                        it.kind === 'carryover' || it.isCarryover
                                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                          : it.kind === 'kmh'
                                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                                          : it.kind === 'cc'
                                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                          : it.kind === 'loan'
                                          ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      }`}
                                    >
                                      {it.badge}
                                    </span>
                                  )}
                                  {!it.isSimulated && (
                                    <span
                                      className={`rounded px-1.5 py-0.2 text-[10px] font-bold ${
                                        isPaid
                                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                          : isUnpaid
                                          ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                                          : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                                      }`}
                                    >
                                      {isPaid
                                        ? 'Ödendi'
                                        : isUnpaid
                                        ? 'Ödenmedi → Sonraki Ay'
                                        : 'Bekliyor'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`font-extrabold tabular-nums shrink-0 ${
                                isPaid
                                  ? 'line-through text-emerald-600/80 dark:text-emerald-400/80'
                                  : isUnpaid
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {formatCurrency(it.amount)}
                            </span>
                          </div>

                          {canToggle && (
                            <div className="mt-2 pl-8 flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onSetPaymentStatus!(it.statusKey, isPaid ? null : 'paid')
                                }
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold transition-colors ${
                                  isPaid
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-white dark:bg-white/[0.06] text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/15'
                                }`}
                              >
                                <Check className="h-3 w-3" />
                                Ödendi
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onSetPaymentStatus!(it.statusKey, isUnpaid ? null : 'unpaid')
                                }
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold transition-colors ${
                                  isUnpaid
                                    ? 'bg-rose-600 text-white shadow-sm'
                                    : 'bg-white dark:bg-white/[0.06] text-rose-700 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/15'
                                }`}
                              >
                                <Clock className="h-3 w-3" />
                                Ödenmedi
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
        </>
      )}
    </div>
  );
};
