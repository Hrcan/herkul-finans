import React, { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Flame,
  Pencil,
  Percent,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import { CATEGORY_EMOJI, Installment, LOAN_CATEGORIES, LoanType, Receivable } from '../types/finance';
import {
  effectiveMonthlyRate,
  formatCurrency,
  formatMonthShortTr,
  getCurrentMonthKey,
  getNextMonthKey,
  installmentFinishMonthLabel,
  installmentMonthlyPayment,
  installmentRemainingDebt,
  installmentRemainingMonths,
  installmentRemainingPrincipal,
  installmentTotalRepayment,
  totalInstallmentsMonthlyTRY,
  totalInstallmentsRemainingDebt,
  totalInstallmentsRemainingPrincipal,
} from '../utils/finance';
import { getLocalTodayISO } from '../utils/storage';
import { BottomSheet } from './BottomSheet';
import { MoneyInput } from './MoneyInput';

interface InstallmentsTabProps {
  installments: Installment[];
  receivables?: Receivable[];
  cashBalance?: number;
  onAdd: (inst: Omit<Installment, 'id'>) => void;
  onUpdate: (inst: Installment) => void;
  onIncrementPaid: (id: string) => void;
  onDelete: (id: string) => void;
  onAddReceivable?: (rec: Omit<Receivable, 'id'>) => void;
  onToggleReceivablePaid?: (id: string) => void;
  onDeleteReceivable?: (id: string) => void;
  onUpdateCashBalance?: (amount: number) => void;
}

const QUICK_MONTHS = [6, 12, 18, 24, 36, 48, 60];
const QUICK_DAYS = [1, 5, 10, 15, 20, 25];
const QUICK_BANKS = ['Halkbank', 'Ziraat Bankası', 'VakıfBank', 'İş Bankası', 'Garanti BBVA', 'Diğer'];

export const InstallmentsTab: React.FC<InstallmentsTabProps> = ({
  installments,
  receivables = [],
  cashBalance = 0,
  onAdd,
  onUpdate,
  onIncrementPaid,
  onDelete,
  onAddReceivable,
  onToggleReceivablePaid,
  onDeleteReceivable,
  onUpdateCashBalance,
}) => {
  const [viewTab, setViewTab] = useState<'debts' | 'receivables'>('debts');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [recPerson, setRecPerson] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recNote, setRecNote] = useState('');
  const [cashEdit, setCashEdit] = useState(String(cashBalance || ''));

  useEffect(() => {
    setCashEdit(String(cashBalance || ''));
  }, [cashBalance]);

  const [loanType, setLoanType] = useState<LoanType>('loan');
  const [bankName, setBankName] = useState('Halkbank');
  const [title, setTitle] = useState('');
  const [rawAmount, setRawAmount] = useState('');
  const [rawKmhLimit, setRawKmhLimit] = useState('');
  const [interestRateStr, setInterestRateStr] = useState('2,69');
  const [includeTax, setIncludeTax] = useState(true);
  const [totalMonths, setTotalMonths] = useState('12');
  const [paidMonths, setPaidMonths] = useState('0');
  const [paymentDay, setPaymentDay] = useState('15');
  const [firstPaymentMonth, setFirstPaymentMonth] = useState('');
  const [rawCustomMonthly, setRawCustomMonthly] = useState('');
  const [category, setCategory] = useState(LOAN_CATEGORIES[0]);

  const now = new Date();
  const targetMonthKey =
    now.getDate() >= 20 ? getNextMonthKey(getCurrentMonthKey()) : getCurrentMonthKey();
  const targetMonthLabel = formatMonthShortTr(targetMonthKey);

  const monthlyTotal = totalInstallmentsMonthlyTRY(installments, targetMonthKey);
  const remainingDebt = totalInstallmentsRemainingDebt(installments);
  const remainingPrincipal = totalInstallmentsRemainingPrincipal(installments);

  const activeKmhList = installments.filter((i) => i.active && i.loanType === 'kmh');
  const activeKmhCount = activeKmhList.length;
  const kmhDebtTotal = activeKmhList.reduce((s, i) => s + installmentRemainingDebt(i), 0);
  const ccYapDebtTotal = installments
    .filter((i) => i.active && i.loanType !== 'kmh' && i.category === 'Kredi Kartı / Yapılandırma')
    .reduce((s, i) => s + installmentRemainingDebt(i), 0);
  const loanDebtTotal = installments
    .filter((i) => i.active && i.loanType !== 'kmh' && i.category !== 'Kredi Kartı / Yapılandırma')
    .reduce((s, i) => s + installmentRemainingDebt(i), 0);
  const openReceivablesTotal = receivables
    .filter((r) => !r.paid)
    .reduce((s, r) => s + r.amount, 0);

  const openNew = () => {
    setEditingId(null);
    setLoanType('loan');
    setBankName('Halkbank');
    setTitle('');
    setRawAmount('');
    setRawKmhLimit('');
    setInterestRateStr('2,69');
    setIncludeTax(true);
    setTotalMonths('12');
    setPaidMonths('0');
    setPaymentDay('15');
    setFirstPaymentMonth('');
    setRawCustomMonthly('');
    setCategory(LOAN_CATEGORIES[0]);
    setSheetOpen(true);
  };

  const openEdit = (inst: Installment) => {
    setEditingId(inst.id);
    const lt: LoanType = inst.loanType ?? ((inst.interestRate ?? 0) > 0 ? 'loan' : 'installment');
    setLoanType(lt);
    setBankName(inst.bankName || 'Diğer');
    setTitle(inst.title);
    setRawAmount(String(inst.totalAmount));
    setRawKmhLimit(inst.kmhLimit ? String(inst.kmhLimit) : '');
    setInterestRateStr(
      inst.interestRate !== undefined ? String(inst.interestRate).replace('.', ',') : lt === 'kmh' ? '4,50' : '0'
    );
    setIncludeTax(inst.includeTax ?? (lt === 'loan' || lt === 'kmh'));
    setTotalMonths(String(inst.totalMonths || 12));
    setPaidMonths(String(inst.paidMonths || 0));
    setPaymentDay(String(inst.paymentDay ?? 15));
    setFirstPaymentMonth(inst.firstPaymentMonth || '');
    setRawCustomMonthly(
      inst.customMonthlyPayment && inst.customMonthlyPayment > 0
        ? String(inst.customMonthlyPayment)
        : ''
    );
    setCategory(inst.category);
    setSheetOpen(true);
  };

  const switchLoanType = (next: LoanType) => {
    setLoanType(next);
    if (next === 'kmh') {
      if (!interestRateStr || interestRateStr === '0' || interestRateStr === '2,69') {
        setInterestRateStr('4,50');
      }
      setIncludeTax(true);
      setFirstPaymentMonth('');
      setRawCustomMonthly('');
      setCategory('Kredi / Banka');
    } else if (next === 'loan') {
      if (!interestRateStr || interestRateStr === '0' || interestRateStr === '4,50') {
        setInterestRateStr('2,69');
      }
      setIncludeTax(true);
      setCategory('Kredi / Banka');
    } else {
      setInterestRateStr('0');
      setIncludeTax(false);
    }
  };

  // Live preview object
  const parsedAmt = parseFloat(rawAmount) || 0;
  const parsedLimit = parseFloat(rawKmhLimit) || 0;
  const parsedCustomMonthly = parseFloat(rawCustomMonthly) || 0;
  const parsedRate = parseFloat(interestRateStr.replace(',', '.')) || 0;
  const parsedMonths = Math.max(1, parseInt(totalMonths, 10) || 1);
  const parsedPaid = Math.min(parsedMonths, Math.max(0, parseInt(paidMonths, 10) || 0));

  const previewInst: Installment = {
    id: 'preview',
    title: title || 'Önizleme',
    loanType,
    bankName: bankName !== 'Diğer' ? bankName : undefined,
    totalAmount: parsedAmt,
    kmhLimit: loanType === 'kmh' && parsedLimit > 0 ? parsedLimit : undefined,
    interestRate: loanType === 'installment' ? 0 : parsedRate,
    includeTax: loanType === 'installment' ? false : includeTax,
    totalMonths: loanType === 'kmh' ? 0 : parsedMonths,
    paidMonths: loanType === 'kmh' ? 0 : parsedPaid,
    paymentDay: Math.min(31, Math.max(1, parseInt(paymentDay, 10) || 15)),
    firstPaymentMonth: loanType !== 'kmh' && firstPaymentMonth ? firstPaymentMonth : undefined,
    customMonthlyPayment: parsedCustomMonthly > 0 ? parsedCustomMonthly : undefined,
    startDate: getLocalTodayISO(),
    category,
    active: true,
  };

  const previewMonthly = installmentMonthlyPayment(previewInst);
  const previewRemPrincipal = installmentRemainingPrincipal(previewInst);
  const previewRemTotal = installmentRemainingDebt(previewInst);
  const previewTotalRepay = installmentTotalRepayment(previewInst);
  const previewTotalInterest = Math.max(0, previewTotalRepay - parsedAmt);
  const previewFinish = installmentFinishMonthLabel(previewInst);
  const previewEffRatePct = effectiveMonthlyRate(previewInst) * 100;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || parsedAmt <= 0) return;

    const payload: Omit<Installment, 'id'> = {
      title: title.trim(),
      loanType,
      bankName: bankName !== 'Diğer' ? bankName : undefined,
      totalAmount: parsedAmt,
      kmhLimit: loanType === 'kmh' && parsedLimit > 0 ? parsedLimit : undefined,
      interestRate: loanType === 'installment' ? 0 : parsedRate,
      includeTax: loanType === 'installment' ? false : includeTax,
      totalMonths: loanType === 'kmh' ? 0 : parsedMonths,
      paidMonths: loanType === 'kmh' ? 0 : parsedPaid,
      paymentDay: Math.min(31, Math.max(1, parseInt(paymentDay, 10) || 15)),
      firstPaymentMonth: loanType !== 'kmh' && firstPaymentMonth ? firstPaymentMonth : undefined,
      customMonthlyPayment: parsedCustomMonthly > 0 ? parsedCustomMonthly : undefined,
      startDate: getLocalTodayISO(),
      category,
      active: true,
    };

    if (editingId) {
      const existing = installments.find((i) => i.id === editingId);
      onUpdate({
        ...payload,
        id: editingId,
        startDate: existing?.startDate ?? payload.startDate,
        firstPaymentAmount: existing?.firstPaymentAmount,
        kmhBillingMonths: existing?.kmhBillingMonths,
      });
    } else {
      onAdd(payload);
    }
    setSheetOpen(false);
  };

  const handleAddReceivable = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(recAmount);
    if (!recPerson.trim() || Number.isNaN(amt) || amt <= 0) return;
    onAddReceivable?.({
      person: recPerson.trim(),
      amount: amt,
      date: getLocalTodayISO(),
      note: recNote.trim() || undefined,
      paid: false,
    });
    setRecPerson('');
    setRecAmount('');
    setRecNote('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Borçlarım & Alacaklarım
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Kredi, KMH, KK yapılandırmaları, banka nakdin ve alacakların tek ekranda
          </p>
        </div>
        {viewTab === 'debts' && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition-all active:scale-95"
          >
            <Plus className="h-4 w-4" />
            Kredi / KMH Ekle
          </button>
        )}
      </div>

      {/* Borçlarım | Nakit & Alacaklarım Switcher */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-200/80 dark:bg-white/[0.06] p-1">
        <button
          type="button"
          onClick={() => setViewTab('debts')}
          className={`rounded-xl py-2 text-xs font-bold transition-all ${
            viewTab === 'debts'
              ? 'bg-white dark:bg-emerald-500 text-slate-900 dark:text-slate-950 shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Borçlarım ({installments.filter((i) => i.active).length})
        </button>
        <button
          type="button"
          onClick={() => setViewTab('receivables')}
          className={`rounded-xl py-2 text-xs font-bold transition-all ${
            viewTab === 'receivables'
              ? 'bg-white dark:bg-emerald-500 text-slate-900 dark:text-slate-950 shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Nakit & Alacaklarım ({receivables.filter((r) => !r.paid).length})
        </button>
      </div>

      {viewTab === 'receivables' ? (
        <div className="space-y-4">
          <section className="glass-card rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Vadesiz Banka Nakit Bakiyen
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Vadesiz hesaplarındaki güncel toplam pozitif nakit (İş Bankası + Garanti vb.)
                </p>
              </div>
              <span className="text-lg font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                +{formatCurrency(cashBalance)}
              </span>
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <MoneyInput value={cashEdit} onChange={setCashEdit} suffix="₺" />
              </div>
              <button
                type="button"
                onClick={() => {
                  const val = parseFloat(cashEdit);
                  if (!Number.isNaN(val) && val >= 0) onUpdateCashBalance?.(val);
                }}
                className="rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white shrink-0"
              >
                Güncelle
              </button>
            </div>
          </section>

          <form onSubmit={handleAddReceivable} className="glass-card rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Yeni Alacak Ekle (Sana Borcu Olan Kişi)
              </h2>
              <span className="text-xs font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                Açık: +{formatCurrency(openReceivablesTotal)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                placeholder="Kişi adı (Örn: Ahmet Yılmaz)"
                value={recPerson}
                onChange={(e) => setRecPerson(e.target.value)}
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <MoneyInput value={recAmount} onChange={setRecAmount} required suffix="₺" />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Not (İsteğe bağlı — örn: Elden borç verildi)"
                value={recNote}
                onChange={(e) => setRecNote(e.target.value)}
                className="flex-1 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white shrink-0"
              >
                <Plus className="h-3.5 w-3.5" /> Ekle
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {receivables.length === 0 ? (
              <div className="glass-card rounded-3xl p-8 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Henüz kayıtlı alacağın yok. Birinden geri alacağın para varsa yukarıdan ekleyebilirsin; Ana Ekrandaki &ldquo;Nakit & Alacakların&rdquo; kartına otomatik yansır.
                </p>
              </div>
            ) : (
              receivables.map((rec) => (
                <div
                  key={rec.id}
                  className={`glass-card rounded-2xl px-4 py-3 flex items-center justify-between gap-3 ${
                    rec.paid ? 'opacity-55' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-bold text-slate-900 dark:text-white truncate ${
                        rec.paid ? 'line-through' : ''
                      }`}
                    >
                      {rec.person}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {rec.date}
                      {rec.note ? ` • ${rec.note}` : ''}
                      {rec.paid ? ' • Tahsil edildi' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 mr-1">
                      +{formatCurrency(rec.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleReceivablePaid?.(rec.id)}
                      className="rounded-xl p-1.5 text-emerald-500 hover:bg-emerald-500/10"
                      title={rec.paid ? 'Açık yap' : 'Tahsil edildi işaretle'}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReceivable?.(rec.id)}
                      className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <>
          {/* 3-Card Debt Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500/20 via-amber-500/10 to-orange-500/5 border border-amber-500/30 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600 dark:text-amber-200/80 uppercase tracking-wider">
                  Faiz Dahil Toplam Borç
                </span>
                <CreditCard className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(remainingDebt)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {activeKmhCount > 0
                  ? `Tüm kalan taksitler + ${activeKmhCount} KMH`
                  : 'Tüm kalan taksitler'}
              </p>
            </div>

            <div className="glass-card rounded-3xl p-4">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Kalan Anapara + KMH
              </span>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(remainingPrincipal)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Güncel banka ekstre anaparası
              </p>
            </div>

            <div className="glass-card rounded-3xl p-4">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                {targetMonthLabel} Yükü
              </span>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                {formatCurrency(monthlyTotal)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {targetMonthLabel} aktif taksit + KMH faizi
              </p>
            </div>
          </div>

          {/* 3-Type Debt Breakdown Strip */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 px-2.5 py-2">
              <p className="text-[10px] font-bold text-rose-600 dark:text-rose-300">KMH Borcu</p>
              <p className="text-xs sm:text-sm font-extrabold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(kmhDebtTotal)}
              </p>
            </div>
            <div className="rounded-2xl bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-2">
              <p className="text-[10px] font-bold text-indigo-600 dark:text-indigo-300">Bireysel Kredi</p>
              <p className="text-xs sm:text-sm font-extrabold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(loanDebtTotal)}
              </p>
            </div>
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 px-2.5 py-2">
              <p className="text-[10px] font-bold text-amber-700 dark:text-amber-300">KK Yapılandırma</p>
              <p className="text-xs sm:text-sm font-extrabold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(ccYapDebtTotal)}
              </p>
            </div>
          </div>

      {/* Loan / KMH List */}
      <div className="space-y-3">
        {installments.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Aktif kredi, KMH veya taksit kaydı bulunmuyor.
            </p>
          </div>
        ) : (
          installments.map((inst) => {
            const isKmh = inst.loanType === 'kmh';
            const monthly = installmentMonthlyPayment(inst);
            const remMonths = installmentRemainingMonths(inst);
            const remDebt = installmentRemainingDebt(inst);
            const remPrincipal = installmentRemainingPrincipal(inst);
            const finishLabel = installmentFinishMonthLabel(inst);
            const hasInterest = (inst.interestRate ?? 0) > 0;

            if (isKmh) {
              const limit = inst.kmhLimit || inst.totalAmount;
              const usagePct = limit > 0 ? Math.min(100, Math.round((inst.totalAmount / limit) * 100)) : 100;
              const isQuarterlyKmh = Boolean(inst.kmhBillingMonths && inst.kmhBillingMonths.length > 0);
              const quarterlyAmt = isQuarterlyKmh
                ? monthly * (12 / inst.kmhBillingMonths!.length)
                : monthly;

              return (
                <div
                  key={inst.id}
                  onClick={() => openEdit(inst)}
                  className="glass-card cursor-pointer hover:border-rose-500/40 transition-all rounded-3xl p-4 border-l-4 border-l-rose-500"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-500">
                        <Flame className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {inst.title}
                          </p>
                          <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                            KMH
                          </span>
                          {inst.bankName && (
                            <span className="rounded-md bg-slate-200/80 dark:bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                              {inst.bankName}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {isQuarterlyKmh ? (
                            <>
                              3 ayda bir ({inst.kmhBillingMonths!.join(', ')}. ay):{' '}
                              <span className="font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                                {formatCurrency(quarterlyAmt)}
                              </span>
                            </>
                          ) : (
                            <>
                              Aylık faiz:{' '}
                              <span className="font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                                {formatCurrency(monthly)}/ay
                              </span>
                            </>
                          )}
                          {hasInterest ? ` • %${String(inst.interestRate).replace('.', ',')}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEdit(inst);
                        }}
                        aria-label={`${inst.title} düzenle`}
                        className="rounded-xl p-1.5 text-slate-400 hover:bg-emerald-500/10 hover:text-emerald-500"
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
                        className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="h-2 w-full rounded-full bg-slate-200/70 dark:bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-500"
                        style={{ width: `${Math.max(4, usagePct)}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>
                        Kullanılan: <strong className="text-slate-900 dark:text-white">{formatCurrency(inst.totalAmount)}</strong>
                        {inst.kmhLimit ? ` / ${formatCurrency(inst.kmhLimit)} (%${usagePct})` : ''}
                      </span>
                      <span className="font-semibold text-rose-600 dark:text-rose-400">
                        Yıllık faiz: {formatCurrency(monthly * 12)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }

            const pct = Math.min(100, Math.round((inst.paidMonths / Math.max(1, inst.totalMonths)) * 100));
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
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {inst.title}
                        </p>
                        {inst.bankName && (
                          <span className="rounded-md bg-slate-200/80 dark:bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                            {inst.bankName}
                          </span>
                        )}
                        {hasInterest && (
                          <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            %{String(inst.interestRate).replace('.', ',')}
                          </span>
                        )}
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
                      className="rounded-xl p-1.5 text-slate-400 hover:bg-emerald-500/10 hover:text-emerald-500"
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
                      className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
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
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>%{pct} ({remMonths} ay kaldı)</span>
                    <div className="flex items-center gap-2.5">
                      {hasInterest && (
                        <span>
                          Anapara: <strong className="text-slate-800 dark:text-slate-200">{formatCurrency(remPrincipal)}</strong>
                        </span>
                      )}
                      <span>
                        Kalan: <strong className="text-slate-900 dark:text-white">{formatCurrency(remDebt)}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {!done && (
                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                      <Calendar className="h-3 w-3 text-amber-500" />
                      Bitiş: <strong className="text-slate-900 dark:text-white">{finishLabel}</strong>
                      {inst.paymentDay ? ` • Ayın ${inst.paymentDay}. günü` : ''}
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
        </>
      )}

      {/* Bottom Sheet Modal */}
      <BottomSheet
        open={sheetOpen}
        title={editingId ? 'Kredi / KMH Düzenle' : 'Yeni Kredi, KMH veya Taksit'}
        subtitle="Faiz oranı, KKDF+BSMV vergisi ve ödenen taksit otomatik hesaplanır"
        onClose={() => setSheetOpen(false)}
        footer={
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="flex-1 rounded-2xl bg-slate-100 dark:bg-slate-800 py-3 text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              form="installment-form"
              className="flex-1 rounded-2xl bg-emerald-600 hover:bg-emerald-500 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/20"
            >
              {editingId ? 'Güncelle' : 'Kaydet'}
            </button>
          </div>
        }
      >
        <form id="installment-form" onSubmit={handleSubmit} className="space-y-4">
          {/* 3-Mode Selector */}
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1">
            {(
              [
                ['loan', 'Faizli Kredi'],
                ['kmh', 'KMH / Ek Hesap'],
                ['installment', '%0 Taksit'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => switchLoanType(key)}
                className={`rounded-xl py-2 text-xs font-bold transition-all ${
                  loanType === key
                    ? key === 'kmh'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Bank Quick Chips */}
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <Building2 className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Banka
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_BANKS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBankName(b)}
                  className={`rounded-full px-3 py-1 text-xs font-bold border transition-all ${
                    bankName === b
                      ? 'bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950 border-transparent'
                      : 'bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-white/10'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Başlık
              </label>
              <input
                type="text"
                required
                placeholder={
                  loanType === 'kmh'
                    ? 'Örn: Halkbank KMH, Ziraat Ek Hesap'
                    : loanType === 'loan'
                    ? 'Örn: İhtiyaç Kredisi 1, Bireysel Yapılandırma'
                    : 'Örn: Telefon Taksiti'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Principal / KMH Used Amount */}
            <div className={loanType === 'kmh' ? 'grid grid-cols-2 gap-2.5' : ''}>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {loanType === 'kmh'
                    ? 'Kullanılan Borç (₺)'
                    : loanType === 'loan'
                    ? 'Kredi Tutarı / Anapara (₺)'
                    : 'Toplam Tutar (₺)'}
                </label>
                <MoneyInput value={rawAmount} onChange={setRawAmount} required suffix="₺" />
              </div>

              {loanType === 'kmh' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    KMH Limiti (₺)
                  </label>
                  <MoneyInput value={rawKmhLimit} onChange={setRawKmhLimit} placeholder="Opsiyonel" suffix="₺" />
                </div>
              )}
            </div>

            {/* Interest Rate + KKDF/BSMV Toggle for Loan & KMH */}
            {loanType !== 'installment' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Aylık Faiz Oranı (%)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="2,69"
                        value={interestRateStr}
                        onChange={(e) => setInterestRateStr(e.target.value.replace(/[^0-9.,]/g, ''))}
                        className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 pr-9 py-3 text-sm font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <Percent className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] px-3 py-3 border border-slate-200/70 dark:border-white/10">
                    <input
                      type="checkbox"
                      checked={includeTax}
                      onChange={(e) => setIncludeTax(e.target.checked)}
                      className="h-4 w-4 rounded accent-emerald-500 shrink-0"
                    />
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 leading-tight">
                      KKDF+BSMV (%30) dahil
                    </span>
                  </label>
                </div>
                {parsedRate > 0 && includeTax && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Vergiler dahil efektif aylık oran: <strong>%{previewEffRatePct.toFixed(2).replace('.', ',')}</strong>
                  </p>
                )}
              </div>
            )}

            {/* KMH Payment Day & Optional Fixed Monthly Interest */}
            {loanType === 'kmh' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Faiz Kesim Günü (1-31)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="31"
                    placeholder="1"
                    value={paymentDay}
                    onChange={(e) => setPaymentDay(e.target.value.replace(/^0+/, ''))}
                    className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-2.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Sabit Aylık Faiz (Opsiyonel)
                  </label>
                  <MoneyInput
                    value={rawCustomMonthly}
                    onChange={setRawCustomMonthly}
                    placeholder="Oto hesapla"
                    suffix="₺"
                  />
                </div>
              </div>
            )}

            {/* Term, Paid Months, Payment Day (hidden for KMH) */}
            {loanType !== 'kmh' && (
              <>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Toplam Vade (Ay)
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

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Ödenen Taksit Sayısı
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
                      onChange={(e) => setPaidMonths(e.target.value.replace(/^0+(?=\d)/, ''))}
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

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      İlk Ödeme Ayı (Opsiyonel)
                    </label>
                    <input
                      type="month"
                      value={firstPaymentMonth}
                      onChange={(e) => setFirstPaymentMonth(e.target.value)}
                      className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Sabit Taksit Tutarı (Opsiyonel)
                    </label>
                    <MoneyInput
                      value={rawCustomMonthly}
                      onChange={setRawCustomMonthly}
                      placeholder="Oto hesapla"
                      suffix="₺"
                    />
                  </div>
                </div>
              </>
            )}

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

          {/* Live Bank Amortization / KMH Preview Card */}
          {parsedAmt > 0 && (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 space-y-2 text-xs tabular-nums">
              {loanType === 'kmh' ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-700 dark:text-slate-200">
                    Aylık KMH Faizi:{' '}
                    <strong className="text-rose-600 dark:text-rose-400">
                      {formatCurrency(previewMonthly)}/ay
                    </strong>
                  </span>
                  <span className="text-slate-700 dark:text-slate-200">
                    Yıllık Faiz: <strong>{formatCurrency(previewMonthly * 12)}</strong>
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-700 dark:text-slate-200">
                      Aylık Taksit:{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400 text-sm">
                        {formatCurrency(previewMonthly)}
                      </strong>
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Bitiş: <strong>{previewFinish}</strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-emerald-500/15 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>
                      Kalan Anapara: <strong className="text-slate-900 dark:text-white">{formatCurrency(previewRemPrincipal)}</strong>
                    </span>
                    <span>
                      Kalan Ödeme: <strong className="text-slate-900 dark:text-white">{formatCurrency(previewRemTotal)}</strong>
                    </span>
                    {previewTotalInterest > 0 && (
                      <span>
                        Toplam Faiz+Vergi: <strong>{formatCurrency(previewTotalInterest)}</strong>
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </form>
      </BottomSheet>
    </div>
  );
};
