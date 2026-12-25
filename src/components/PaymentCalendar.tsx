import React, { useMemo, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { FinanceState } from '../types/finance';
import {
  formatCurrency,
  getTransactionFrequency,
  installmentMonthlyPayment,
  installmentRemainingMonths,
  occursInMonth,
  subscriptionMonthlyTRY,
} from '../utils/finance';

interface PaymentItem {
  id: string;
  title: string;
  amount: number;
  kind: 'sub' | 'loan' | 'bill';
  day: number;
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
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Monday-based offset (0 = Mon .. 6 = Sun)
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;

  const [selectedDay, setSelectedDay] = useState<number>(today);

  const itemsByDay = useMemo(() => {
    const map = new Map<number, PaymentItem[]>();
    const pushItem = (day: number, item: PaymentItem) => {
      const clamped = Math.min(daysInMonth, Math.max(1, day));
      const arr = map.get(clamped) ?? [];
      arr.push({ ...item, day: clamped });
      map.set(clamped, arr);
    };

    for (const sub of state.subscriptions) {
      if (!sub.active) continue;
      pushItem(sub.billingDay, {
        id: `cal-sub-${sub.id}`,
        title: sub.name,
        amount: subscriptionMonthlyTRY(sub, state.settings.rates),
        kind: 'sub',
        day: sub.billingDay,
      });
    }

    for (const inst of state.installments) {
      if (!inst.active || installmentRemainingMonths(inst) <= 0) continue;
      const day = inst.paymentDay ?? (parseInt(inst.startDate.slice(8, 10), 10) || 15);
      pushItem(day, {
        id: `cal-inst-${inst.id}`,
        title: inst.title,
        amount: installmentMonthlyPayment(inst),
        kind: 'loan',
        day,
      });
    }

    for (const tx of state.transactions) {
      const freq = getTransactionFrequency(tx);
      if (tx.type !== 'expense' || freq === 'once') continue;
      if (!occursInMonth(tx, year, month)) continue;
      const day = parseInt(tx.date.slice(8, 10), 10) || 1;
      pushItem(day, {
        id: `cal-tx-${tx.id}`,
        title: tx.title,
        amount: tx.amount,
        kind: 'bill',
        day,
      });
    }

    return map;
  }, [state, daysInMonth, year, month]);

  // Total due in the next 7 days (including today)
  const next7DaysTotal = useMemo(() => {
    let sum = 0;
    for (let offset = 0; offset < 7; offset++) {
      const d = ((today - 1 + offset) % daysInMonth) + 1;
      const list = itemsByDay.get(d);
      if (list) {
        sum += list.reduce((s, item) => s + item.amount, 0);
      }
    }
    return sum;
  }, [itemsByDay, today, daysInMonth]);

  const selectedItems = itemsByDay.get(selectedDay) ?? [];
  const selectedTotal = selectedItems.reduce((s, i) => s + i.amount, 0);

  const nearestPayment = useMemo(() => {
    for (let offset = 0; offset < daysInMonth; offset++) {
      const d = ((today - 1 + offset) % daysInMonth) + 1;
      const list = itemsByDay.get(d);
      if (list && list.length > 0) {
        const total = list.reduce((s, i) => s + i.amount, 0);
        return { day: d, total, count: list.length };
      }
    }
    return null;
  }, [itemsByDay, today, daysInMonth]);

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <section className="glass-card rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-emerald-500" />
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Ödeme Takvimi — {MONTH_FULL_TR[month]} {year}
            </h2>
          </div>
        </div>
        <span className="rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
          7 Günlük Ödeme: {formatCurrency(next7DaysTotal)}
        </span>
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
          const isToday = day === today;
          const isSelected = day === selectedDay;

          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`h-10 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-semibold tabular-nums transition-all ${
                isSelected
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25'
                  : isToday
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/40'
                  : items.length > 0
                  ? 'bg-slate-100/80 dark:bg-white/[0.05] text-slate-800 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
              }`}
            >
              <span>{day}</span>
              <span className="flex items-center gap-0.5 h-1.5">
                {hasSub && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected ? 'bg-white' : 'bg-emerald-400'
                    }`}
                  />
                )}
                {hasLoan && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected ? 'bg-amber-200' : 'bg-amber-400'
                    }`}
                  />
                )}
                {hasBill && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected ? 'bg-sky-200' : 'bg-sky-400'
                    }`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Abonelik
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          Kredi / Taksit
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sky-400" />
          Düzenli Gider
        </span>
      </div>

      {/* Selected Day Details */}
      <div className="mt-3.5 pt-3.5 border-t border-slate-200/70 dark:border-white/[0.07]">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {selectedDay} {MONTH_FULL_TR[month]} Ödemeleri
          </span>
          {selectedItems.length > 0 && (
            <span className="font-extrabold tabular-nums text-slate-900 dark:text-white">
              Toplam: {formatCurrency(selectedTotal)}
            </span>
          )}
        </div>

        {selectedItems.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bu güne planlı ödeme görünmüyor.
            </p>
            {nearestPayment && nearestPayment.day !== selectedDay && (
              <button
                type="button"
                onClick={() => setSelectedDay(nearestPayment.day)}
                className="rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums transition-colors"
              >
                En yakın: Ayın {nearestPayment.day}. günü ({formatCurrency(nearestPayment.total)}) →
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            {selectedItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl bg-slate-100/70 dark:bg-white/[0.04] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      item.kind === 'sub'
                        ? 'bg-emerald-400'
                        : item.kind === 'loan'
                        ? 'bg-amber-400'
                        : 'bg-sky-400'
                    }`}
                  />
                  <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {item.title}
                  </span>
                </div>
                <span className="font-bold tabular-nums text-slate-900 dark:text-white shrink-0 ml-2">
                  {formatCurrency(item.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
