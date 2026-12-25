import React, { useState } from 'react';
import { Calendar, Plus, Power, Repeat, Trash2 } from 'lucide-react';
import {
  BillingCycle,
  Currency,
  ExchangeRates,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_COLORS,
  Subscription,
} from '../types/finance';
import {
  cycleLabel,
  daysUntilBillingDay,
  formatCurrency,
  subscriptionMonthlyTRY,
  subscriptionYearlyTRY,
  totalSubscriptionsMonthlyTRY,
  totalSubscriptionsYearlyTRY,
} from '../utils/finance';

interface SubscriptionsTabProps {
  subscriptions: Subscription[];
  rates: ExchangeRates;
  onAdd: (sub: Omit<Subscription, 'id'>) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

export const SubscriptionsTab: React.FC<SubscriptionsTabProps> = ({
  subscriptions,
  rates,
  onAdd,
  onToggle,
  onDelete,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('TRY');
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [billingDay, setBillingDay] = useState('15');
  const [category, setCategory] = useState(SUBSCRIPTION_CATEGORIES[0]);
  const [color, setColor] = useState(SUBSCRIPTION_COLORS[0]);

  const monthlyTotal = totalSubscriptionsMonthlyTRY(subscriptions, rates);
  const yearlyTotal = totalSubscriptionsYearlyTRY(subscriptions, rates);
  const activeCount = subscriptions.filter((s) => s.active).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount.replace(',', '.'));
    const day = Math.min(31, Math.max(1, parseInt(billingDay, 10) || 1));
    if (!name.trim() || Number.isNaN(num) || num <= 0) return;
    onAdd({
      name: name.trim(),
      amount: num,
      currency,
      cycle,
      billingDay: day,
      category,
      active: true,
      color,
    });
    setName('');
    setAmount('');
    setShowForm(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Abonelikler</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            TL, USD ve EUR aboneliklerinin aylık ve yıllık toplam maliyeti
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          Abonelik Ekle
        </button>
      </div>

      {/* Annual + Monthly Subscription Highlight */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-lg shadow-emerald-950/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-emerald-100 uppercase tracking-wider">
              Yıllık Toplam Abonelik
            </span>
            <Repeat className="h-5 w-5 text-emerald-200" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums">{formatCurrency(yearlyTotal)}</p>
          <p className="mt-1 text-xs text-emerald-100/90">
            {activeCount} aktif abonelik • 12 aylık toplam yük
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Aylık Eşdeğer Maliyet
          </span>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(monthlyTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Kur: 1$ = {rates.USD} ₺ • 1€ = {rates.EUR} ₺
          </p>
        </div>
      </div>

      {/* Add Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white dark:bg-slate-900 p-5 border border-emerald-500/30 shadow-lg space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Abonelik Adı
              </label>
              <input
                type="text"
                required
                placeholder="Örn: Netflix, Spotify, ChatGPT"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Ücret
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Birim
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as Currency)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="TRY">₺ TRY</option>
                  <option value="USD">$ USD</option>
                  <option value="EUR">€ EUR</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Ödeme Periyodu
              </label>
              <select
                value={cycle}
                onChange={(e) => setCycle(e.target.value as BillingCycle)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="monthly">Aylık</option>
                <option value="quarterly">3 Aylık</option>
                <option value="yearly">Yıllık</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Yenileme Günü
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={billingDay}
                  onChange={(e) => setBillingDay(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {SUBSCRIPTION_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Renk:</span>
            {SUBSCRIPTION_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-6 w-6 rounded-full transition-transform ${
                  color === c ? 'scale-125 ring-2 ring-offset-2 ring-emerald-500 dark:ring-offset-slate-900' : ''
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Renk ${c}`}
              />
            ))}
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

      {/* Subscription Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {subscriptions.map((sub) => {
          const monthlyTry = subscriptionMonthlyTRY(sub, rates);
          const yearlyTry = subscriptionYearlyTRY(sub, rates);
          const days = daysUntilBillingDay(sub.billingDay);

          return (
            <div
              key={sub.id}
              className={`rounded-2xl bg-white dark:bg-slate-900/90 p-4 border transition-all shadow-sm ${
                sub.active
                  ? 'border-slate-200/80 dark:border-slate-800'
                  : 'border-slate-200/50 dark:border-slate-800/50 opacity-55'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white font-bold text-base shadow-sm"
                    style={{ backgroundColor: sub.color }}
                  >
                    {sub.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {sub.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {sub.category} • {cycleLabel(sub.cycle)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggle(sub.id)}
                    title={sub.active ? 'Duraklat' : 'Aktifleştir'}
                    className={`rounded-lg p-1.5 transition-colors ${
                      sub.active
                        ? 'text-emerald-500 hover:bg-emerald-500/10'
                        : 'text-slate-400 hover:bg-slate-500/10'
                    }`}
                  >
                    <Power className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(sub.id)}
                    aria-label={`${sub.name} sil`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-end justify-between border-t border-slate-100 dark:border-slate-800 pt-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>
                    Her ayın {sub.billingDay}. günü ({days === 0 ? 'Bugün' : `${days}g`})
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatCurrency(monthlyTry)}
                    <span className="text-xs font-normal text-slate-500">/ay</span>
                  </p>
                  <p className="text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    Yıllık: {formatCurrency(yearlyTry)}
                  </p>
                  {sub.currency !== 'TRY' && (
                    <p className="text-[11px] tabular-nums text-slate-400">
                      Orijinal: {formatCurrency(sub.amount, sub.currency)} ({cycleLabel(sub.cycle)})
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
