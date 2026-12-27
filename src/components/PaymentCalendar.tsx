import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { FinanceState } from '../types/finance';
import {
  formatCurrency,
  getTransactionFrequency,
  installmentMonthlyPayment,
  installmentPaymentForStep,
  installmentRemainingMonths,
  kmhPaymentForCalendarMonth,
  occursInMonth,
  subscriptionMonthlyTRY,
} from '../utils/finance';

interface PaymentItem {
  id: string;
  title: string;
  amount: number;
  kind: 'sub' | 'loan' | 'bill';
  day: number;
  bankName?: string;
}

interface PaymentCalendarProps {
  state: FinanceState;
}

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const MONTH_FULL_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

export const PaymentCalendar: React.FC<PaymentCalendarProps> = ({ state }) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const today = now.getDate();

  const [monthOffset, setMonthOffset] = useState(0);
  const [detailScope, setDetailScope] = useState<'day' | 'month'>('day');
  const viewDate = new Date(currentYear, currentMonth + monthOffset, 1);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const isCurrentMonth = monthOffset === 0;

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;

  const [selectedDay, setSelectedDay] = useState<number>(today);
  const effectiveSelectedDay = Math.min(daysInMonth, Math.max(1, selectedDay));

  const MIN_OFFSET = -3;
  const MAX_OFFSET = 18;

  const changeMonth = (delta: number) => {
    setMonthOffset((prev) => Math.max(MIN_OFFSET, Math.min(MAX_OFFSET, prev + delta)));
    setSelectedDay(1);
  };

  const resetToToday = () => {
    setMonthOffset(0);
    setSelectedDay(today);
  };

  const itemsByDay = useMemo(() => {
    const map = new Map<number, PaymentItem[]>();
    const pushItem = (day: number, item: PaymentItem) => {
      const clamped = Math.min(daysInMonth, Math.max(1, day));
      const arr = map.get(clamped) ?? [];
      arr.push({ ...item, day: clamped });
      map.set(clamped, arr);
    };

    // Only project active subscriptions for current & future months (avoid ghost items in past months)
    if (monthOffset >= 0) {
      for (const sub of state.subscriptions) {
        if (!sub.active) continue;
        pushItem(sub.billingDay, {
          id: `cal-sub-${sub.id}`,
          title: sub.name,
          amount: subscriptionMonthlyTRY(sub, state.settings.rates),
          kind: 'sub',
          day: sub.billingDay,
          bankName: sub.bankName,
        });
      }
    }

    const viewMonthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    const startOffset = today >= 20 ? 1 : 0;

    for (const inst of state.installments) {
      if (!inst.active) continue;
      if (inst.loanType === 'kmh') {
        if (monthOffset < 0) continue;
        const kmhAmt = kmhPaymentForCalendarMonth(inst, month + 1);
        if (kmhAmt <= 0) continue;
        const day = inst.paymentDay ?? 1;
        pushItem(day, {
          id: `cal-inst-${inst.id}`,
          title:
            inst.kmhBillingMonths && inst.kmhBillingMonths.length > 0
              ? `${inst.title} (3 Aylık Faiz)`
              : `${inst.title} (Aylık Faiz)`,
          amount: kmhAmt,
          kind: 'loan',
          day,
          bankName: inst.bankName,
        });
        continue;
      }

      const rem = installmentRemainingMonths(inst);
      let payAmt = installmentMonthlyPayment(inst);
      if (rem <= 0) continue;
      if (inst.firstPaymentMonth && viewMonthKey < inst.firstPaymentMonth) continue;
      if (monthOffset < 0 && inst.startDate && viewMonthKey < inst.startDate.slice(0, 7)) {
        continue;
      }
      if (monthOffset >= 0) {
        if (inst.firstPaymentMonth) {
          const [fy, fm] = inst.firstPaymentMonth.split('-').map(Number);
          const activeIdx = (year - fy) * 12 + (month - (fm - 1));
          if (activeIdx < 0 || activeIdx >= rem) continue;
          payAmt = installmentPaymentForStep(inst, activeIdx);
        } else {
          const activeIdx = monthOffset - startOffset;
          if (activeIdx >= rem) continue;
          if (activeIdx >= 0) {
            payAmt = installmentPaymentForStep(inst, activeIdx);
          }
        }
      }
      const day = inst.paymentDay ?? (parseInt(inst.startDate.slice(8, 10), 10) || 15);
      pushItem(day, {
        id: `cal-inst-${inst.id}`,
        title: inst.title,
        amount: payAmt,
        kind: 'loan',
        day,
        bankName: inst.bankName,
      });
    }

    for (const tx of state.transactions) {
      if (tx.type !== 'expense') continue;
      const freq = getTransactionFrequency(tx);
      if (freq === 'once') {
        if (
          tx.category !== 'Faturalar' &&
          !(monthOffset > 0 && tx.category === 'Kredi Kartı / Yapılandırma')
        ) {
          continue;
        }
        if (!occursInMonth(tx, year, month)) continue;
      } else {
        if (!occursInMonth(tx, year, month)) continue;
      }
      const day = parseInt(tx.date.slice(8, 10), 10) || 1;
      pushItem(day, {
        id: `cal-tx-${tx.id}`,
        title: tx.title,
        amount: tx.amount,
        kind: tx.category === 'Kredi Kartı / Yapılandırma' ? 'loan' : 'bill',
        day,
        bankName: tx.bankName,
      });
    }

    return map;
  }, [state, daysInMonth, year, month, monthOffset, today]);

  const monthTotal = useMemo(() => {
    let sum = 0;
    for (const list of itemsByDay.values()) {
      sum += list.reduce((s, item) => s + item.amount, 0);
    }
    return sum;
  }, [itemsByDay]);

  // Total due in the next 7 days (when viewing current month)
  const next7DaysTotal = useMemo(() => {
    if (!isCurrentMonth) return 0;
    let sum = 0;
    for (let offset = 0; offset < 7; offset++) {
      const d = ((today - 1 + offset) % daysInMonth) + 1;
      const list = itemsByDay.get(d);
      if (list) {
        sum += list.reduce((s, item) => s + item.amount, 0);
      }
    }
    return sum;
  }, [itemsByDay, today, daysInMonth, isCurrentMonth]);

  const selectedItems = itemsByDay.get(effectiveSelectedDay) ?? [];
  const selectedTotal = selectedItems.reduce((s, i) => s + i.amount, 0);

  const nearestPayment = useMemo(() => {
    const startDay = isCurrentMonth ? today : 1;
    for (let offset = 0; offset < daysInMonth; offset++) {
      const d = ((startDay - 1 + offset) % daysInMonth) + 1;
      const list = itemsByDay.get(d);
      if (list && list.length > 0) {
        const total = list.reduce((s, i) => s + i.amount, 0);
        return { day: d, total, count: list.length };
      }
    }
    return null;
  }, [itemsByDay, today, daysInMonth, isCurrentMonth]);

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <section className="glass-card rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-emerald-500 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Planlı Ödeme Takvimi
            </h2>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Sabit kredi, taksit, abonelik ve faturalar
          </p>
        </div>

        {/* Month Switcher Controls */}
        <div className="flex items-center gap-1.5">
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={resetToToday}
              className="rounded-xl bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 transition-colors"
            >
              Bugün
            </button>
          )}
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-white/[0.06] p-0.5">
            <button
              type="button"
              disabled={monthOffset <= MIN_OFFSET}
              onClick={() => changeMonth(-1)}
              aria-label="Önceki ay"
              className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 disabled:opacity-30 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[96px] text-center text-xs font-extrabold text-slate-900 dark:text-white px-1">
              {MONTH_FULL_TR[month]} {year}
            </span>
            <button
              type="button"
              disabled={monthOffset >= MAX_OFFSET}
              onClick={() => changeMonth(1)}
              aria-label="Sonraki ay"
              className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 disabled:opacity-30 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Summary Badge Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <span className="rounded-full bg-slate-100 dark:bg-white/[0.06] px-3 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums">
          {MONTH_FULL_TR[month]} Planlı Toplam: {formatCurrency(monthTotal)}
        </span>
        {isCurrentMonth && (
          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
            7 Günlük Planlı: {formatCurrency(next7DaysTotal)}
          </span>
        )}
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
        {WEEKDAYS.map((w) => (
          <span
            key={w}
            className="text-[10px] font-bold uppercase tracking-wider text-slate-400"
          >
            {w}
          </span>
        ))}
      </div>

      {/* Calendar days */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, idx) => {
          if (day === null) return <div key={`empty-${idx}`} className="h-10" />;
          const items = itemsByDay.get(day) ?? [];
          const hasSub = items.some((i) => i.kind === 'sub');
          const hasLoan = items.some((i) => i.kind === 'loan');
          const hasBill = items.some((i) => i.kind === 'bill');
          const isToday = isCurrentMonth && day === today;
          const isSelected = day === effectiveSelectedDay;

          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`relative flex flex-col items-center justify-center h-10 rounded-xl text-xs font-bold tabular-nums transition-all ${
                isSelected
                  ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25'
                  : isToday
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 ring-1 ring-emerald-500/40'
                  : items.length > 0
                  ? 'bg-slate-100/90 dark:bg-white/[0.05] text-slate-800 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-white/10'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100/60 dark:hover:bg-white/[0.03]'
              }`}
            >
              <span>{day}</span>
              {items.length > 0 && (
                <span className="mt-0.5 flex items-center gap-0.5">
                  {hasSub && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? 'bg-slate-950' : 'bg-emerald-400'
                      }`}
                    />
                  )}
                  {hasLoan && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? 'bg-slate-950' : 'bg-amber-400'
                      }`}
                    />
                  )}
                  {hasBill && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? 'bg-slate-950' : 'bg-sky-400'
                      }`}
                    />
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-400" /> Abonelik
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-400" /> Kredi / Taksit
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sky-400" /> Fatura / Gider
        </span>
      </div>

      {/* Selected day OR full month details */}
      <div className="mt-4 rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="inline-flex rounded-xl bg-slate-200/80 dark:bg-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => setDetailScope('day')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                detailScope === 'day'
                  ? 'bg-white dark:bg-emerald-500 text-slate-900 dark:text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {effectiveSelectedDay} {MONTH_FULL_TR[month]}
            </button>
            <button
              type="button"
              onClick={() => setDetailScope('month')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                detailScope === 'month'
                  ? 'bg-white dark:bg-emerald-500 text-slate-900 dark:text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Tüm {MONTH_FULL_TR[month]}
            </button>
          </div>
          {(detailScope === 'day' ? selectedTotal : monthTotal) > 0 && (
            <span className="text-xs font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
              Toplam: {formatCurrency(detailScope === 'day' ? selectedTotal : monthTotal)}
            </span>
          )}
        </div>

        {detailScope === 'month' ? (
          (() => {
            const allMonthItems = Array.from(itemsByDay.entries())
              .sort((a, b) => a[0] - b[0])
              .flatMap(([d, list]) => list.map((it) => ({ ...it, day: d })));
            if (allMonthItems.length === 0) {
              return (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Bu ay için planlı ödeme görünmüyor.
                </p>
              );
            }
            return (
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-0.5">
                {allMonthItems.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between text-xs gap-2"
                  >
                    <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 min-w-0">
                      <span className="w-5 shrink-0 text-center rounded bg-slate-200/80 dark:bg-white/[0.08] py-0.5 text-[10px] font-extrabold tabular-nums">
                        {String(it.day).padStart(2, '0')}
                      </span>
                      <span className="truncate">{it.title}</span>
                      {it.bankName && (
                        <span className="shrink-0 rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                          {it.bankName}
                        </span>
                      )}
                    </span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                      {formatCurrency(it.amount)}
                    </span>
                  </div>
                ))}
              </div>
            );
          })()
        ) : selectedItems.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bu güne planlı ödeme görünmüyor.
            </p>
            {nearestPayment && nearestPayment.day !== effectiveSelectedDay && (
              <button
                type="button"
                onClick={() => setSelectedDay(nearestPayment.day)}
                className="rounded-xl bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 transition-colors tabular-nums"
              >
                En yakın: Ayın {nearestPayment.day}. günü ({formatCurrency(nearestPayment.total)}) →
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            {selectedItems.map((it) => (
              <div
                key={it.id}
                className="flex items-center justify-between text-xs gap-2"
              >
                <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200 min-w-0">
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      it.kind === 'sub'
                        ? 'bg-emerald-400'
                        : it.kind === 'loan'
                        ? 'bg-amber-400'
                        : 'bg-sky-400'
                    }`}
                  />
                  <span className="truncate">{it.title}</span>
                  {it.bankName && (
                    <span className="shrink-0 rounded-md bg-slate-200/80 dark:bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      {it.bankName}
                    </span>
                  )}
                </span>
                <span className="font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                  {formatCurrency(it.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
