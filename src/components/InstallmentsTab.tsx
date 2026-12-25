import React, { useState } from 'react';
import { CheckCircle2, CreditCard, Plus, Trash2 } from 'lucide-react';
import { EXPENSE_CATEGORIES, Installment } from '../types/finance';
import {
  formatCurrency,
  installmentMonthlyPayment,
  installmentRemainingDebt,
  installmentRemainingMonths,
  totalInstallmentsMonthlyTRY,
  totalInstallmentsRemainingDebt,
} from '../utils/finance';

interface InstallmentsTabProps {
  installments: Installment[];
  onAdd: (inst: Omit<Installment, 'id'>) => void;
  onIncrementPaid: (id: string) => void;
  onDelete: (id: string) => void;
}

export const InstallmentsTab: React.FC<InstallmentsTabProps> = ({
  installments,
  onAdd,
  onIncrementPaid,
  onDelete,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [totalMonths, setTotalMonths] = useState('6');
  const [paidMonths, setPaidMonths] = useState('0');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[6]);

  const monthlyTotal = totalInstallmentsMonthlyTRY(installments);
  const remainingDebt = totalInstallmentsRemainingDebt(installments);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(totalAmount.replace(',', '.'));
    const months = Math.max(1, parseInt(totalMonths, 10) || 1);
    const paid = Math.min(months, Math.max(0, parseInt(paidMonths, 10) || 0));
    if (!title.trim() || Number.isNaN(amt) || amt <= 0) return;

    onAdd({
      title: title.trim(),
      totalAmount: amt,
      totalMonths: months,
      paidMonths: paid,
      startDate: new Date().toISOString().slice(0, 10),
      category,
      active: true,
    });
    setTitle('');
    setTotalAmount('');
    setTotalMonths('6');
    setPaidMonths('0');
    setShowForm(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Taksit Takibi</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Kredi kartı ve alışveriş taksitlerinin bitiş takvimi
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          Taksit Ekle
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Kalan Toplam Borç
            </span>
            <CreditCard className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(remainingDebt)}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Bu Ayki Taksit Ödemesi
          </span>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {formatCurrency(monthlyTotal)}
          </p>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white dark:bg-slate-900 p-5 border border-emerald-500/30 shadow-lg space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Taksit Başlığı
              </label>
              <input
                type="text"
                required
                placeholder="Örn: Laptop, Telefon, Beyaz Eşya"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Toplam Tutar (₺)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="0"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Toplam Taksit
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={totalMonths}
                  onChange={(e) => setTotalMonths(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Ödenen Taksit
                </label>
                <input
                  type="number"
                  min="0"
                  value={paidMonths}
                  onChange={(e) => setPaidMonths(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 text-sm font-semibold text-white"
            >
              Kaydet
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {installments.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-8 text-center border border-slate-200/80 dark:border-slate-800">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Aktif taksit kaydı bulunmuyor.
            </p>
          </div>
        ) : (
          installments.map((inst) => {
            const monthly = installmentMonthlyPayment(inst);
            const remMonths = installmentRemainingMonths(inst);
            const remDebt = installmentRemainingDebt(inst);
            const pct = Math.min(100, Math.round((inst.paidMonths / inst.totalMonths) * 100));
            const done = remMonths === 0;

            return (
              <div
                key={inst.id}
                className="rounded-2xl bg-white dark:bg-slate-900/90 p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {inst.title}
                      </p>
                      {done && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          Bitti
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {inst.paidMonths} / {inst.totalMonths} taksit ödendi • Aylık{' '}
                      <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                        {formatCurrency(monthly)}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!done && (
                      <button
                        type="button"
                        onClick={() => onIncrementPaid(inst.id)}
                        className="rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition-colors"
                      >
                        +1 Öde
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDelete(inst.id)}
                      aria-label={`${inst.title} sil`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>%{pct} tamamlandı ({remMonths} ay kaldı)</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Kalan: {formatCurrency(remDebt)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
