import React, { useState } from 'react';
import { Calendar, CheckCircle2, CreditCard, Pencil, Plus, Trash2, Zap } from 'lucide-react';
import { CATEGORY_EMOJI, Installment, LOAN_CATEGORIES } from '../types/finance';
import {
  formatCurrency,
  installmentFinishMonthLabel,
  installmentMonthlyPayment,
  installmentRemainingDebt,
  installmentRemainingMonths,
  totalInstallmentsMonthlyTRY,
  totalInstallmentsRemainingDebt,
} from '../utils/finance';
import { BottomSheet } from './BottomSheet';
import { MoneyInput } from './MoneyInput';

interface InstallmentsTabProps {
  installments: Installment[];
  onAdd: (inst: Omit<Installment, 'id'>) => void;
  onUpdate: (inst: Installment) => void;
  onIncrementPaid: (id: string) => void;
  onDelete: (id: string) => void;
}

const QUICK_MONTHS = [3, 6, 9, 12, 18, 24, 36];
const QUICK_DAYS = [1, 5, 10, 15, 20, 25];

export const InstallmentsTab: React.FC<InstallmentsTabProps> = ({
  installments,
  onAdd,
  onUpdate,
  onIncrementPaid,
  onDelete,
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [amountMode, setAmountMode] = useState<'total' | 'monthly'>('total');
  const [rawAmount, setRawAmount] = useState('');
  const [totalMonths, setTotalMonths] = useState('12');
  const [paidMonths, setPaidMonths] = useState('0');
  const [paymentDay, setPaymentDay] = useState('15');
  const [category, setCategory] = useState(LOAN_CATEGORIES[0]);

  const monthlyTotal = totalInstallmentsMonthlyTRY(installments);
  const remainingDebt = totalInstallmentsRemainingDebt(installments);

  const openNew = () => {
    setEditingId(null);
    setTitle('');
    setAmountMode('total');
    setRawAmount('');
    setTotalMonths('12');
    setPaidMonths('0');
    setPaymentDay('15');
    setCategory(LOAN_CATEGORIES[0]);
    setSheetOpen(true);
  };

  const openEdit = (inst: Installment) => {
    setEditingId(inst.id);
    setTitle(inst.title);
    setAmountMode('total');
    setRawAmount(String(inst.totalAmount));
    setTotalMonths(String(inst.totalMonths));
    setPaidMonths(String(inst.paidMonths));
    setPaymentDay(String(inst.paymentDay ?? 15));
    setCategory(inst.category);
    setSheetOpen(true);
  };

  // Live preview math
  const parsedAmt = parseFloat(rawAmount) || 0;
  const parsedMonths = Math.max(1, parseInt(totalMonths, 10) || 1);
  const parsedPaid = Math.min(parsedMonths, Math.max(0, parseInt(paidMonths, 10) || 0));
  const computedTotal = amountMode === 'total' ? parsedAmt : parsedAmt * parsedMonths;
  const computedMonthly = computedTotal / parsedMonths;
  const computedRemMonths = Math.max(0, parsedMonths - parsedPaid);
  const computedRemDebt = computedMonthly * computedRemMonths;
  const previewFinish = installmentFinishMonthLabel({
    id: 'preview',
    title: '',
    totalAmount: computedTotal,
    totalMonths: parsedMonths,
    paidMonths: parsedPaid,
    startDate: '',
    category,
    active: true,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || computedTotal <= 0) return;

    const pDay = Math.min(31, Math.max(1, parseInt(paymentDay, 10) || 15));

    const payload = {
      title: title.trim(),
      totalAmount: Math.round(computedTotal * 100) / 100,
      totalMonths: parsedMonths,
      paidMonths: parsedPaid,
      paymentDay: pDay,
      startDate: new Date().toISOString().slice(0, 10),
      category,
      active: true,
    };

    if (editingId) {
      const existing = installments.find((i) => i.id === editingId);
      onUpdate({
        ...payload,
        id: editingId,
        startDate: existing?.startDate ?? payload.startDate,
      });
    } else {
      onAdd(payload);
    }
    setSheetOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Kredi & Taksit
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Banka kredileri, kart yapılandırma, bitiş ayı ve erken kapatma etkisi
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition-all active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Kredi / Taksit Ekle
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500/20 via-amber-500/10 to-orange-500/5 border border-amber-500/30 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-600 dark:text-amber-200/80 uppercase tracking-wider">
              Kalan Toplam Borç
            </span>
            <CreditCard className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(remainingDebt)}
          </p>
        </div>

        <div className="glass-card rounded-3xl p-5">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Bu Ayki Toplam Ödeme
          </span>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
            {formatCurrency(monthlyTotal)}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {installments.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Aktif kredi veya taksit kaydı bulunmuyor.
            </p>
          </div>
        ) : (
          installments.map((inst) => {
            const monthly = installmentMonthlyPayment(inst);
            const remMonths = installmentRemainingMonths(inst);
            const remDebt = installmentRemainingDebt(inst);
            const finishLabel = installmentFinishMonthLabel(inst);
            const pct = Math.min(100, Math.round((inst.paidMonths / inst.totalMonths) * 100));
            const done = remMonths === 0;

            return (
              <div
                key={inst.id}
                onClick={() => openEdit(inst)}
                className="glass-card cursor-pointer hover:border-amber-500/40 transition-all rounded-3xl p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-lg">
                      {CATEGORY_EMOJI[inst.category] || '🏦'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {inst.title}
                        </p>
                        {done && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                            <CheckCircle2 className="h-3 w-3" />
                            Bitti
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {inst.paidMonths}/{inst.totalMonths} •{' '}
                        <span className="font-bold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
                          {formatCurrency(monthly)}/ay
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!done && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onIncrementPaid(inst.id);
                        }}
                        className="rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 px-2.5 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 transition-colors"
                      >
                        +1 Öde
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEdit(inst);
                      }}
                      aria-label={`${inst.title} düzenle`}
                      className="rounded-xl p-1.5 text-slate-400 hover:bg-emerald-500/10 hover:text-emerald-500 transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(inst.id);
                      }}
                      aria-label={`${inst.title} sil`}
                      className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-3.5">
                  <div className="h-2 w-full rounded-full bg-slate-200/70 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                      style={{ width: `${Math.max(2, pct)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>%{pct} tamamlandı ({remMonths} ay kaldı)</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      Kalan: {formatCurrency(remDebt)}
                    </span>
                  </div>
                </div>

                {!done && (
                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                      <Calendar className="h-3 w-3 text-amber-500" />
                      Bitiş: <strong className="text-slate-900 dark:text-white">{finishLabel}</strong>
                      {inst.paymentDay ? ` • Her ayın ${inst.paymentDay}. günü` : ''}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      <Zap className="h-3 w-3" />
                      Kapatırsan +{formatCurrency(monthly)}/ay rahatlar
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Sheet Modal */}
      <BottomSheet
        open={sheetOpen}
        title={editingId ? 'Kredi / Taksiti Düzenle' : 'Yeni Kredi veya Taksit'}
        subtitle="Toplam tutar veya aylık taksit tutarıyla kolayca hesapla"
        onClose={() => setSheetOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Başlık
              </label>
              <input
                type="text"
                required
                placeholder="Örn: İhtiyaç Kredisi, Kart Yapılandırma, Telefon"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Entry Mode Toggle: Total vs Monthly */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {amountMode === 'total' ? 'Toplam Tutar (₺)' : 'Aylık Taksit Tutarı (₺)'}
                </label>
                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-white/[0.06] p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setAmountMode('total')}
                    className={`rounded-lg px-2.5 py-1 transition-all ${
                      amountMode === 'total'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    Toplam
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmountMode('monthly')}
                    className={`rounded-lg px-2.5 py-1 transition-all ${
                      amountMode === 'monthly'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    Aylık
                  </button>
                </div>
              </div>
              <MoneyInput value={rawAmount} onChange={setRawAmount} required suffix="₺" />
            </div>

            {/* Quick Total Months Selector */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Toplam Taksit (Ay)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="120"
                  placeholder="12"
                  value={totalMonths}
                  onChange={(e) => setTotalMonths(e.target.value.replace(/^0+/, ''))}
                  className="w-16 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1 text-center text-xs font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="grid grid-cols-7 gap-1">
                {QUICK_MONTHS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTotalMonths(String(m))}
                    className={`rounded-xl py-1.5 text-xs font-bold tabular-nums transition-all ${
                      totalMonths === String(m)
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Paid Months + Payment Day */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Ödenen Taksit
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="0"
                  value={paidMonths}
                  onFocus={() => {
                    if (paidMonths === '0') setPaidMonths('');
                  }}
                  onBlur={() => {
                    if (paidMonths === '') setPaidMonths('0');
                  }}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/^0+(?=\d)/, '');
                    setPaidMonths(cleaned);
                  }}
                  className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-2.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Ödeme Günü (1-31)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="31"
                  placeholder="15"
                  value={paymentDay}
                  onChange={(e) => setPaymentDay(e.target.value.replace(/^0+/, ''))}
                  className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-2.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {QUICK_DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPaymentDay(String(d))}
                  className={`rounded-xl py-1.5 text-xs font-bold tabular-nums transition-all ${
                    paymentDay === String(d)
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {d}. gün
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {LOAN_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_EMOJI[cat] ? `${CATEGORY_EMOJI[cat]} ` : ''}
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Live Calculation Preview Strip */}
          {computedTotal > 0 && (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
              <span className="text-slate-700 dark:text-slate-200">
                Aylık: <strong className="text-emerald-600 dark:text-emerald-400">{formatCurrency(computedMonthly)}</strong>
              </span>
              <span className="text-slate-700 dark:text-slate-200">
                Kalan: <strong>{formatCurrency(computedRemDebt)}</strong>
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                Bitiş: <strong>{previewFinish}</strong>
              </span>
            </div>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="flex-1 rounded-2xl bg-slate-100 dark:bg-slate-800 py-3 text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="flex-1 rounded-2xl bg-emerald-600 hover:bg-emerald-500 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/20"
            >
              {editingId ? 'Güncelle' : 'Kaydet'}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
