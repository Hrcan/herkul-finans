import React, { useState } from 'react';
import { Calendar, Pencil, Plus, Power, Repeat, Trash2 } from 'lucide-react';
import {
  BANK_OPTIONS,
  BillingCycle,
  CATEGORY_EMOJI,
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
  guessSubscriptionCategory,
  subscriptionMonthlyTRY,
  subscriptionYearlyTRY,
  totalSubscriptionsMonthlyTRY,
  totalSubscriptionsYearlyTRY,
} from '../utils/finance';
import { BottomSheet } from './BottomSheet';
import { MoneyInput } from './MoneyInput';

interface SubscriptionsTabProps {
  subscriptions: Subscription[];
  rates: ExchangeRates;
  onAdd: (sub: Omit<Subscription, 'id'>) => void;
  onUpdate: (sub: Subscription) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

const QUICK_DAYS = [1, 5, 10, 15, 20, 25];

const SUB_PRESETS: { name: string; category: string; color: string; currency: Currency }[] = [
  { name: 'Claude', category: 'Yapay Zeka', color: '#F59E0B', currency: 'USD' },
  { name: 'ChatGPT', category: 'Yapay Zeka', color: '#10B981', currency: 'USD' },
  { name: 'Gemini', category: 'Yapay Zeka', color: '#3B82F6', currency: 'TRY' },
  { name: 'YouTube', category: 'Dijital / Yayın', color: '#EF4444', currency: 'TRY' },
  { name: 'Spotify', category: 'Müzik', color: '#10B981', currency: 'TRY' },
  { name: 'Netflix', category: 'Dijital / Yayın', color: '#EC4899', currency: 'TRY' },
  { name: 'Canva', category: 'Bulut / Yazılım', color: '#8B5CF6', currency: 'TRY' },
  { name: 'Google One', category: 'Bulut / Yazılım', color: '#6366F1', currency: 'TRY' },
  { name: 'Ev İnterneti', category: 'İnternet / GSM', color: '#06B6D4', currency: 'TRY' },
  { name: 'Cep Hattı', category: 'İnternet / GSM', color: '#3B82F6', currency: 'TRY' },
];

export const SubscriptionsTab: React.FC<SubscriptionsTabProps> = ({
  subscriptions,
  rates,
  onAdd,
  onUpdate,
  onToggle,
  onDelete,
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('TRY');
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [billingDay, setBillingDay] = useState('15');
  const [category, setCategory] = useState(SUBSCRIPTION_CATEGORIES[0]);
  const [bankName, setBankName] = useState('');
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [color, setColor] = useState(SUBSCRIPTION_COLORS[0]);

  const monthlyTotal = totalSubscriptionsMonthlyTRY(subscriptions, rates);
  const yearlyTotal = totalSubscriptionsYearlyTRY(subscriptions, rates);
  const activeCount = subscriptions.filter((s) => s.active).length;

  const openNew = () => {
    setEditingId(null);
    setName('');
    setAmount('');
    setCurrency('TRY');
    setCycle('monthly');
    setBillingDay('15');
    setCategory(SUBSCRIPTION_CATEGORIES[0]);
    setBankName('');
    setCategoryTouched(false);
    setColor(SUBSCRIPTION_COLORS[subscriptions.length % SUBSCRIPTION_COLORS.length]);
    setSheetOpen(true);
  };

  const openEdit = (sub: Subscription) => {
    setEditingId(sub.id);
    setName(sub.name);
    setAmount(String(sub.amount));
    setCurrency(sub.currency);
    setCycle(sub.cycle);
    setBillingDay(String(sub.billingDay));
    setCategory(sub.category);
    setBankName(sub.bankName || '');
    setCategoryTouched(true);
    setColor(sub.color);
    setSheetOpen(true);
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!editingId && !categoryTouched) {
      const guessed = guessSubscriptionCategory(val);
      if (guessed) setCategory(guessed);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount);
    const day = Math.min(31, Math.max(1, parseInt(billingDay, 10) || 1));
    if (!name.trim() || Number.isNaN(num) || num <= 0) return;

    const payload = {
      name: name.trim(),
      amount: num,
      currency,
      cycle,
      billingDay: day,
      category,
      bankName: bankName.trim() || undefined,
      active: true,
      color,
    };

    if (editingId) {
      const existing = subscriptions.find((s) => s.id === editingId);
      onUpdate({ ...payload, id: editingId, active: existing?.active ?? true });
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
            Abonelikler
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Aylık, 3/6/12 aylık TL, USD ve EUR aboneliklerinin yıllık maliyeti
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition-all active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Abonelik Ekle
        </button>
      </div>

      {/* Annual + Monthly Subscription Highlight */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 p-5 text-white shadow-xl shadow-emerald-950/25">
          <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/15 blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-100 uppercase tracking-wider">
              Yıllık Toplam Abonelik
            </span>
            <Repeat className="h-5 w-5 text-emerald-200" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">{formatCurrency(yearlyTotal)}</p>
          <p className="mt-1 text-xs text-emerald-100/90">
            {activeCount} aktif abonelik • 12 aylık toplam yük
          </p>
        </div>

        <div className="glass-card rounded-3xl p-5 flex flex-col justify-between">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Aylık Eşdeğer Maliyet
          </span>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(monthlyTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Kur: 1$ = {rates.USD} ₺ • 1€ = {rates.EUR} ₺
          </p>
        </div>
      </div>

      {/* Subscription Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {subscriptions.length === 0 ? (
          <div className="glass-card md:col-span-2 rounded-3xl p-10 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Henüz abonelik eklenmedi. Sağ üstten ilk aboneliğini ekleyebilirsin.
            </p>
          </div>
        ) : (
          subscriptions.map((sub) => {
            const monthlyTry = subscriptionMonthlyTRY(sub, rates);
            const yearlyTry = subscriptionYearlyTRY(sub, rates);
            const days = daysUntilBillingDay(sub.billingDay);

            return (
              <div
                key={sub.id}
                onClick={() => openEdit(sub)}
                className={`glass-card cursor-pointer hover:border-emerald-500/35 rounded-3xl p-4 transition-all ${
                  sub.active ? '' : 'opacity-50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white font-extrabold text-base shadow-md"
                      style={{ backgroundColor: sub.color }}
                    >
                      {sub.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {sub.name}
                        </p>
                        {sub.bankName && (
                          <span className="inline-flex items-center rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300 shrink-0">
                            🏦 {sub.bankName}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {CATEGORY_EMOJI[sub.category] ? `${CATEGORY_EMOJI[sub.category]} ` : ''}
                        {sub.category} • {cycleLabel(sub.cycle)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggle(sub.id);
                      }}
                      title={sub.active ? 'Duraklat' : 'Aktifleştir'}
                      className={`rounded-xl p-1.5 transition-colors ${
                        sub.active
                          ? 'text-emerald-500 hover:bg-emerald-500/10'
                          : 'text-slate-400 hover:bg-slate-500/10'
                      }`}
                    >
                      <Power className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEdit(sub);
                      }}
                      aria-label={`${sub.name} düzenle`}
                      className="rounded-xl p-1.5 text-slate-400 hover:bg-emerald-500/10 hover:text-emerald-500 transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(sub.id);
                      }}
                      aria-label={`${sub.name} sil`}
                      className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex items-end justify-between border-t border-slate-200/70 dark:border-white/[0.07] pt-3">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>
                      {sub.cycle === 'yearly'
                        ? `Yılda bir, ${sub.billingDay}. günü`
                        : sub.cycle === 'semiannual'
                        ? `6 ayda bir, ${sub.billingDay}. günü`
                        : sub.cycle === 'quarterly'
                        ? `3 ayda bir, ${sub.billingDay}. günü`
                        : `Her ayın ${sub.billingDay}. günü`}{' '}
                      ({days === 0 ? 'Bugün' : `${days}g`})
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(monthlyTry)}
                      <span className="text-xs font-normal text-slate-500">/ay</span>
                    </p>
                    <p className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      Yıllık: {formatCurrency(yearlyTry)}
                    </p>
                    {sub.currency !== 'TRY' && (
                      <p className="text-[11px] tabular-nums text-slate-400">
                        Orijinal: {formatCurrency(sub.amount, sub.currency)}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Sheet Modal */}
      <BottomSheet
        open={sheetOpen}
        title={editingId ? 'Aboneliği Düzenle' : 'Yeni Abonelik'}
        subtitle="Aylık, 3/6/12 aylık — yıllık toplam yük otomatik hesaplanır"
        onClose={() => setSheetOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editingId && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Hızlı Şablonlar
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SUB_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setName(preset.name);
                      setCategory(preset.category);
                      setCategoryTouched(true);
                      setColor(preset.color);
                      setCurrency(preset.currency);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] hover:bg-emerald-500/15 border border-slate-200/70 dark:border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: preset.color }}
                    />
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Abonelik Adı
              </label>
              <input
                type="text"
                required
                placeholder="Örn: Claude, Ev İnterneti, Cep Hattı, Netflix"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Ücret
                </label>
                <MoneyInput value={amount} onChange={setAmount} required />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Birim
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as Currency)}
                  className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-3 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="TRY">₺ TRY</option>
                  <option value="USD">$ USD</option>
                  <option value="EUR">€ EUR</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Ödeme Periyodu
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ['monthly', 'Aylık'],
                    ['quarterly', '3 Aylık'],
                    ['semiannual', '6 Aylık'],
                    ['yearly', 'Yıllık'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCycle(key)}
                    className={`rounded-xl py-2 text-xs font-bold border transition-all ${
                      cycle === key
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-slate-100 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-white/10'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Yenileme Günü (1-31)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="31"
                  placeholder="15"
                  value={billingDay}
                  onChange={(e) => setBillingDay(e.target.value.replace(/^0+/, ''))}
                  className="w-16 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1 text-center text-xs font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {QUICK_DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setBillingDay(String(d))}
                    className={`rounded-xl py-1.5 text-xs font-bold tabular-nums transition-all ${
                      billingDay === String(d)
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {d}
                  </button>
                ))}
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
                {SUBSCRIPTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_EMOJI[cat] ? `${CATEGORY_EMOJI[cat]} ` : ''}
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Ödeme Yapılan Banka / Kart
              </label>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">Belirtilmedi</option>
                {BANK_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    🏦 {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Renk:</span>
            {SUBSCRIPTION_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-7 w-7 rounded-full transition-transform ${
                  color === c
                    ? 'scale-115 ring-2 ring-offset-2 ring-emerald-500 dark:ring-offset-[#0F172A]'
                    : ''
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Renk ${c}`}
              />
            ))}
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
