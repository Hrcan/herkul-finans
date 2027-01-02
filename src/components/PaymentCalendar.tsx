import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { FinanceState, PaymentStatus } from '../types/finance';
import {
  formatCurrency,
  getExcludedGroupIds,
  getMonthPaymentSchedule,
  getTransactionFrequency,
  hasRecordedBankStatement,
} from '../utils/finance';

interface PaymentItem {
  id: string;
  statusKey?: string;
  title: string;
  amount: number;
  kind: 'sub' | 'loan' | 'cc' | 'kmh' | 'bill' | 'carryover';
  day: number;
  bankName?: string;
  badge?: string;
  status: PaymentStatus | 'pending';
  isCarryover?: boolean;
  isSimulated?: boolean;
}

interface PaymentCalendarProps {
  state: FinanceState;
  initialMonthOffset?: number;
  onSetPaymentStatus?: (statusKey: string, status: PaymentStatus | null) => void;
  initialBankFilter?: string | null;
  initialMonthKey?: string | null;
  onClearExternalFilter?: () => void;
}

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const MONTH_FULL_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

function shortTRY(val: number, privacyMode?: boolean): string {
  if (privacyMode) return '••';
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${Math.round(abs / 1_000)}B`;
  return `${Math.round(abs)}`;
}

export const PaymentCalendar: React.FC<PaymentCalendarProps> = ({
  state,
  initialMonthOffset,
  onSetPaymentStatus,
  initialBankFilter,
  initialMonthKey,
  onClearExternalFilter,
}) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const today = now.getDate();

  const MIN_OFFSET = -12;
  const MAX_OFFSET = 24;

  // When today >= 20 and no explicit offset is provided, default to the upcoming month so
  // next month's obligations (e.g. Ocak 2027) are immediately visible on the calendar screen.
  const defaultOffset = initialMonthOffset ?? (today >= 20 ? 1 : 0);

  const [monthOffset, setMonthOffset] = useState(defaultOffset);
  const [detailScope, setDetailScope] = useState<'day' | 'month'>('month');
  const [selectedBank, setSelectedBank] = useState<string>(initialBankFilter || 'ALL');
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (initialMonthKey && /^\d{4}-\d{2}$/.test(initialMonthKey)) {
      const [iy, im] = initialMonthKey.split('-').map(Number);
      const targetOffset = (iy - currentYear) * 12 + (im - 1 - currentMonth);
      const clamped = Math.max(MIN_OFFSET, Math.min(MAX_OFFSET, targetOffset));
      setMonthOffset(clamped);
      setSelectedDay(clamped === 0 ? today : 1);
    }
  }, [initialMonthKey, currentYear, currentMonth, today]);

  useEffect(() => {
    if (initialBankFilter) {
      setSelectedBank(initialBankFilter);
      setDetailScope('month');
    }
  }, [initialBankFilter]);

  const viewDate = new Date(currentYear, currentMonth + monthOffset, 1);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const isCurrentMonth = monthOffset === 0;
  const privacyMode = Boolean(state.settings.privacyMode);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;

  const [selectedDay, setSelectedDay] = useState<number>(isCurrentMonth ? today : 1);
  const effectiveSelectedDay = Math.min(daysInMonth, Math.max(1, selectedDay));

  const changeMonth = (delta: number) => {
    setMonthOffset((prev) => Math.max(MIN_OFFSET, Math.min(MAX_OFFSET, prev + delta)));
    setSelectedDay(1);
    setSelectedBank('ALL');
    onClearExternalFilter?.();
  };

  const jumpToOffset = (target: number) => {
    setMonthOffset(target);
    setSelectedDay(target === 0 ? today : 1);
    setSelectedBank('ALL');
    onClearExternalFilter?.();
  };

  const handleSelectBank = (bank: string) => {
    setSelectedBank(bank);
    if (bank === 'ALL') {
      onClearExternalFilter?.();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && monthOffset < MAX_OFFSET) {
        changeMonth(1);
      } else if (dx > 0 && monthOffset > MIN_OFFSET) {
        changeMonth(-1);
      }
    }
  };

  const {
    itemsByDay,
    isActualPastMonth,
    paidTotal,
    remainingToPay,
    unpaidCarryoutTotal,
    carryoverTotal,
    scheduledTotal,
    totalOutflow,
  } = useMemo(() => {
    const map = new Map<number, PaymentItem[]>();
    const pushItem = (day: number, item: PaymentItem) => {
      const clamped = Math.min(daysInMonth, Math.max(1, day));
      const arr = map.get(clamped) ?? [];
      arr.push({ ...item, day: clamped });
      map.set(clamped, arr);
    };

    const viewMonthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    const excludedGroupIds = getExcludedGroupIds(state);

    // Only treat past/current month as an actual recorded statement when >=3 past-dated loan/CC rows exist
    const hasActualHistory = monthOffset <= 0 && hasRecordedBankStatement(state, viewMonthKey);

    if (hasActualHistory) {
      let actualSum = 0;
      for (const tx of state.transactions) {
        if (tx.groupId && excludedGroupIds.has(tx.groupId)) continue;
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
        actualSum += tx.amount;
        pushItem(day, {
          id: `cal-act-${tx.id}`,
          title: tx.title,
          amount: tx.amount,
          kind: isLoanOrCC ? 'loan' : isSubLike ? 'sub' : 'bill',
          day,
          bankName: tx.bankName,
          badge: tx.category === 'Kredi Kartı / Yapılandırma' ? 'KK / Yapılandırma' : tx.category,
          status: 'paid',
        });
      }
      return {
        itemsByDay: map,
        isActualPastMonth: true,
        paidTotal: actualSum,
        remainingToPay: 0,
        unpaidCarryoutTotal: 0,
        carryoverTotal: 0,
        scheduledTotal: actualSum,
        totalOutflow: actualSum,
      };
    }

    // Unified planned mode via shared schedule engine
    const schedule = getMonthPaymentSchedule(state, viewMonthKey);
    for (const item of schedule.items) {
      pushItem(item.day, {
        id: item.id,
        statusKey: item.statusKey,
        title: item.title,
        amount: item.amount,
        kind: item.kind,
        day: item.day,
        bankName: item.bankName,
        badge: item.badge,
        status: item.status,
        isCarryover: item.isCarryover,
        isSimulated: item.isSimulated,
      });
    }

    return {
      itemsByDay: map,
      isActualPastMonth: false,
      paidTotal: schedule.paidTotal,
      remainingToPay: schedule.remainingToPay,
      unpaidCarryoutTotal: schedule.unpaidCarryoutTotal,
      carryoverTotal: schedule.carryoverTotal,
      scheduledTotal: schedule.scheduledTotal,
      totalOutflow: schedule.totalOutflow,
    };
  }, [state, daysInMonth, year, month, monthOffset]);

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
      if (it.status !== 'unpaid') {
        prev.total += it.amount;
      }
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

  const maxDayTotal = useMemo(() => {
    let max = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const items = itemsByDay.get(d) ?? [];
      const filtered =
        selectedBank === 'ALL'
          ? items
          : items.filter((i) => (i.bankName || 'Diğer') === selectedBank);
      const sum = filtered.reduce((s, i) => s + i.amount, 0);
      if (sum > max) max = sum;
    }
    return max;
  }, [itemsByDay, daysInMonth, selectedBank]);

  const monthTotal = totalOutflow;

  const visibleItems = detailScope === 'month' ? filteredMonthItems : filteredDayItems;
  const visibleTotal = useMemo(
    () =>
      visibleItems.reduce((s, i) => (i.status === 'unpaid' ? s : s + i.amount), 0),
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

  const hasStatusSummary =
    !isActualPastMonth && (paidTotal > 0 || unpaidCarryoutTotal > 0 || carryoverTotal > 0);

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

      {/* Month Switcher + Total Highlight Card (Swipeable horizontally) */}
      <section
        className="glass-card rounded-3xl p-4 sm:p-5 space-y-4 select-none"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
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
            {!isActualPastMonth && unpaidCarryoutTotal > 0 && (
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Brüt plan: {formatCurrency(scheduledTotal)}
              </p>
            )}
          </div>
        </div>

        {/* Planned Status Summary Strip */}
        {hasStatusSummary && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums">
            {paidTotal > 0 && (
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-emerald-700 dark:text-emerald-300">
                ✓ Ödenen: {formatCurrency(paidTotal)}
              </span>
            )}
            <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-amber-700 dark:text-amber-300">
              Kalan: {formatCurrency(remainingToPay)}
            </span>
            {carryoverTotal > 0 && (
              <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-rose-700 dark:text-rose-300">
                Devreden: {formatCurrency(carryoverTotal)}
              </span>
            )}
            {unpaidCarryoutTotal > 0 && (
              <span className="rounded-full bg-orange-500/15 px-2.5 py-1 text-orange-700 dark:text-orange-300">
                ⏳ Sonraki Aya: {formatCurrency(unpaidCarryoutTotal)}
              </span>
            )}
          </div>
        )}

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
            if (day === null) return <div key={`empty-${idx}`} className="h-14" />;
            const items = itemsByDay.get(day) ?? [];
            const filtered =
              selectedBank === 'ALL'
                ? items
                : items.filter((i) => (i.bankName || 'Diğer') === selectedBank);
            const dayTotal = filtered.reduce((s, i) => s + i.amount, 0);
            const hasSub = filtered.some((i) => i.kind === 'sub');
            const hasLoan = filtered.some(
              (i) => i.kind === 'loan' || i.kind === 'cc' || i.kind === 'kmh'
            );
            const hasBill = filtered.some((i) => i.kind === 'bill');
            const hasCarryover = filtered.some(
              (i) => i.kind === 'carryover' || i.isCarryover || i.status === 'unpaid'
            );
            const allPaid =
              !isActualPastMonth &&
              filtered.length > 0 &&
              filtered.every((i) => i.status === 'paid');
            const isToday = isCurrentMonth && day === today;
            const isSelected = detailScope === 'day' && day === effectiveSelectedDay;

            const ratio = maxDayTotal > 0 ? dayTotal / maxDayTotal : 0;
            let cellToneClass =
              'text-slate-500 dark:text-slate-400 hover:bg-slate-100/60 dark:hover:bg-white/[0.03]';
            if (isSelected) {
              cellToneClass = 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25';
            } else if (isToday) {
              cellToneClass =
                'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/40';
            } else if (filtered.length > 0) {
              if (allPaid) {
                cellToneClass =
                  'bg-emerald-500/12 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 ring-1 ring-emerald-500/25';
              } else if (hasCarryover) {
                cellToneClass =
                  'bg-rose-500/15 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200 ring-1 ring-rose-500/30';
              } else if (ratio >= 0.65 || dayTotal >= 25000) {
                cellToneClass =
                  'bg-amber-500/25 dark:bg-amber-500/25 text-amber-950 dark:text-amber-200 ring-1 ring-amber-500/35';
              } else if (ratio >= 0.25 || dayTotal >= 5000) {
                cellToneClass =
                  'bg-amber-500/12 dark:bg-amber-500/12 text-slate-900 dark:text-slate-100 hover:bg-amber-500/20';
              } else {
                cellToneClass =
                  'bg-slate-100/90 dark:bg-white/[0.06] text-slate-800 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-white/10';
              }
            }

            return (
              <button
                key={day}
                type="button"
                onClick={() => {
                  setSelectedDay(day);
                  setDetailScope('day');
                }}
                className={`relative flex flex-col items-center justify-center h-14 rounded-xl text-xs font-bold tabular-nums transition-all px-0.5 ${cellToneClass}`}
              >
                <span className="leading-none">{day}</span>
                {filtered.length > 0 && (
                  <>
                    <span
                      className={`mt-0.5 text-[9px] font-extrabold leading-none tracking-tight ${
                        isSelected
                          ? 'text-slate-950/90'
                          : allPaid
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : hasCarryover
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {shortTRY(dayTotal, privacyMode)}
                    </span>
                    <span className="mt-0.5 flex items-center gap-0.5">
                      {hasCarryover && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? 'bg-slate-950' : 'bg-rose-500'
                          }`}
                        />
                      )}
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
                  </>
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
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-500" /> Devreden
            </span>
          </div>
          <span className="text-[10px]">Güne dokun · Kaydırarak ay değiştir</span>
        </div>
      </section>

      {/* Bank Breakdown Filter Chips ("Bu ay hangi bankaya kaç TL lazım?") */}
      {bankBreakdown.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => handleSelectBank('ALL')}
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
                onClick={() => handleSelectBank(active ? 'ALL' : b.bank)}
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
            {visibleItems.map((it) => {
              const isPaid = !isActualPastMonth && it.status === 'paid';
              const isUnpaid = !isActualPastMonth && it.status === 'unpaid';
              const isOverdue =
                !isActualPastMonth &&
                it.status === 'pending' &&
                isCurrentMonth &&
                it.day < today;
              const canToggle = Boolean(
                onSetPaymentStatus && !isActualPastMonth && it.statusKey && !it.isSimulated
              );

              return (
                <div
                  key={it.id}
                  className={`rounded-2xl px-3.5 py-3 transition-colors border ${
                    isPaid
                      ? 'bg-emerald-500/8 dark:bg-emerald-500/[0.06] border-emerald-500/20'
                      : isUnpaid
                      ? 'bg-rose-500/8 dark:bg-rose-500/[0.07] border-rose-500/25'
                      : it.isCarryover
                      ? 'bg-rose-500/6 dark:bg-rose-500/[0.05] border-rose-500/20'
                      : 'bg-slate-100/80 dark:bg-white/[0.04] border-transparent'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="mt-0.5 w-7 shrink-0 text-center rounded-lg bg-slate-200/90 dark:bg-white/[0.08] py-1 text-[11px] font-extrabold tabular-nums text-slate-700 dark:text-slate-200">
                        {String(it.day).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-xs sm:text-sm font-bold leading-snug ${
                            isPaid
                              ? 'line-through text-slate-500 dark:text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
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
                                it.kind === 'carryover' || it.isCarryover
                                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : it.kind === 'kmh'
                                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                                  : it.kind === 'loan' || it.kind === 'cc'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : it.kind === 'sub'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                              }`}
                            >
                              {it.badge}
                            </span>
                          )}
                          {!isActualPastMonth && !it.isSimulated && (
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                isPaid
                                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                  : isUnpaid
                                  ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                                  : isOverdue
                                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                  : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {isPaid
                                ? 'Ödendi'
                                : isUnpaid
                                ? 'Ödenmedi → Sonraki Ay'
                                : isOverdue
                                ? 'Vadesi Geçti'
                                : 'Bekliyor'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-sm font-extrabold tabular-nums shrink-0 mt-0.5 ${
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

                  {canToggle && it.statusKey && (
                    <div className="mt-2.5 pl-9 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onSetPaymentStatus!(it.statusKey!, isPaid ? null : 'paid')
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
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
                          onSetPaymentStatus!(it.statusKey!, isUnpaid ? null : 'unpaid')
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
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
      </section>
    </div>
  );
};

