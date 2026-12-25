import React, { useState } from 'react';
import { Info, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  CATEGORY_EMOJI,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  Transaction,
  TransactionFrequency,
  TransactionType,
} from '../types/finance';
import {
  formatCurrency,
  frequencyLabel,
  getTransactionFrequency,
  guessExpenseCategory,
  transactionMonthlyEquivalent,
} from '../utils/finance';
import { BottomSheet } from './BottomSheet';
import { MoneyInput } from './MoneyInput';

interface TransactionsTabProps {
  transactions: Transaction[];
  onAdd: (tx: Omit<Transaction, 'id'>) => void;
  onUpdate: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

const FREQUENCY_OPTIONS: { key: TransactionFrequency; label: string }[] = [
  { key: 'once', label: 'Tek Sefer' },
  { key: 'monthly', label: 'Aylık' },
  { key: 'quarterly', label: '3 Aylık' },
  { key: 'semiannual', label: '6 Aylık' },
  { key: 'yearly', label: 'Yıllık' },
];

export const TransactionsTab: React.FC<TransactionsTabProps> = ({
  transactions,
  onAdd,
  onUpdate,
  onDelete,
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');

  const [type, setType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [frequency, setFrequency] = useState<TransactionFrequency>('monthly');

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const openNew = () => {
    setEditingId(null);
    setType('expense');
    setTitle('');
    setAmount('');
    setCategory(EXPENSE_CATEGORIES[0]);
    setCategoryTouched(false);
    setDate(new Date().toISOString().slice(0, 10));
    setFrequency('monthly');
    setSheetOpen(true);
  };

  const openEdit = (tx: Transaction) => {
    setEditingId(tx.id);
    setType(tx.type);
    setTitle(tx.title);
    setAmount(String(tx.amount));
    setCategory(tx.category);
    setCategoryTouched(true);
    setDate(tx.date);
    setFrequency(getTransactionFrequency(tx));
    setSheetOpen(true);
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setCategory(nextType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
    setCategoryTouched(false);
  };

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!editingId && !categoryTouched && type === 'expense') {
      const guessed = guessExpenseCategory(val);
      if (guessed) setCategory(guessed);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount);
    if (!title.trim() || Number.isNaN(num) || num <= 0) return;

    const payload: Omit<Transaction, 'id'> = {
      title: title.trim(),
      amount: num,
      type,
      category,
      date,
      recurring: frequency !== 'once',
      frequency,
    };

    if (editingId) {
      onUpdate({ ...payload, id: editingId });
    } else {
      onAdd(payload);
    }
    setSheetOpen(false);
  };

  const filtered = transactions
    .filter((t) => (filter === 'all' ? true : t.type === filter))
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + transactionMonthlyEquivalent(t), 0);
  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + transactionMonthlyEquivalent(t), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Gelir & Giderler
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Aylık, 3/6/12 aylık dönemlik veya tek seferlik tüm hareketlerin
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition-all active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Yeni Ekle
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3">
        <div className="glass-card rounded-3xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Aylık Ort. Gelir</p>
          <p className="mt-1 text-lg sm:text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
            {totalIncome > 0 ? '+' : ''}
            {formatCurrency(totalIncome)}
          </p>
        </div>
        <div className="glass-card rounded-3xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Aylık Ort. Gider</p>
          <p className="mt-1 text-lg sm:text-xl font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
            {totalExpense > 0 ? '-' : ''}
            {formatCurrency(totalExpense)}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-2xl bg-sky-500/10 border border-sky-500/20 px-3.5 py-2.5 text-[11px] text-sky-700 dark:text-sky-300">
        <Info className="h-3.5 w-3.5 shrink-0" />
        <span>
          Dijital aboneliklerini <strong>Abonelik</strong> sekmesinden, kredilerini{' '}
          <strong>Kredi & Taksit</strong> sekmesinden ekle — çift sayılmasın.
        </span>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2">
        {(
          [
            ['all', 'Tümü'],
            ['income', 'Gelirler'],
            ['expense', 'Giderler'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
              filter === key
                ? 'bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950 shadow-sm'
                : 'glass-card text-slate-600 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Transaction List */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Bu filtrede kayıt bulunmuyor.
            </p>
          </div>
        ) : (
          filtered.map((tx) => {
            const freq = getTransactionFrequency(tx);
            const isPeriodicNonMonthly =
              freq === 'quarterly' || freq === 'semiannual' || freq === 'yearly';

            return (
              <div
                key={tx.id}
                onClick={() => openEdit(tx)}
                className="glass-card cursor-pointer hover:border-emerald-500/35 transition-all flex items-center justify-between gap-3 rounded-3xl px-4 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100 dark:bg-white/[0.06] text-lg">
                    {CATEGORY_EMOJI[tx.category] || '💳'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {tx.title}
                      </p>
                      {freq !== 'once' && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                          <RefreshCw className="h-2.5 w-2.5" />
                          {frequencyLabel(freq)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {tx.category} • {tx.date}
                      {isPeriodicNonMonthly
                        ? ` • Ort. ${formatCurrency(transactionMonthlyEquivalent(tx))}/ay`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <p
                    className={`text-sm sm:text-base font-extrabold tabular-nums mr-1 ${
                      tx.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amount)}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEdit(tx);
                    }}
                    aria-label={`${tx.title} düzenle`}
                    className="rounded-xl p-1.5 text-slate-400 hover:bg-emerald-500/10 hover:text-emerald-500 transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(tx.id);
                    }}
                    aria-label={`${tx.title} sil`}
                    className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Native Bottom Sheet Modal */}
      <BottomSheet
        open={sheetOpen}
        title={editingId ? 'İşlemi Düzenle' : 'Yeni Gelir / Gider'}
        subtitle="Aylık veya 3/6/12 aylık dönemlik ödemeler öngörüye otomatik yansır"
        onClose={() => setSheetOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`rounded-xl py-2.5 text-sm font-bold transition-all ${
                type === 'expense'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Gider
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`rounded-xl py-2.5 text-sm font-bold transition-all ${
                type === 'income'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Gelir
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Açıklama
              </label>
              <input
                type="text"
                required
                placeholder={
                  type === 'income'
                    ? 'Örn: Maaş, Prim, Freelance'
                    : 'Örn: Kira, KMH Faiz, MTV, Sigorta'
                }
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tutar (₺)
                </label>
                <MoneyInput value={amount} onChange={setAmount} required suffix="₺" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tarih / İlk Ödeme
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setCategoryTouched(true);
                }}
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_EMOJI[cat] ? `${CATEGORY_EMOJI[cat]} ` : ''}
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Periodic Frequency Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Ödeme Sıklığı (Dönemlik Seçenekler)
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {FREQUENCY_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setFrequency(opt.key)}
                    className={`rounded-xl py-2 px-1 text-[11px] font-bold transition-all border ${
                      frequency === opt.key
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-slate-100 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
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
