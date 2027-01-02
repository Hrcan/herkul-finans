import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  FolderKanban,
  Info,
  Link2,
  List,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  BANK_OPTIONS,
  CreditCardExpense,
  CustomCategory,
  InternalTransfer,
  PaymentGroup,
  Transaction,
  TransactionFrequency,
  TransactionType,
} from '../types/finance';
import {
  classifyExpenseBucket,
  formatCurrency,
  frequencyLabel,
  getAllCategories,
  getCategoryEmoji,
  getMonthKey,
  getTransactionFrequency,
  guessExpenseCategory,
  occursInMonth,
  transactionMonthlyEquivalent,
} from '../utils/finance';
import { getLocalTodayISO } from '../utils/storage';
import { BottomSheet } from './BottomSheet';
import {
  CreditCardDetailView,
  InternalTransfersView,
  PlatformsDetailView,
} from './ExtraViews';
import { PaymentGroupsView } from './PaymentGroupsView';
import { MoneyInput } from './MoneyInput';

type SubTabKey = 'main' | 'groups' | 'cc' | 'platforms' | 'transfers';

interface TransactionsTabProps {
  transactions: Transaction[];
  internalTransfers?: InternalTransfer[];
  creditCardExpenses?: CreditCardExpense[];
  paymentGroups?: PaymentGroup[];
  customCategories?: CustomCategory[];
  categoryBudgets?: Record<string, number>;
  subTab?: SubTabKey;
  onSubTabChange?: (next: SubTabKey) => void;
  autoOpenAdd?: boolean;
  onAutoOpenHandled?: () => void;
  onAdd: (tx: Omit<Transaction, 'id'>) => void;
  onUpdate: (tx: Transaction) => void;
  onDelete: (id: string) => void;
  onBulkUpdateCategory?: (matchTitle: string, nextCategory: string, txType: TransactionType) => void;
  onUpdateCategoryBudget?: (category: string, limit: number) => void;
  onAddGroup?: (group: Omit<PaymentGroup, 'id' | 'createdAt'>) => void;
  onUpdateGroup?: (group: PaymentGroup) => void;
  onDeleteGroup?: (id: string) => void;
  onToggleTxGroup?: (txId: string, groupId: string | undefined) => void;
}

const FREQUENCY_OPTIONS: { key: TransactionFrequency; label: string }[] = [
  { key: 'once', label: 'Tek Sefer' },
  { key: 'monthly', label: 'Aylık' },
  { key: 'quarterly', label: '3 Aylık' },
  { key: 'semiannual', label: '6 Aylık' },
  { key: 'yearly', label: 'Yıllık' },
];

const QUICK_TEMPLATES: {
  label: string;
  emoji: string;
  title: string;
  category: string;
  type: TransactionType;
  frequency: TransactionFrequency;
}[] = [
  { label: 'Maaş', emoji: '💼', title: 'Maaş', category: 'Maaş', type: 'income', frequency: 'once' },
  { label: 'Elektrik', emoji: '⚡', title: 'Elektrik Faturası', category: 'Faturalar', type: 'expense', frequency: 'once' },
  { label: 'Doğalgaz', emoji: '🔥', title: 'Doğalgaz Faturası', category: 'Faturalar', type: 'expense', frequency: 'once' },
  { label: 'Akaryakıt', emoji: '⛽', title: 'Akaryakıt', category: 'Akaryakıt', type: 'expense', frequency: 'once' },
  { label: 'Otopark/HGS', emoji: '🅿️', title: 'Otopark / HGS', category: 'Ulaşım & Otopark', type: 'expense', frequency: 'once' },
  { label: 'Yemek', emoji: '🍽️', title: 'Yemek', category: 'Yemek & Kafe', type: 'expense', frequency: 'once' },
  { label: 'Market', emoji: '🛒', title: 'Market', category: 'Market & Gıda', type: 'expense', frequency: 'once' },
  { label: 'Eczane', emoji: '💊', title: 'Eczane / İlaç', category: 'İlaç / Eczane', type: 'expense', frequency: 'once' },
  { label: 'Yatırım', emoji: '📈', title: 'Yatırım / Altın', category: 'Yatırım / Birikim', type: 'expense', frequency: 'once' },
];

const INITIAL_VISIBLE = 30;

const MONTH_NAMES_TR = [
  'Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz',
  'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara',
];

function formatMonthKeyTR(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const idx = parseInt(m, 10) - 1;
  if (Number.isNaN(idx) || idx < 0 || idx > 11) return monthKey;
  return `${MONTH_NAMES_TR[idx]} ${y}`;
}

export const TransactionsTab: React.FC<TransactionsTabProps> = ({
  transactions,
  internalTransfers = [],
  creditCardExpenses = [],
  paymentGroups = [],
  customCategories = [],
  categoryBudgets = {},
  subTab: controlledSubTab,
  onSubTabChange,
  autoOpenAdd,
  onAutoOpenHandled,
  onAdd,
  onUpdate,
  onDelete,
  onBulkUpdateCategory,
  onUpdateCategoryBudget,
  onAddGroup,
  onUpdateGroup,
  onDeleteGroup,
  onToggleTxGroup,
}) => {
  const [internalSubTab, setInternalSubTab] = useState<SubTabKey>('main');
  const subTab = controlledSubTab ?? internalSubTab;
  const setSubTab = (next: SubTabKey) => {
    setInternalSubTab(next);
    onSubTabChange?.(next);
  };

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [originalCategory, setOriginalCategory] = useState<string>('');
  const [bulkApplySimilar, setBulkApplySimilar] = useState(false);
  const [catPickerQuery, setCatPickerQuery] = useState('');

  // Budget limit modal state
  const [budgetModalCat, setBudgetModalCat] = useState<string | null>(null);
  const [budgetModalAmount, setBudgetModalAmount] = useState('');

  // Filters & view mode
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [viewMode, setViewMode] = useState<'grouped' | 'list'>('grouped');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [listLimit, setListLimit] = useState(INITIAL_VISIBLE);
  const [groupLimits, setGroupLimits] = useState<Record<string, number>>({});

  useEffect(() => {
    setListLimit(INITIAL_VISIBLE);
  }, [filter, selectedCategory, selectedMonth, searchQuery, viewMode]);

  const expenseCategories = useMemo(
    () => getAllCategories('expense', customCategories),
    [customCategories]
  );
  const incomeCategories = useMemo(
    () => getAllCategories('income', customCategories),
    [customCategories]
  );

  const groupNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of paymentGroups) map.set(g.id, g.name);
    return map;
  }, [paymentGroups]);

  // Form state
  const [type, setType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(expenseCategories[0]);
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [date, setDate] = useState(() => getLocalTodayISO());
  const [frequency, setFrequency] = useState<TransactionFrequency>('once');
  const [bankName, setBankName] = useState('');
  const [groupId, setGroupId] = useState<string>('');
  const [note, setNote] = useState('');

  const categories = type === 'income' ? incomeCategories : expenseCategories;

  const filteredPickerCategories = useMemo(() => {
    const q = catPickerQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return categories;
    return categories.filter((c) => c.toLocaleLowerCase('tr-TR').includes(q));
  }, [categories, catPickerQuery]);

  // Count how many OTHER transactions share the same normalized title (for 1-tap bulk category update)
  const matchingSimilarCount = useMemo(() => {
    if (!editingId || !title.trim() || category === originalCategory) return 0;
    const needle = title.trim().toLocaleLowerCase('tr-TR');
    return transactions.filter(
      (t) =>
        t.id !== editingId &&
        t.type === type &&
        t.title.trim().toLocaleLowerCase('tr-TR') === needle &&
        t.category !== category
    ).length;
  }, [editingId, title, category, originalCategory, transactions, type]);

  const applyTemplate = (tpl: (typeof QUICK_TEMPLATES)[number]) => {
    setType(tpl.type);
    setTitle(tpl.title);
    setCategory(tpl.category);
    setCategoryTouched(true);
    setFrequency(tpl.frequency);
  };

  const openNew = () => {
    setEditingId(null);
    setOriginalCategory('');
    setBulkApplySimilar(false);
    setCatPickerQuery('');
    setType('expense');
    setTitle('');
    setAmount('');
    setCategory(expenseCategories[0]);
    setCategoryTouched(false);
    setDate(getLocalTodayISO());
    setFrequency('once');
    setBankName('');
    setGroupId('');
    setNote('');
    setSheetOpen(true);
  };

  useEffect(() => {
    if (autoOpenAdd) {
      openNew();
      onAutoOpenHandled?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenAdd]);

  const openEdit = (tx: Transaction) => {
    setEditingId(tx.id);
    setOriginalCategory(tx.category);
    setBulkApplySimilar(false);
    setCatPickerQuery('');
    setType(tx.type);
    setTitle(tx.title);
    setAmount(String(tx.amount));
    setCategory(tx.category);
    setCategoryTouched(true);
    setDate(tx.date);
    setFrequency(getTransactionFrequency(tx));
    setBankName(tx.bankName || '');
    setGroupId(tx.groupId || '');
    setNote(tx.note || '');
    setSheetOpen(true);
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setCategory(nextType === 'income' ? incomeCategories[0] : expenseCategories[0]);
    setCategoryTouched(false);
    setCatPickerQuery('');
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
      bankName: bankName.trim() || undefined,
      groupId: groupId || undefined,
      note: note.trim() || undefined,
    };

    if (editingId) {
      if (bulkApplySimilar && matchingSimilarCount > 0 && onBulkUpdateCategory) {
        onBulkUpdateCategory(title.trim(), category, type);
      }
      onUpdate({ ...payload, id: editingId });
    } else {
      onAdd(payload);
    }
    setSheetOpen(false);
  };

  const openBudgetModal = (cat: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setBudgetModalCat(cat);
    const existing = categoryBudgets[cat];
    setBudgetModalAmount(existing ? String(existing) : '');
  };

  const saveBudgetModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!budgetModalCat || !onUpdateCategoryBudget) return;
    const val = parseFloat(budgetModalAmount);
    onUpdateCategoryBudget(budgetModalCat, Number.isNaN(val) || val <= 0 ? 0 : val);
    setBudgetModalCat(null);
  };

  // Available months for dropdown
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      if (tx.date && tx.date.length >= 7) {
        set.add(getMonthKey(tx.date));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  // Base filtered transactions (type + month + search) BEFORE category chip selection
  const baseFiltered = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    const selectedYear = selectedMonth !== 'ALL' ? parseInt(selectedMonth.slice(0, 4), 10) : 0;
    const selectedMonthIdx =
      selectedMonth !== 'ALL' ? (parseInt(selectedMonth.slice(5, 7), 10) || 1) - 1 : 0;
    return transactions
      .filter((t) => (filter === 'all' ? true : t.type === filter))
      .filter((t) => {
        if (selectedMonth === 'ALL') return true;
        return occursInMonth(t, selectedYear, selectedMonthIdx);
      })
      .filter((t) => {
        if (!q) return true;
        return (
          t.title.toLocaleLowerCase('tr-TR').includes(q) ||
          t.category.toLocaleLowerCase('tr-TR').includes(q) ||
          (t.bankName && t.bankName.toLocaleLowerCase('tr-TR').includes(q)) ||
          (t.note && t.note.toLocaleLowerCase('tr-TR').includes(q))
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, filter, selectedMonth, searchQuery]);

  // Category chips with totals computed from baseFiltered
  const categoryChips = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const tx of baseFiltered) {
      const prev = map.get(tx.category) ?? { count: 0, total: 0 };
      prev.count += 1;
      prev.total += tx.amount;
      map.set(tx.category, prev);
    }
    return Array.from(map.entries())
      .map(([name, info]) => ({ name, ...info }))
      .sort((a, b) => b.total - a.total);
  }, [baseFiltered]);

  // Final filtered transactions including category filter
  const filtered = useMemo(() => {
    if (selectedCategory === 'ALL') return baseFiltered;
    return baseFiltered.filter((t) => t.category === selectedCategory);
  }, [baseFiltered, selectedCategory]);

  // Grouped by category for accordion view
  const groupedCategories = useMemo(() => {
    const map = new Map<
      string,
      { category: string; items: Transaction[]; totalExpense: number; totalIncome: number; totalAbs: number }
    >();
    for (const tx of filtered) {
      const existing = map.get(tx.category) ?? {
        category: tx.category,
        items: [],
        totalExpense: 0,
        totalIncome: 0,
        totalAbs: 0,
      };
      existing.items.push(tx);
      if (tx.type === 'income') existing.totalIncome += tx.amount;
      else existing.totalExpense += tx.amount;
      existing.totalAbs += tx.amount;
      map.set(tx.category, existing);
    }
    const groups = Array.from(map.values()).sort((a, b) => b.totalAbs - a.totalAbs);
    const grandExpense = groups.reduce((s, g) => s + g.totalExpense, 0);
    return { groups, grandExpense };
  }, [filtered]);

  const filteredTotals = useMemo(() => {
    let inc = 0;
    let salaryInc = 0;
    let borrowingInc = 0;
    let exp = 0;
    let consumptionExp = 0;
    let debtExp = 0;
    let investTransferExp = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') {
        inc += tx.amount;
        if (tx.category === 'Maaş' || tx.category === 'Prim / İkramiye') {
          salaryInc += tx.amount;
        } else if (tx.category === 'Kredi / Nakit Avans') {
          borrowingInc += tx.amount;
        }
      } else {
        exp += tx.amount;
        const b = classifyExpenseBucket(tx.category);
        if (b === 'consumption') consumptionExp += tx.amount;
        else if (b === 'debt') debtExp += tx.amount;
        else investTransferExp += tx.amount;
      }
    }
    return { inc, salaryInc, borrowingInc, exp, consumptionExp, debtExp, investTransferExp };
  }, [filtered]);

  const hasActiveSubFilter =
    selectedCategory !== 'ALL' || selectedMonth !== 'ALL' || searchQuery.trim().length > 0;

  const toggleCategory = (cat: string) => {
    setExpandedCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const renderTransactionRow = (tx: Transaction) => {
    const freq = getTransactionFrequency(tx);
    const isPeriodicNonMonthly =
      freq === 'quarterly' || freq === 'semiannual' || freq === 'yearly';

    return (
      <div
        key={tx.id}
        onClick={() => openEdit(tx)}
        className="glass-card cursor-pointer hover:border-emerald-500/35 transition-all flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-white/[0.06] text-base">
            {getCategoryEmoji(tx.category, customCategories)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {tx.title}
              </p>
              {tx.bankName && (
                <span className="inline-flex items-center rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300 shrink-0">
                  🏦 {tx.bankName}
                </span>
              )}
              {freq !== 'once' && (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                  <RefreshCw className="h-2.5 w-2.5" />
                  {frequencyLabel(freq)}
                </span>
              )}
              {tx.groupId && groupNameMap.get(tx.groupId) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSubTab('groups');
                  }}
                  className="inline-flex items-center gap-0.5 rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-300 shrink-0 max-w-[140px] truncate"
                >
                  <Link2 className="h-2.5 w-2.5 shrink-0" />
                  <span className="truncate">{groupNameMap.get(tx.groupId)}</span>
                </button>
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

        <div className="flex items-center gap-1 shrink-0">
          <p
            className={`text-sm font-extrabold tabular-nums mr-1 ${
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
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Gelir & Giderler
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Kategorilere göre gruplanmış harcamaların, bağlı ödemelerin ve düzenli hareketlerin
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

      {/* 5-View Sub-Tab Switcher */}
      <div className="grid grid-cols-5 gap-1 rounded-2xl bg-slate-200/80 dark:bg-white/[0.06] p-1">
        {(
          [
            ['main', 'İşlem'],
            ['groups', paymentGroups.length > 0 ? `Grup (${paymentGroups.length})` : 'Gruplar'],
            ['cc', 'KK'],
            ['platforms', 'Platform'],
            ['transfers', 'Transfer'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setSubTab(k)}
            className={`rounded-xl py-2 px-1 text-[10px] sm:text-xs font-bold transition-all truncate ${
              subTab === k
                ? 'bg-white dark:bg-emerald-500 text-slate-900 dark:text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {subTab === 'groups' ? (
        <PaymentGroupsView
          groups={paymentGroups}
          transactions={transactions}
          customCategories={customCategories}
          onAddGroup={(g) => onAddGroup?.(g)}
          onUpdateGroup={(g) => onUpdateGroup?.(g)}
          onDeleteGroup={(id) => onDeleteGroup?.(id)}
          onToggleTxGroup={(txId, gId) => onToggleTxGroup?.(txId, gId)}
        />
      ) : subTab === 'cc' ? (
        <CreditCardDetailView
          items={creditCardExpenses}
          customCategories={customCategories}
        />
      ) : subTab === 'platforms' ? (
        <PlatformsDetailView
          transactions={transactions}
          creditCardExpenses={creditCardExpenses}
        />
      ) : subTab === 'transfers' ? (
        <InternalTransfersView transfers={internalTransfers} />
      ) : (
        <>
          {/* Clear Selected-Period Summary Strip */}
      <div className="grid grid-cols-2 gap-3">
        <div className="glass-card rounded-3xl p-4">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {selectedMonth === 'ALL' ? 'Tüm Dönem Giriş' : `${formatMonthKeyTR(selectedMonth)} Giriş`}
          </p>
          <p className="mt-1 text-lg sm:text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
            +{formatCurrency(filteredTotals.inc)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredTotals.salaryInc > 0
              ? `Maaş/Prim: +${formatCurrency(filteredTotals.salaryInc)}`
              : `${filtered.filter((t) => t.type === 'income').length} giriş kaydı`}
            {filteredTotals.borrowingInc > 0
              ? ` • Kredi/Avans: +${formatCurrency(filteredTotals.borrowingInc)}`
              : ''}
          </p>
        </div>

        <div className="glass-card rounded-3xl p-4">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {selectedMonth === 'ALL' ? 'Tüm Dönem Çıkış' : `${formatMonthKeyTR(selectedMonth)} Çıkış`}
          </p>
          <p className="mt-1 text-lg sm:text-xl font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
            -{formatCurrency(filteredTotals.exp)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Net:{' '}
            <strong
              className={
                filteredTotals.inc - filteredTotals.exp >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }
            >
              {filteredTotals.inc - filteredTotals.exp >= 0 ? '+' : ''}
              {formatCurrency(filteredTotals.inc - filteredTotals.exp)}
            </strong>
          </p>
        </div>
      </div>

      {/* CPA 3-Bucket Breakdown Strip: Gerçek Tüketim vs Borç & Kredi vs Yatırım & Transfer */}
      {filteredTotals.exp > 0 && (
        <div className="grid grid-cols-3 gap-2">
          <div className="glass-card rounded-2xl px-3 py-2">
            <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 truncate">
              🛍️ Tüketim
            </p>
            <p className="text-xs sm:text-sm font-extrabold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {formatCurrency(filteredTotals.consumptionExp)}
            </p>
          </div>
          <div className="glass-card rounded-2xl px-3 py-2">
            <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400 truncate">
              🏦 Borç & Kredi
            </p>
            <p className="text-xs sm:text-sm font-extrabold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {formatCurrency(filteredTotals.debtExp)}
            </p>
          </div>
          <div className="glass-card rounded-2xl px-3 py-2">
            <p className="text-[10px] font-bold text-teal-600 dark:text-teal-400 truncate">
              📈 Yatırım & Transfer
            </p>
            <p className="text-xs sm:text-sm font-extrabold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {formatCurrency(filteredTotals.investTransferExp)}
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 rounded-2xl bg-sky-500/10 border border-sky-500/20 px-3.5 py-2.5 text-[11px] text-sky-700 dark:text-sky-300">
        <Info className="h-3.5 w-3.5 shrink-0" />
        <span>
          Dijital aboneliklerini <strong>Abonelik</strong> sekmesinden, kredilerini{' '}
          <strong>Kredi & Taksit</strong> sekmesinden ekle — çift sayılmasın.
        </span>
      </div>

      {/* Type Filter + View Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(
            [
              ['all', 'Tümü'],
              ['expense', 'Giderler'],
              ['income', 'Gelirler'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setFilter(key);
                setSelectedCategory('ALL');
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                filter === key
                  ? 'bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950 shadow-sm'
                  : 'glass-card text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/80 dark:bg-white/[0.06] p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('grouped')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all ${
              viewMode === 'grouped'
                ? 'bg-white dark:bg-emerald-500 text-slate-900 dark:text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" />
            Kategoriler
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all ${
              viewMode === 'list'
                ? 'bg-white dark:bg-emerald-500 text-slate-900 dark:text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Liste
          </button>
        </div>
      </div>

      {/* Search + Month Filter Row */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div className="relative sm:col-span-8">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="İşlem, kişi veya kategori ara..."
            className="w-full rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] pl-10 pr-9 py-2.5 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Aramayı temizle"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="sm:col-span-4">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Ay filtresi"
            className="w-full rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="ALL">Tüm Aylar ({transactions.length})</option>
            {availableMonths.map((mk) => (
              <option key={mk} value={mk}>
                {formatMonthKeyTR(mk)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Scrollable Category Filter Chips */}
      {categoryChips.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all border ${
              selectedCategory === 'ALL'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-slate-100 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-white/10'
            }`}
          >
            Tümü ({baseFiltered.length})
          </button>
          {categoryChips.map((chip) => {
            const active = selectedCategory === chip.name;
            return (
              <button
                key={chip.name}
                type="button"
                onClick={() => setSelectedCategory(active ? 'ALL' : chip.name)}
                className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all border ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-slate-100 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-white/10'
                }`}
              >
                <span>{getCategoryEmoji(chip.name, customCategories)}</span>
                <span>{chip.name}</span>
                <span className={active ? 'text-emerald-100' : 'text-slate-400'}>
                  ({chip.count})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Filter Subtotal Banner */}
      {hasActiveSubFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              Seçili Toplam ({filtered.length} işlem):
            </span>
            {filteredTotals.exp > 0 && (
              <span className="font-extrabold text-rose-600 dark:text-rose-400">
                -{formatCurrency(filteredTotals.exp)}
              </span>
            )}
            {filteredTotals.inc > 0 && (
              <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                +{formatCurrency(filteredTotals.inc)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('ALL');
              setSelectedMonth('ALL');
              setSearchQuery('');
            }}
            className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            Filtreyi Temizle
          </button>
        </div>
      )}

      {/* Main Content: Grouped Category Folders OR Flat List */}
      {filtered.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Bu filtrede kayıt bulunmuyor.
          </p>
        </div>
      ) : viewMode === 'grouped' && selectedCategory === 'ALL' ? (
        <div className="space-y-3">
          {groupedCategories.groups.map((grp) => {
            const isOpen = Boolean(expandedCategories[grp.category]);
            const isExpenseGroup = grp.totalExpense >= grp.totalIncome;
            const sharePct =
              isExpenseGroup && groupedCategories.grandExpense > 0
                ? Math.round((grp.totalExpense / groupedCategories.grandExpense) * 100)
                : 0;
            const grpLimit = groupLimits[grp.category] ?? INITIAL_VISIBLE;
            const visibleItems = grp.items.slice(0, grpLimit);
            const remaining = grp.items.length - visibleItems.length;
            const monthlyBudget = isExpenseGroup ? categoryBudgets[grp.category] : undefined;
            const effectiveBudgetCompare =
              selectedMonth === 'ALL'
                ? grp.totalExpense / Math.max(1, availableMonths.length)
                : grp.totalExpense;
            const budgetPct =
              monthlyBudget && monthlyBudget > 0
                ? Math.round((effectiveBudgetCompare / monthlyBudget) * 100)
                : 0;

            return (
              <div key={grp.category} className="glass-card rounded-3xl overflow-hidden">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleCategory(grp.category)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleCategory(grp.category);
                    }
                  }}
                  className="w-full cursor-pointer px-4 py-3.5 text-left transition-colors hover:bg-slate-100/60 dark:hover:bg-white/[0.03]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100 dark:bg-white/[0.06] text-xl">
                        {getCategoryEmoji(grp.category, customCategories)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                            {grp.category}
                          </p>
                          {isExpenseGroup && onUpdateCategoryBudget && (
                            <button
                              type="button"
                              onClick={(e) => openBudgetModal(grp.category, e)}
                              className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors ${
                                monthlyBudget
                                  ? budgetPct >= 100
                                    ? 'bg-rose-500/15 text-rose-500'
                                    : budgetPct >= 80
                                      ? 'bg-amber-500/15 text-amber-500'
                                      : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-slate-200/70 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400 hover:text-emerald-500'
                              }`}
                            >
                              <Target className="h-2.5 w-2.5" />
                              {monthlyBudget ? `Limit: ${formatCurrency(monthlyBudget)}/ay` : 'Limit'}
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {grp.items.length} işlem
                          {sharePct > 0 ? ` • Giderlerin %${sharePct}'i` : ''}
                          {monthlyBudget
                            ? ` • ${selectedMonth === 'ALL' ? 'Aylık ort.' : 'Bu ay'} %${budgetPct}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right tabular-nums">
                        {grp.totalExpense > 0 && (
                          <p className="text-sm sm:text-base font-extrabold text-rose-600 dark:text-rose-400">
                            -{formatCurrency(grp.totalExpense)}
                          </p>
                        )}
                        {grp.totalIncome > 0 && (
                          <p className="text-sm sm:text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                            +{formatCurrency(grp.totalIncome)}
                          </p>
                        )}
                      </div>
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </div>

                  {monthlyBudget ? (
                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200/70 dark:bg-white/[0.06] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          budgetPct >= 100
                            ? 'bg-rose-500'
                            : budgetPct >= 80
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(3, budgetPct))}%` }}
                      />
                    </div>
                  ) : (
                    sharePct > 0 && (
                      <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200/70 dark:bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-all duration-500"
                          style={{ width: `${Math.max(3, sharePct)}%` }}
                        />
                      </div>
                    )
                  )}
                </div>

                {isOpen && (
                  <div className="border-t border-slate-200/70 dark:border-white/[0.06] bg-slate-50/50 dark:bg-black/15 p-2.5 space-y-2">
                    {visibleItems.map((tx) => renderTransactionRow(tx))}
                    {remaining > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setGroupLimits((prev) => ({
                            ...prev,
                            [grp.category]: (prev[grp.category] ?? INITIAL_VISIBLE) + INITIAL_VISIBLE,
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] py-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                      >
                        Daha fazla göster (+{remaining})
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.slice(0, listLimit).map((tx) => renderTransactionRow(tx))}
          {filtered.length > listLimit && (
            <button
              type="button"
              onClick={() => setListLimit((prev) => prev + INITIAL_VISIBLE)}
              className="w-full rounded-2xl border border-slate-200/80 dark:border-white/10 glass-card py-2.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
            >
              Daha fazla göster (+{filtered.length - listLimit})
            </button>
          )}
        </div>
      )}
        </>
      )}

      {/* Add / Edit Transaction Modal (Landscape-optimized + Searchable Visual Category Picker + Bulk Update) */}
      <BottomSheet
        open={sheetOpen}
        title={editingId ? 'İşlemi Düzenle' : 'Yeni Gelir / Gider'}
        subtitle="Tek seferlik veya dönemlik işlemlerinizi kategorize edin"
        onClose={() => setSheetOpen(false)}
        footer={
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="flex-1 rounded-2xl bg-slate-100 dark:bg-slate-800 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              form="transaction-form"
              className="flex-1 rounded-2xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/20"
            >
              {editingId ? 'Güncelle' : 'Kaydet'}
            </button>
          </div>
        }
      >
        <form id="transaction-form" onSubmit={handleSubmit} className="space-y-3.5">
          {!editingId && (
            <div>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Hızlı Şablonlar
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border transition-colors ${
                      title === tpl.title && type === tpl.type
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-100 dark:bg-white/[0.05] text-slate-700 dark:text-slate-200 border-slate-200/70 dark:border-white/10 hover:border-emerald-500/50'
                    }`}
                  >
                    <span>{tpl.emoji}</span>
                    <span>{tpl.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`rounded-xl py-2 text-sm font-bold transition-all ${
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
              className={`rounded-xl py-2 text-sm font-bold transition-all ${
                type === 'income'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Gelir
            </button>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Açıklama
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    type === 'income'
                      ? 'Örn: Maaş, Prim, İade'
                      : 'Örn: Akaryakıt, Eczane, Yemek, Yatırım'
                  }
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Banka / Hesap
                </label>
                <select
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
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
                  className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Searchable Visual Category Chip Picker (replaces cramped native select) */}
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Kategori:{' '}
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {getCategoryEmoji(category, customCategories)} {category}
                  </span>
                </label>
                <input
                  type="text"
                  value={catPickerQuery}
                  onChange={(e) => setCatPickerQuery(e.target.value)}
                  placeholder="Kategori ara..."
                  className="w-36 rounded-xl border border-slate-300/80 dark:border-white/10 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-0.5">
                {filteredPickerCategories.map((cat) => {
                  const selected = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setCategory(cat);
                        setCategoryTouched(true);
                      }}
                      className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-all border ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-white/10 hover:border-emerald-500/40'
                      }`}
                    >
                      <span>{getCategoryEmoji(cat, customCategories)}</span>
                      <span>{cat}</span>
                      {selected && <Check className="h-3 w-3 ml-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1-Tap Bulk Similar Category Update Toggle (Monarch / Money Manager rule UX) */}
            {matchingSimilarCount > 0 && (
              <label className="flex items-start gap-2.5 cursor-pointer rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
                <input
                  type="checkbox"
                  checked={bulkApplySimilar}
                  onChange={(e) => setBulkApplySimilar(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-emerald-500 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-slate-800 dark:text-emerald-100 leading-snug">
                  <strong>Toplu Güncelle:</strong> Aynı başlığa sahip diğer{' '}
                  <strong>{matchingSimilarCount}</strong> kaydı da{' '}
                  <strong>"{category}"</strong> kategorisine taşı
                </span>
              </label>
            )}

            {/* Optional Payment Group Link */}
            {paymentGroups.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Ödeme Grubu / Emanet Bağlantısı (İsteğe bağlı)
                </label>
                <select
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                  className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Bağlı grup yok (Normal bütçe işlemi)</option>
                  {paymentGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      🔗 {g.name}
                      {g.excludeFromBudget ? ' (Bütçe Dışı)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Optional Note */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Not (İsteğe bağlı)
              </label>
              <input
                type="text"
                placeholder="Örn: Banka ekstresi notu veya kısa açıklama..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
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
        </form>
      </BottomSheet>

      {/* Monthly Category Budget Limit Modal */}
      <BottomSheet
        open={Boolean(budgetModalCat)}
        title={budgetModalCat ? `${budgetModalCat} — Aylık Limit` : 'Aylık Bütçe Limiti'}
        subtitle="Bu kategori için aylık harcama hedefi belirle (kaldırmak için boş bırak)"
        onClose={() => setBudgetModalCat(null)}
      >
        <form onSubmit={saveBudgetModal} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Aylık Bütçe Limiti (₺)
            </label>
            <MoneyInput
              value={budgetModalAmount}
              onChange={setBudgetModalAmount}
              placeholder="Örn: 5.000"
              suffix="₺"
            />
          </div>
          <div className="flex gap-2.5">
            {budgetModalCat && categoryBudgets[budgetModalCat] ? (
              <button
                type="button"
                onClick={() => {
                  if (budgetModalCat && onUpdateCategoryBudget) {
                    onUpdateCategoryBudget(budgetModalCat, 0);
                  }
                  setBudgetModalCat(null);
                }}
                className="rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 px-4 py-2.5 text-xs font-bold"
              >
                Limiti Kaldır
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setBudgetModalCat(null)}
                className="flex-1 rounded-2xl bg-slate-100 dark:bg-slate-800 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                Vazgeç
              </button>
            )}
            <button
              type="submit"
              className="flex-1 rounded-2xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-sm font-bold text-white"
            >
              Limiti Kaydet
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};

