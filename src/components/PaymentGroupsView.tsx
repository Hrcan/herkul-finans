import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Info,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import { CustomCategory, PaymentGroup, Transaction } from '../types/finance';
import { formatCurrency, getCategoryEmoji, getMonthKey } from '../utils/finance';
import { BottomSheet } from './BottomSheet';

interface PaymentGroupsViewProps {
  groups: PaymentGroup[];
  transactions: Transaction[];
  customCategories?: CustomCategory[];
  onAddGroup: (group: Omit<PaymentGroup, 'id' | 'createdAt'>) => void;
  onUpdateGroup: (group: PaymentGroup) => void;
  onDeleteGroup: (id: string) => void;
  onToggleTxGroup: (txId: string, groupId: string | undefined) => void;
}

export const PaymentGroupsView: React.FC<PaymentGroupsViewProps> = ({
  groups,
  transactions,
  customCategories,
  onAddGroup,
  onUpdateGroup,
  onDeleteGroup,
  onToggleTxGroup,
}) => {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  // Create / Edit Group Sheet
  const [groupSheetOpen, setGroupSheetOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<PaymentGroup | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [excludeFromBudget, setExcludeFromBudget] = useState(false);

  // Link Transactions Picker Sheet
  const [pickerGroupId, setPickerGroupId] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerMonth, setPickerMonth] = useState<string>('ALL');
  const [pickerType, setPickerType] = useState<'all' | 'income' | 'expense'>('all');
  const [pickerLimit, setPickerLimit] = useState(80);

  const openNewGroup = () => {
    setEditingGroup(null);
    setName('');
    setDescription('');
    setExcludeFromBudget(false);
    setGroupSheetOpen(true);
  };

  const openEditGroup = (g: PaymentGroup) => {
    setEditingGroup(g);
    setName(g.name);
    setDescription(g.description || '');
    setExcludeFromBudget(Boolean(g.excludeFromBudget));
    setGroupSheetOpen(true);
  };

  const handleSaveGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (editingGroup) {
      onUpdateGroup({
        ...editingGroup,
        name: trimmed,
        description: description.trim() || undefined,
        excludeFromBudget,
      });
    } else {
      onAddGroup({
        name: trimmed,
        description: description.trim() || undefined,
        excludeFromBudget,
      });
    }
    setGroupSheetOpen(false);
  };

  // Pre-compute stats for every group
  const groupStats = useMemo(() => {
    const byGroup = new Map<string, Transaction[]>();
    for (const tx of transactions) {
      if (!tx.groupId) continue;
      const arr = byGroup.get(tx.groupId) ?? [];
      arr.push(tx);
      byGroup.set(tx.groupId, arr);
    }

    return groups.map((g) => {
      const items = (byGroup.get(g.id) ?? []).sort((a, b) => b.date.localeCompare(a.date));
      const inflows = items.filter((t) => t.type === 'income');
      const outflows = items.filter((t) => t.type === 'expense');
      const totalIn = inflows.reduce((s, t) => s + t.amount, 0);
      const totalOut = outflows.reduce((s, t) => s + t.amount, 0);
      const remaining = totalIn - totalOut;
      const matchedPct =
        totalIn > 0 ? Math.min(100, Math.round((totalOut / totalIn) * 100)) : 0;
      return { group: g, items, inflows, outflows, totalIn, totalOut, remaining, matchedPct };
    });
  }, [groups, transactions]);

  const totals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const s of groupStats) {
      totalIn += s.totalIn;
      totalOut += s.totalOut;
    }
    return { totalIn, totalOut, diff: totalIn - totalOut };
  }, [groupStats]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      if (tx.date && tx.date.length >= 7) set.add(getMonthKey(tx.date));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const openPickerForGroup = (groupId: string) => {
    const st = groupStats.find((s) => s.group.id === groupId);
    const defaultMonth = st && st.items.length > 0 ? getMonthKey(st.items[0].date) : 'ALL';
    setPickerGroupId(groupId);
    setPickerSearch('');
    setPickerMonth(defaultMonth);
    setPickerType('all');
    setPickerLimit(80);
  };

  const pickerGroupStat = useMemo(
    () => (pickerGroupId ? groupStats.find((s) => s.group.id === pickerGroupId) ?? null : null),
    [pickerGroupId, groupStats]
  );

  const pickerTransactions = useMemo(() => {
    if (!pickerGroupId) return [];
    const q = pickerSearch.trim().toLocaleLowerCase('tr-TR');
    return transactions
      .filter((t) => (pickerType === 'all' ? true : t.type === pickerType))
      .filter((t) => (pickerMonth === 'ALL' ? true : getMonthKey(t.date) === pickerMonth))
      .filter((t) => {
        if (!q) return true;
        return (
          t.title.toLocaleLowerCase('tr-TR').includes(q) ||
          t.category.toLocaleLowerCase('tr-TR').includes(q) ||
          String(Math.round(t.amount)).includes(q)
        );
      })
      .sort((a, b) => {
        // Show already linked items first, then newest date
        const aLinked = a.groupId === pickerGroupId ? 1 : 0;
        const bLinked = b.groupId === pickerGroupId ? 1 : 0;
        if (aLinked !== bLinked) return bLinked - aLinked;
        return b.date.localeCompare(a.date);
      });
  }, [transactions, pickerGroupId, pickerSearch, pickerMonth, pickerType]);

  const groupNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of groups) map.set(g.id, g.name);
    return map;
  }, [groups]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 px-3.5 py-2.5 text-[11px] text-indigo-700 dark:text-indigo-300">
        <Info className="h-3.5 w-3.5 shrink-0" />
        <span>
          <strong>Bağlı Ödeme & Emanet Grupları:</strong> Gelen bir paranın hangi ödemelere /
          kişilere gittiğini tek grupta eşleştir (ör. <em>Kavak Parası: +215.000 ₺ → -215.000 ₺</em>).
          <strong> Bütçe Dışı</strong> işaretli gruplar kişisel maaş/kredi bütçeni şişirmez.
        </span>
      </div>

      {/* Top Summary + Create Button */}
      <div className="glass-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Toplam {groups.length} Ödeme Grubu
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-extrabold tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">
                Gelen: +{formatCurrency(totals.totalIn)}
              </span>
              <span className="text-rose-600 dark:text-rose-400">
                Giden: -{formatCurrency(totals.totalOut)}
              </span>
              <span className="text-slate-700 dark:text-slate-200">
                Fark: {totals.diff >= 0 ? '+' : ''}
                {formatCurrency(totals.diff)}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={openNewGroup}
            className="shrink-0 inline-flex items-center gap-1 rounded-2xl bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-indigo-600/20"
          >
            <Plus className="h-3.5 w-3.5" />
            Yeni Grup
          </button>
        </div>
      </div>

      {/* Group Cards */}
      {groupStats.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-3">
          <Link2 className="mx-auto h-8 w-8 text-indigo-400" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Henüz ödeme grubu oluşturmadın
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Örneğin bir kişiden gelen parayı o dönemdeki 1 veya birkaç ödemeyle bağlamak için
            <strong> Yeni Grup</strong> oluştur.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {groupStats.map(({ group, items, inflows, outflows, totalIn, totalOut, remaining, matchedPct }) => {
            const isOpen = expanded[group.id] ?? true;
            const isSettled = totalIn > 0 && Math.abs(remaining) < 0.01;
            return (
              <div key={group.id} className="glass-card rounded-3xl overflow-hidden">
                <div className="p-4 space-y-3">
                  {/* Header Row */}
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setExpanded((p) => ({ ...p, [group.id]: !isOpen }))}
                      className="flex items-start gap-2.5 text-left min-w-0 flex-1"
                    >
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-500">
                        <Link2 className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                            {group.name}
                          </p>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              group.excludeFromBudget
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {group.excludeFromBudget ? 'Emanet / Bütçe Dışı' : 'Bütçeye Dahil'}
                          </span>
                          {isSettled && (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-2.5 w-2.5" />
                              Tam Eşleşti
                            </span>
                          )}
                        </div>
                        {group.description && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {group.description}
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditGroup(group)}
                        aria-label={`${group.name} düzenle`}
                        className="rounded-xl p-1.5 text-slate-400 hover:bg-indigo-500/10 hover:text-indigo-500"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteGroup(group.id)}
                        aria-label={`${group.name} sil`}
                        className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpanded((p) => ({ ...p, [group.id]: !isOpen }))}
                        className="rounded-xl p-1.5 text-slate-400"
                      >
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* 3-Column Metrics */}
                  <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] p-2.5 text-center tabular-nums">
                    <div>
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Gelen ({inflows.length})
                      </p>
                      <p className="text-xs sm:text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                        +{formatCurrency(totalIn)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Giden ({outflows.length})
                      </p>
                      <p className="text-xs sm:text-sm font-extrabold text-rose-600 dark:text-rose-400">
                        -{formatCurrency(totalOut)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Kalan / Fark
                      </p>
                      <p
                        className={`text-xs sm:text-sm font-extrabold ${
                          isSettled
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : remaining > 0
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {remaining > 0 ? '+' : ''}
                        {formatCurrency(remaining)}
                      </p>
                    </div>
                  </div>

                  {/* Match Progress + Link Button */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        <span>Dağıtım Oranı</span>
                        <span className="tabular-nums">%{matchedPct}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.06] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isSettled
                              ? 'bg-emerald-500'
                              : 'bg-gradient-to-r from-indigo-500 to-sky-500'
                          }`}
                          style={{ width: `${Math.max(items.length > 0 ? 4 : 0, matchedPct)}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openPickerForGroup(group.id)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 px-3 py-2 text-xs font-bold transition-colors"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      İşlem Bağla
                    </button>
                  </div>
                </div>

                {/* Expanded Linked Items */}
                {isOpen && (
                  <div className="border-t border-slate-200/70 dark:border-white/[0.06] bg-slate-50/50 dark:bg-black/15 p-3 space-y-2">
                    {items.length === 0 ? (
                      <p className="text-center text-xs text-slate-400 py-2">
                        Henüz bağlı işlem yok — <strong>İşlem Bağla</strong> ile gelen ve giden
                        kayıtları seç.
                      </p>
                    ) : (
                      items.map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-2 rounded-2xl bg-white/85 dark:bg-white/[0.04] px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-base shrink-0">
                              {getCategoryEmoji(tx.category, customCategories)}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {tx.title}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                {tx.date} • {tx.category}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-xs font-extrabold tabular-nums ${
                                tx.type === 'income'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {tx.type === 'income' ? '+' : '-'}
                              {formatCurrency(tx.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onToggleTxGroup(tx.id, undefined)}
                              aria-label={`${tx.title} gruptan çıkar`}
                              title="Gruptan çıkar"
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                            >
                              <Unlink className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Group Modal */}
      <BottomSheet
        open={groupSheetOpen}
        title={editingGroup ? 'Ödeme Grubunu Düzenle' : 'Yeni Ödeme Grubu'}
        subtitle="Gelen bir parayı ilgili çıkışlarla tek grupta eşleştir"
        onClose={() => setGroupSheetOpen(false)}
      >
        <form onSubmit={handleSaveGroup} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Grup Adı
            </label>
            <input
              type="text"
              required
              placeholder="Örn: Kavak Parası, Ortak Ödeme, Araba Masrafı"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Açıklama (İsteğe bağlı)
            </label>
            <input
              type="text"
              placeholder="Örn: Aşur Özer'den gelip Birgül Omca'ya aktarılan tutar"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <label className="flex items-start gap-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={excludeFromBudget}
              onChange={(e) => setExcludeFromBudget(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-indigo-600"
            />
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Bütçe Dışı (Emanet / Geçiş Parası)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                İşaretliyse bu gruptaki giriş ve çıkışlar hesap hareketlerinde ve Gruplar sekmesinde
                görünür, ancak aylık maaş/kredi bütçe toplamlarına katılmaz.
              </p>
            </div>
          </label>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setGroupSheetOpen(false)}
              className="flex-1 rounded-2xl bg-slate-100 dark:bg-slate-800 py-3 text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="flex-1 rounded-2xl bg-indigo-600 hover:bg-indigo-500 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/20"
            >
              {editingGroup ? 'Güncelle' : 'Oluştur'}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Link Transactions Picker Modal */}
      <BottomSheet
        open={Boolean(pickerGroupId)}
        title={pickerGroupStat ? `İşlem Bağla: ${pickerGroupStat.group.name}` : 'İşlem Bağla'}
        subtitle="Gelen ve giden işlemlere dokunarak bu gruba bağla veya çıkar"
        onClose={() => setPickerGroupId(null)}
      >
        {pickerGroupStat && (
          <div className="space-y-3">
            {/* Live Group Balance Strip */}
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 p-2.5 text-center tabular-nums">
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Gelen</p>
                <p className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                  +{formatCurrency(pickerGroupStat.totalIn)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Giden</p>
                <p className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                  -{formatCurrency(pickerGroupStat.totalOut)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Kalan</p>
                <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {pickerGroupStat.remaining > 0 ? '+' : ''}
                  {formatCurrency(pickerGroupStat.remaining)}
                </p>
              </div>
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="relative sm:col-span-7">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => {
                    setPickerSearch(e.target.value);
                    setPickerLimit(80);
                  }}
                  placeholder="Kişi, açıklama veya tutar ara..."
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800/80 pl-8 pr-8 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {pickerSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setPickerSearch('');
                      setPickerLimit(80);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="sm:col-span-5">
                <select
                  value={pickerMonth}
                  onChange={(e) => {
                    setPickerMonth(e.target.value);
                    setPickerLimit(80);
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="ALL">Tüm Aylar</option>
                  {availableMonths.map((mk) => (
                    <option key={mk} value={mk}>
                      {mk}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
              {(
                [
                  ['all', 'Tümü'],
                  ['income', 'Gelenler (+)'],
                  ['expense', 'Gidenler (-)'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setPickerType(k);
                    setPickerLimit(80);
                  }}
                  className={`rounded-lg py-1.5 text-[11px] font-bold transition-colors ${
                    pickerType === k
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {/* Selectable List */}
            <div className="max-h-72 overflow-y-auto space-y-1.5 pr-0.5">
              {pickerTransactions.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-6">
                  Bu filtrede işlem bulunamadı.
                </p>
              ) : (
                <>
                  {pickerTransactions.slice(0, pickerLimit).map((tx) => {
                    const isLinkedHere = tx.groupId === pickerGroupId;
                    const otherGroup =
                      tx.groupId && tx.groupId !== pickerGroupId
                        ? groupNameMap.get(tx.groupId)
                        : null;
                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() =>
                          onToggleTxGroup(tx.id, isLinkedHere ? undefined : pickerGroupId!)
                        }
                        className={`w-full flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-left border transition-all ${
                          isLinkedHere
                            ? 'bg-indigo-500/15 border-indigo-500/50'
                            : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/10 hover:border-indigo-500/30'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                              isLinkedHere
                                ? 'bg-indigo-600 border-indigo-600 text-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {isLinkedHere && <Check className="h-3.5 w-3.5" />}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {tx.title}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {tx.date} • {tx.category}
                              {otherGroup ? ` • 🔗 ${otherGroup}` : ''}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-extrabold tabular-nums shrink-0 ${
                            tx.type === 'income'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatCurrency(tx.amount)}
                        </span>
                      </button>
                    );
                  })}
                  {pickerTransactions.length > pickerLimit && (
                    <button
                      type="button"
                      onClick={() => setPickerLimit((prev) => prev + 80)}
                      className="w-full rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] py-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 transition-colors"
                    >
                      Daha fazla göster (+{pickerTransactions.length - pickerLimit})
                    </button>
                  )}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setPickerGroupId(null)}
              className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-500 py-3 text-sm font-bold text-white"
            >
              Tamam
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
};
