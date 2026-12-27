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
  badge?: string;
}

interface PaymentCalendarProps {
  state: FinanceState;
  initialMonthOffset?: number;
}

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const MONTH_FULL_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

export const PaymentCalendar: React.FC<PaymentCalendarProps> = ({
  state,
  initialMonthOffset,
}) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const today = now.getDate();

  // When today >= 20 and no explicit offset is provided, default to the upcoming month so
  // next month's obligations (e.g. Ocak 2027) are immediately visible on the calendar screen.
  const defaultOffset = initialMonthOffset ?? (today >= 20 ? 1 : 0);

  const [monthOffset, setMonthOffset] = useState(defaultOffset);
  const [detailScope, setDetailScope] = useState<'day' | 'month'>('month');
  const [selectedBank, setSelectedBank] = useState<string>('ALL');

  const viewDate = new Date(currentYear, currentMonth + monthOffset, 1);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const isCurrentMonth = monthOffset === 0;

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;

  const [selectedDay, setSelectedDay] = useState<number>(isCurrentMonth ? today : 1);
  const effectiveSelectedDay = Math.min(daysInMonth, Math.max(1, selectedDay));

  const MIN_OFFSET = -12;
  const MAX_OFFSET = 24;

  const changeMonth = (delta: number) => {
    setMonthOffset((prev) => Math.max(MIN_OFFSET, Math.min(MAX_OFFSET, prev + delta)));
    setSelectedDay(1);
    setSelectedBank('ALL');
  };

  const jumpToOffset = (target: number) => {
    setMonthOffset(target);
    setSelectedDay(target === 0 ? today : 1);
    setSelectedBank('ALL');
  };

  const { itemsByDay, isActualPastMonth } = useMemo(() => {
    const map = new Map<number, PaymentItem[]>();
    const pushItem = (day: number, item: PaymentItem) => {
      const clamped = Math.min(daysInMonth, Math.max(1, day));
      const arr = map.get(clamped) ?? [];
      arr.push({ ...item, day: clamped });
      map.set(clamped, arr);
    };

    const viewMonthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    const startOffset = today >= 20 ? 1 : 0;

    // Check if this past/current month already has actual recorded bank loan/CC/bill rows
    const hasActualHistory =
      monthOffset <= 0 &&
      state.transactions.some(
        (t) =>
          t.type === 'expense' &&
          getTransactionFrequency(t) === 'once' &&
          t.date.slice(0, 7) === viewMonthKey &&
          (t.category === 'Kredi / Banka' || t.category === 'Kredi Kartı / Yapılandırma')
      );

    if (hasActualHistory) {
      // Past or already-recorded current month: show actual paid loans, CC, bills, and subscriptions from bank records
      for (const tx of state.transactions) {
        if (tx.type !== 'expense') continue;
        if (getTransactionFrequency(tx) !== 'once') continue;
        if (tx.date.slice(0, 7) !== viewMonthKey) continue;
        const isLoanOrCC =
          tx.category === 'Kredi / Banka' || tx.category === 'Kredi Kartı / Yapılandırma';
        const isBill = tx.category === 'Faturalar' || tx.category === 'Bağış / Yardım';
        const isSubLike =
          tx.category === 'Dijital Abonelik & Yazılım' ||
          (tx.category === 'Eğlence / Hobi' &&
            /(netflix|claude|google one|instagram|canva|youtube|microsoft|amazon prime|spotify|openai)/i.test(
              tx.title
            ));
        if (!isLoanOrCC && !isBill && !isSubLike) continue;
        const day = parseInt(tx.date.slice(8, 10), 10) || 1;
        pushItem(day, {
          id: `cal-act-${tx.id}`,
          title: tx.title,
          amount: tx.amount,
          kind: isLoanOrCC ? 'loan' : isSubLike ? 'sub' : 'bill',
          day,
          bankName: tx.bankName,
          badge: tx.category === 'Kredi Kartı / Yapılandırma' ? 'KK / Yapılandırma' : tx.category,
        });
      }
      return { itemsByDay: map, isActualPastMonth: true };
    }

    // Current (without bank statement) or Future month: show planned subscriptions + loans + KMH + fixed bills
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
          badge: 'Abonelik',
        });
      }
    }

    for (const inst of state.installments) {
      if (!inst.active) continue;
      if (inst.loanType === 'kmh') {
        if (monthOffset < 0) continue;
        const kmhAmt = kmhPaymentForCalendarMonth(inst, month + 1);
        if (kmhAmt <= 0) continue;
        const day = inst.paymentDay ?? 1;
        pushItem(day, {
          id: `cal-inst-${inst.id}`,
          title: inst.title,
          amount: kmhAmt,
          kind: 'loan',
          day,
          bankName: inst.bankName,
          badge:
            inst.kmhBillingMonths && inst.kmhBillingMonths.length > 0
              ? '3 Aylık KMH Faizi'
              : 'Aylık KMH Faizi',
        });
        continue;
      }

      const rem = installmentRemainingMonths(inst);
      let payAmt = installmentMonthlyPayment(inst);
      let activeIdx = -1;
      if (rem <= 0) continue;
      if (inst.firstPaymentMonth && viewMonthKey < inst.firstPaymentMonth) continue;
      if (monthOffset < 0 && inst.startDate && viewMonthKey < inst.startDate.slice(0, 7)) {
        continue;
      }
      if (monthOffset >= 0) {
        if (inst.firstPaymentMonth) {
          const [fy, fm] = inst.firstPaymentMonth.split('-').map(Number);
          activeIdx = (year - fy) * 12 + (month - (fm - 1));
          if (activeIdx < 0 || activeIdx >= rem) continue;
          payAmt = installmentPaymentForStep(inst, activeIdx);
        } else {
          activeIdx = monthOffset - startOffset;
          if (activeIdx >= rem) continue;
          if (activeIdx >= 0) {
            payAmt = installmentPaymentForStep(inst, activeIdx);
          }
        }
      }
      const day = inst.paymentDay ?? (parseInt(inst.startDate.slice(8, 10), 10) || 15);
      const installmentNo = activeIdx >= 0 ? inst.paidMonths + activeIdx + 1 : undefined;
      pushItem(day, {
        id: `cal-inst-${inst.id}`,
        title: inst.title,
        amount: payAmt,
        kind: 'loan',
        day,
        bankName: inst.bankName,
        badge: installmentNo ? `${installmentNo}/${inst.totalMonths} Taksit` : inst.category,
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
        badge: freq === 'once' ? 'Tek Seferlik' : 'Sabit Fatura',
      });
    }

    return { itemsByDay: map, isActualPastMonth: false };
  }, [state, daysInMonth, year, month, monthOffset, today]);

  const allMonthItems = useMemo(() => {
    return Array.from(itemsByDay.entries())
      .sort((a, b) => a[0] - b[0])
      .flatMap(([d, list]) =>
        [...list].sort((a, b) => b.amount - a.amount).map((it) => ({ ...it, day: d }))
      );
  }, [itemsByDay]);

  const bankBreakdown = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const it of allMonthItems) {
      const b = it.bankName || 'Diğer';
      const prev = map.get(b) ?? { count: 0, total: 0 };
      prev.count += 1;
      prev.total += it.amount;
      map.set(b, prev);
    }
    return Array.from(map.entries())
      .map(([bank, info]) => ({ bank, ...info }))
      .sort((a, b) => b.total - a.total);
  }, [allMonthItems]);

  const filteredMonthItems = useMemo(() => {
    if (selectedBank === 'ALL') return allMonthItems;
    return allMonthItems.filter((it) => (it.bankName || 'Diğer') === selectedBank);
  }, [allMonthItems, selectedBank]);

  const filteredDayItems = useMemo(() => {
    const dayList = itemsByDay.get(effectiveSelectedDay) ?? [];
    const sorted = [...dayList].sort((a, b) => b.amount - a.amount);
    if (selectedBank === 'ALL') return sorted;
    return sorted.filter((it) => (it.bankName || 'Diğer') === selectedBank);
  }, [itemsByDay, effectiveSelectedDay, selectedBank]);

  const monthTotal = useMemo(
    () => allMonthItems.reduce((s, i) => s + i.amount, 0),
    [allMonthItems]
  );

  const visibleItems = detailScope === 'month' ? filteredMonthItems : filteredDayItems;
  const visibleTotal = useMemo(
    () => visibleItems.reduce((s, i) => s + i.amount, 0),
    [visibleItems]
  );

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
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-emerald-500 shrink-0" />
            Aylık Ödeme Takvimi
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isActualPastMonth
              ? 'Bu ayda banka dökümlerinden gerçekleşen kredi, KK, fatura ve abonelik ödemeleri'
              : 'Hangi gün, hangi bankadan ne ödeyeceğini ay ay ve gün gün incele'}
          </p>
        </div>

        {/* Quick Month Jump Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => jumpToOffset(0)}
            className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
              monthOffset === 0
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-200/80 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200'
            }`}
          >
            Bu Ay
          </button>
          <button
            type="button"
            onClick={() => jumpToOffset(1)}
            className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
              monthOffset === 1
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-200/80 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200'
            }`}
          >
            Gelecek Ay
          </button>
        </div>
      </div>

      {/* Month Switcher + Total Highlight Card */}
      <section className="glass-card rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 rounded-2xl bg-slate-100 dark:bg-white/[0.06] p-1">
            <button
              type="button"
              disabled={monthOffset <= MIN_OFFSET}
              onClick={() => changeMonth(-1)}
              aria-label="Önceki ay"
              className="rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 disabled:opacity-30 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[120px] text-center text-sm font-extrabold text-slate-900 dark:text-white px-2">
              {MONTH_FULL_TR[month]} {year}
            </span>
            <button
              type="button"
              disabled={monthOffset >= MAX_OFFSET}
              onClick={() => changeMonth(1)}
              aria-label="Sonraki ay"
              className="rounded-xl p-2 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 disabled:opacity-30 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="text-right tabular-nums">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isActualPastMonth ? `${MONTH_FULL_TR[month]} Gerçekleşen` : `${MONTH_FULL_TR[month]} Planlı Toplam`}
            </p>
            <p className="text-xl font-extrabold text-amber-600 dark:text-amber-400">
              {formatCurrency(monthTotal)}
            </p>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((w) => (
            <span
              key={w}
              className="text-[10px] font-bold uppercase tracking-wider text-slate-400"
            >
              {w}
            </span>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((day, idx) => {
            if (day === null) return <div key={`empty-${idx}`} className="h-11" />;
            const items = itemsByDay.get(day) ?? [];
            const filtered =
              selectedBank === 'ALL'
                ? items
                : items.filter((i) => (i.bankName || 'Diğer') === selectedBank);
            const hasSub = filtered.some((i) => i.kind === 'sub');
            const hasLoan = filtered.some((i) => i.kind === 'loan');
            const hasBill = filtered.some((i) => i.kind === 'bill');
            const isToday = isCurrentMonth && day === today;
            const isSelected = detailScope === 'day' && day === effectiveSelectedDay;

            return (
              <button
                key={day}
                type="button"
                onClick={() => {
                  setSelectedDay(day);
                  setDetailScope('day');
                }}
                className={`relative flex flex-col items-center justify-center h-11 rounded-xl text-xs font-bold tabular-nums transition-all ${
                  isSelected
                    ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25'
                    : isToday
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 ring-1 ring-emerald-500/40'
                    : filtered.length > 0
                    ? 'bg-slate-100/90 dark:bg-white/[0.06] text-slate-800 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-white/10'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100/60 dark:hover:bg-white/[0.03]'
                }`}
              >
                <span>{day}</span>
                {filtered.length > 0 && (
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
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" /> Abonelik
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" /> Kredi / KK / KMH
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-400" /> Fatura
            </span>
          </div>
          <span className="text-[10px]">Güne dokun → o günü gör</span>
        </div>
      </section>

      {/* Bank Breakdown Filter Chips ("Bu ay hangi bankaya kaç TL lazım?") */}
      {bankBreakdown.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedBank('ALL')}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold border transition-all tabular-nums ${
              selectedBank === 'ALL'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-white dark:bg-white/[0.04] text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-white/10'
            }`}
          >
            Tümü ({formatCurrency(monthTotal)})
          </button>
          {bankBreakdown.map((b) => {
            const active = selectedBank === b.bank;
            return (
              <button
                key={b.bank}
                type="button"
                onClick={() => setSelectedBank(active ? 'ALL' : b.bank)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold border transition-all tabular-nums ${
                  active
                    ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                    : 'bg-white dark:bg-white/[0.04] text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-white/10'
                }`}
              >
                🏦 {b.bank}: {formatCurrency(b.total)}
              </button>
            );
          })}
        </div>
      )}

      {/* Full-Height Payment Details List (NO cramped inner scroll box!) */}
      <section className="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-200/80 dark:bg-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => setDetailScope('month')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                detailScope === 'month'
                  ? 'bg-white dark:bg-emerald-500 text-slate-900 dark:text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Tüm {MONTH_FULL_TR[month]} ({filteredMonthItems.length})
            </button>
            <button
              type="button"
              onClick={() => setDetailScope('day')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                detailScope === 'day'
                  ? 'bg-white dark:bg-emerald-500 text-slate-900 dark:text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {effectiveSelectedDay} {MONTH_FULL_TR[month]} ({filteredDayItems.length})
            </button>
          </div>

          <span className="text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
            Toplam: {formatCurrency(visibleTotal)}
          </span>
        </div>

        {visibleItems.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {detailScope === 'day'
                ? `${effectiveSelectedDay} ${MONTH_FULL_TR[month]} için ödeme görünmüyor.`
                : 'Bu ay için kayıtlı ödeme görünmüyor.'}
            </p>
            {detailScope === 'day' && nearestPayment && nearestPayment.day !== effectiveSelectedDay && (
              <button
                type="button"
                onClick={() => setSelectedDay(nearestPayment.day)}
                className="inline-flex rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums"
              >
                En yakın ödeme: Ayın {nearestPayment.day}. günü ({formatCurrency(nearestPayment.total)}) →
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {visibleItems.map((it) => (
              <div
                key={it.id}
                className="flex items-start justify-between gap-3 rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] px-3.5 py-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 w-7 shrink-0 text-center rounded-lg bg-slate-200/90 dark:bg-white/[0.08] py-1 text-[11px] font-extrabold tabular-nums text-slate-700 dark:text-slate-200">
                    {String(it.day).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {it.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      {it.bankName && (
                        <span className="rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                          🏦 {it.bankName}
                        </span>
                      )}
                      {it.badge && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            it.kind === 'loan'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : it.kind === 'sub'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                          }`}
                        >
                          {it.badge}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span className="text-sm font-extrabold tabular-nums text-slate-900 dark:text-white shrink-0 mt-0.5">
                  {formatCurrency(it.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
