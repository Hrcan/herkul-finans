import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CornerDownRight,
} from 'lucide-react';
import { FinanceState, PaymentStatus } from '../types/finance';
import {
  formatCurrency,
  getCurrentMonthKey,
  getMonthPaymentSchedule,
  MonthlyScheduleItem,
  MonthPaymentSchedule,
} from '../utils/finance';

type FilterMode = 'all' | 'pending' | 'paid' | 'carryover';

interface MonthlyPaymentChecklistProps {
  state: FinanceState;
  monthKey: string;
  monthLabel: string;
  schedule?: MonthPaymentSchedule;
  onSetPaymentStatus: (statusKey: string, status: PaymentStatus | null) => void;
}

const DEFAULT_VISIBLE_COUNT = 8;

export const MonthlyPaymentChecklist: React.FC<MonthlyPaymentChecklistProps> = ({
  state,
  monthKey,
  monthLabel,
  schedule: providedSchedule,
  onSetPaymentStatus,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [expanded, setExpanded] = useState(false);

  const schedule = useMemo(
    () => providedSchedule ?? getMonthPaymentSchedule(state, monthKey),
    [providedSchedule, state, monthKey]
  );

  const now = new Date();
  const currentMonthKey = getCurrentMonthKey();
  const isCurrentMonth = monthKey === currentMonthKey;
  const today = now.getDate();

  const trackableItems = useMemo(
    () => schedule.items.filter((it) => !it.isSimulated),
    [schedule.items]
  );

  const isImminentOrOverdue = (item: MonthlyScheduleItem): boolean => {
    if (!isCurrentMonth || item.status !== 'pending') return false;
    if (item.isCarryover) return true;
    const diff = item.day - today;
    return diff <= 7;
  };

  const imminentPendingCount = useMemo(
    () => trackableItems.filter((it) => isImminentOrOverdue(it)).length,
    [trackableItems, isCurrentMonth, today]
  );

  const counts = useMemo(() => {
    let pending = 0;
    let paid = 0;
    let carryover = 0;
    for (const it of trackableItems) {
      if (it.status === 'pending') pending += 1;
      if (it.status === 'paid') paid += 1;
      if (it.isCarryover || it.status === 'unpaid') carryover += 1;
    }
    return {
      all: trackableItems.length,
      pending,
      paid,
      carryover,
    };
  }, [trackableItems]);

  const filteredItems = useMemo(() => {
    if (filter === 'pending') return trackableItems.filter((it) => it.status === 'pending');
    if (filter === 'paid') return trackableItems.filter((it) => it.status === 'paid');
    if (filter === 'carryover') {
      return trackableItems.filter((it) => it.isCarryover || it.status === 'unpaid');
    }
    return trackableItems;
  }, [trackableItems, filter]);

  const visibleItems =
    expanded || filter !== 'all'
      ? filteredItems
      : filteredItems.slice(0, DEFAULT_VISIBLE_COUNT);
  const hiddenCount = Math.max(0, filteredItems.length - visibleItems.length);

  const totalScheduled = schedule.scheduledTotal;
  const paidPct =
    totalScheduled > 0 ? Math.min(100, Math.round((schedule.paidTotal / totalScheduled) * 100)) : 0;
  const carryoutPct =
    totalScheduled > 0
      ? Math.min(100 - paidPct, Math.round((schedule.unpaidCarryoutTotal / totalScheduled) * 100))
      : 0;

  const handleToggle = (item: MonthlyScheduleItem, target: PaymentStatus) => {
    const next: PaymentStatus | null = item.status === target ? null : target;
    onSetPaymentStatus(item.statusKey, next);
  };

  if (trackableItems.length === 0) {
    return (
      <section className="glass-card rounded-3xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {monthLabel} Sabit Ödemeleri
            </h2>
          </div>
          <span className="rounded-full bg-slate-200/80 dark:bg-white/[0.07] px-2.5 py-0.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
            0 kalem
          </span>
        </div>
        <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
          Bu ay için planlanmış sabit kredi, abonelik veya fatura ödemesi bulunmuyor.
        </p>
      </section>
    );
  }

  return (
    <section className="glass-card rounded-3xl p-4 sm:p-5 space-y-3.5">
      {/* Header & Proactive 7-Day Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
            {monthLabel} Sabit Ödemeleri
          </h2>
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
            {schedule.paidCount}/{trackableItems.length}
          </span>
        </div>

        {isCurrentMonth && imminentPendingCount > 0 && (
          <button
            type="button"
            onClick={() => setFilter('pending')}
            className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-[10px] font-extrabold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-colors"
          >
            <AlertCircle className="h-3 w-3 shrink-0" />
            <span>Önümüzdeki 7 Gün / Ödendi mi? ({imminentPendingCount})</span>
          </button>
        )}
      </div>

      {/* Progress Bar & Summary Pills */}
      <div className="rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] p-3 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
            <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
              Ödenen: {formatCurrency(schedule.paidTotal)}
            </span>
            <span className="text-[11px] text-slate-400">
              / Toplam {formatCurrency(totalScheduled)}
            </span>
          </div>
          <span className="font-extrabold tabular-nums text-slate-800 dark:text-slate-100">
            Kalan: {formatCurrency(schedule.remainingToPay)}
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden flex">
          {paidPct > 0 && (
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${paidPct}%` }}
            />
          )}
          {carryoutPct > 0 && (
            <div
              className="h-full bg-amber-500/85 transition-all duration-300"
              style={{ width: `${carryoutPct}%` }}
            />
          )}
        </div>

        {(schedule.unpaidCarryoutTotal > 0 || schedule.carryoverTotal > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {schedule.unpaidCarryoutTotal > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                <Clock className="h-3 w-3 shrink-0" />
                Sonraki Aya Devreden: {formatCurrency(schedule.unpaidCarryoutTotal)}
              </span>
            )}
            {schedule.carryoverTotal > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-500/25 px-2.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-300 tabular-nums">
                <CornerDownRight className="h-3 w-3 shrink-0" />
                Önceki Aydan Devir: {formatCurrency(schedule.carryoverTotal)}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { key: 'all', label: 'Tümü', count: counts.all },
            { key: 'pending', label: 'Bekleyen', count: counts.pending },
            { key: 'paid', label: 'Ödendi', count: counts.paid },
            { key: 'carryover', label: 'Devreden', count: counts.carryover },
          ] as { key: FilterMode; label: string; count: number }[]
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`shrink-0 inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                active
                  ? tab.key === 'carryover'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-200/70 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-md px-1 py-0.2 text-[10px] tabular-nums ${
                  active ? 'bg-black/15 text-slate-950' : 'bg-black/5 dark:bg-white/10'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Compact Item Rows */}
      {filteredItems.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
          Bu filtrede ödeme kalemi yok.
        </p>
      ) : (
        <div className="space-y-2">
          {visibleItems.map((item) => {
            const isPaid = item.status === 'paid';
            const isUnpaid = item.status === 'unpaid';
            const diffDays = item.day - today;
            const isOverdue = isCurrentMonth && item.status === 'pending' && diffDays < 0;
            const isDueSoon =
              isCurrentMonth && item.status === 'pending' && diffDays >= 0 && diffDays <= 7;

            return (
              <div
                key={item.id}
                className={`rounded-2xl border px-3 py-2.5 transition-all ${
                  isPaid
                    ? 'bg-emerald-500/[0.06] border-emerald-500/20'
                    : isUnpaid
                      ? 'bg-amber-500/[0.07] border-amber-500/30'
                      : item.isCarryover || isOverdue
                        ? 'bg-rose-500/[0.05] border-rose-500/25'
                        : isDueSoon
                          ? 'bg-amber-500/[0.05] border-amber-500/25'
                          : 'bg-slate-100/70 dark:bg-white/[0.04] border-transparent'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {/* Day Badge */}
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold shadow-sm tabular-nums ${
                        isPaid
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : item.isCarryover || isUnpaid
                            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                            : isOverdue
                              ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300'
                              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {item.day}
                    </div>

                    {/* Details */}
                    <div className="min-w-0">
                      <p
                        className={`text-xs sm:text-sm font-bold truncate ${
                          isPaid
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {item.title}
                      </p>

                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                        {item.bankName && (
                          <span className="inline-flex items-center rounded-md bg-slate-200/80 dark:bg-white/[0.08] px-1.5 py-0.5 font-semibold text-slate-600 dark:text-slate-300">
                            🏦 {item.bankName}
                          </span>
                        )}

                        {item.isCarryover && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-700 dark:text-amber-300">
                            <CornerDownRight className="h-2.5 w-2.5" />
                            {item.originMonthLabel
                              ? `${item.originMonthLabel}'dan devir`
                              : "Önceki aydan devir"}
                          </span>
                        )}

                        {isUnpaid && (
                          <span className="inline-flex items-center rounded-md bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-700 dark:text-amber-300">
                            Sonraki aya devretti
                          </span>
                        )}

                        {!isPaid && !isUnpaid && isOverdue && (
                          <span className="inline-flex items-center rounded-md bg-rose-500/15 px-1.5 py-0.5 font-bold text-rose-600 dark:text-rose-300">
                            Vadesi geçti • Ödendi mi?
                          </span>
                        )}

                        {!isPaid && !isUnpaid && isDueSoon && (
                          <span className="inline-flex items-center rounded-md bg-amber-500/15 px-1.5 py-0.5 font-bold text-amber-700 dark:text-amber-300">
                            {diffDays === 0 ? 'Bugün • Ödendi mi?' : `${diffDays}g kaldı • Ödendi mi?`}
                          </span>
                        )}

                        {!item.isCarryover && item.badge && (
                          <span className="text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
                            {item.badge}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Amount */}
                  <div className="text-right shrink-0">
                    <p
                      className={`text-xs sm:text-sm font-extrabold tabular-nums ${
                        isPaid
                          ? 'text-emerald-600 dark:text-emerald-400 line-through opacity-75'
                          : isUnpaid
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {formatCurrency(item.amount)}
                    </p>
                  </div>
                </div>

                {/* 1-Tap Action Buttons */}
                <div className="mt-2 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggle(item, 'paid')}
                    aria-pressed={isPaid}
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold transition-all ${
                      isPaid
                        ? 'bg-emerald-500 text-slate-950 shadow-sm'
                        : 'bg-white/80 dark:bg-white/[0.06] text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/15'
                    }`}
                  >
                    <Check className="h-3 w-3" />
                    <span>Ödendi</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggle(item, 'unpaid')}
                    aria-pressed={isUnpaid}
                    title="Ödenmedi olarak işaretle ve sonraki aya devret"
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold transition-all ${
                      isUnpaid
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'bg-white/80 dark:bg-white/[0.06] text-amber-700 dark:text-amber-300 border border-amber-500/25 hover:bg-amber-500/15'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    <span>Ödenmedi</span>
                  </button>
                </div>
              </div>
            );
          })}

          {filter === 'all' && (hiddenCount > 0 || expanded) && filteredItems.length > DEFAULT_VISIBLE_COUNT && (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="w-full flex items-center justify-center gap-1.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.05] hover:bg-slate-200/80 dark:hover:bg-white/[0.09] py-2 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
            >
              {expanded ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  Daha az göster
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  Tümünü göster (+{hiddenCount} ödeme daha)
                </>
              )}
            </button>
          )}
        </div>
      )}
    </section>
  );
};
