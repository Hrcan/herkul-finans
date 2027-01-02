import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Info,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CreditCardExpense,
  CustomCategory,
  InternalTransfer,
  Transaction,
} from '../types/finance';
import {
  detectPlatformName,
  formatCurrency,
  getCategoryEmoji,
  getMonthKey,
} from '../utils/finance';

const PAGE_SIZE = 30;

/* ============================================================================
 * 1. KREDİ KARTI DETAY (Genel listeye ve nakit akışına eklenmez)
 * ============================================================================ */
export const CreditCardDetailView: React.FC<{
  items: CreditCardExpense[];
  customCategories?: CustomCategory[];
}> = ({ items, customCategories }) => {
  const [selectedCard, setSelectedCard] = useState<string>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [hideRestructuring, setHideRestructuring] = useState<boolean>(true);
  const [expandedCat, setExpandedCat] = useState<Record<string, boolean>>({});
  const [catLimits, setCatLimits] = useState<Record<string, number>>({});

  const visibleBase = useMemo(
    () =>
      hideRestructuring
        ? items.filter((it) => it.category !== 'Kredi Kartı / Yapılandırma')
        : items,
    [items, hideRestructuring]
  );

  const cards = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const it of visibleBase) {
      const prev = map.get(it.cardName) ?? { count: 0, total: 0 };
      prev.count += 1;
      prev.total += it.amount;
      map.set(it.cardName, prev);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total);
  }, [visibleBase]);

  const months = useMemo(() => {
    const set = new Set<string>();
    for (const it of visibleBase) {
      if (it.statementMonth) set.add(it.statementMonth);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [visibleBase]);

  const filtered = useMemo(
    () =>
      visibleBase
        .filter((it) => (selectedCard === 'ALL' ? true : it.cardName === selectedCard))
        .filter((it) => (selectedMonth === 'ALL' ? true : it.statementMonth === selectedMonth))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [visibleBase, selectedCard, selectedMonth]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, { category: string; total: number; items: CreditCardExpense[] }>();
    for (const it of filtered) {
      const prev = map.get(it.category) ?? { category: it.category, total: 0, items: [] };
      prev.total += it.amount;
      prev.items.push(it);
      map.set(it.category, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filtered]);

  const totalSum = filtered.reduce((s, it) => s + it.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-2xl bg-amber-500/10 border border-amber-500/25 px-3.5 py-2.5 text-[11px] text-amber-700 dark:text-amber-300">
        <Info className="h-3.5 w-3.5 shrink-0" />
        <span>
          <strong>Kredi Kartı Detay:</strong> Kart ekstrelerindeki harcamalar çift sayılmaması için
          genel nakit akışına <strong>eklenmez</strong>. Sadece kart bazlı harcama incelemesi içindir.
        </span>
      </div>

      {/* Summary Card */}
      <div className="glass-card rounded-3xl p-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {hideRestructuring
              ? 'Gerçek Kart Harcama Toplamı'
              : 'Tüm Kart Harcama + Yapılandırma Satırları'}
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(totalSum)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {filtered.length} ekstre satırı
          </p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
          <CreditCard className="h-6 w-6" />
        </div>
      </div>

      {/* Toggle Restructuring Interest Lines */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setHideRestructuring((v) => !v)}
          className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold border transition-all ${
            hideRestructuring
              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
              : 'bg-slate-100 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-white/10'
          }`}
        >
          {hideRestructuring
            ? '✓ Yapılandırma Faiz Satırları Gizli (Gerçek Harcamalar)'
            : 'Yapılandırma Faiz Satırlarını Gizle'}
        </button>
      </div>

      {/* Card Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setSelectedCard('ALL')}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all ${
            selectedCard === 'ALL'
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-slate-100 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-white/10'
          }`}
        >
          Tüm Kartlar ({visibleBase.length})
        </button>
        {cards.map(([card, info]) => (
          <button
            key={card}
            type="button"
            onClick={() => setSelectedCard(selectedCard === card ? 'ALL' : card)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all ${
              selectedCard === card
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-slate-100 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-white/10'
            }`}
          >
            💳 {card} ({info.count})
          </button>
        ))}
      </div>

      {/* Month Filter */}
      {months.length > 0 && (
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="w-full rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="ALL">Tüm Ekstre Dönemleri</option>
          {months.map((m) => (
            <option key={m} value={m}>
              Ekstre Dönemi: {m}
            </option>
          ))}
        </select>
      )}

      {/* Grouped by Category */}
      {grouped.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Henüz kredi kartı detay verisi yüklenmedi.
        </div>
      ) : (
        <div className="space-y-3">
          {grouped.map((grp) => {
            const isOpen = Boolean(expandedCat[grp.category]);
            const pct = totalSum > 0 ? Math.round((grp.total / totalSum) * 100) : 0;
            const limit = catLimits[grp.category] ?? PAGE_SIZE;
            const visibleItems = grp.items.slice(0, limit);
            const remaining = grp.items.length - visibleItems.length;
            return (
              <div key={grp.category} className="glass-card rounded-3xl overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedCat((p) => ({ ...p, [grp.category]: !p[grp.category] }))
                  }
                  className="w-full px-4 py-3.5 text-left hover:bg-slate-100/60 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-100 dark:bg-white/[0.06] text-lg">
                        {getCategoryEmoji(grp.category, customCategories)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {grp.category}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {grp.items.length} işlem • %{pct}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                        {formatCurrency(grp.total)}
                      </span>
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-200/70 dark:border-white/[0.06] bg-slate-50/50 dark:bg-black/15 p-2.5 space-y-2">
                    {visibleItems.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-white/80 dark:bg-white/[0.04] px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {it.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {it.cardName} • {it.date}
                          </p>
                        </div>
                        <span className="text-xs font-extrabold tabular-nums text-slate-900 dark:text-white shrink-0">
                          {formatCurrency(it.amount)}
                        </span>
                      </div>
                    ))}
                    {remaining > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCatLimits((p) => ({
                            ...p,
                            [grp.category]: (p[grp.category] ?? PAGE_SIZE) + PAGE_SIZE,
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
      )}
    </div>
  );
};

/* ============================================================================
 * 2. PLATFORMLAR (LivU, Tango, Google Found/Netth/Polic, Steam vb. ayrı takip)
 * ============================================================================ */
export const PlatformsDetailView: React.FC<{
  transactions: Transaction[];
  creditCardExpenses: CreditCardExpense[];
}> = ({ transactions, creditCardExpenses }) => {
  const [expandedPlatform, setExpandedPlatform] = useState<Record<string, boolean>>({});
  const [platformLimits, setPlatformLimits] = useState<Record<string, number>>({});
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  type PlatRow = {
    id: string;
    date: string;
    title: string;
    amount: number;
    source: string;
    platform: string;
  };

  const allRows = useMemo(() => {
    const rows: PlatRow[] = [];
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const plat = detectPlatformName(tx.title);
      if (plat) {
        rows.push({
          id: tx.id,
          date: tx.date,
          title: tx.title,
          amount: tx.amount,
          source: 'Banka / Hesap',
          platform: plat,
        });
      }
    }
    for (const cc of creditCardExpenses) {
      const plat = detectPlatformName(cc.title);
      if (plat) {
        rows.push({
          id: cc.id,
          date: cc.date,
          title: cc.title,
          amount: cc.amount,
          source: cc.cardName,
          platform: plat,
        });
      }
    }
    return rows;
  }, [transactions, creditCardExpenses]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const r of allRows) {
      if (r.date && r.date.length >= 7) {
        set.add(getMonthKey(r.date));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [allRows]);

  const platformGroups = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    const filteredRows = allRows.filter((r) => {
      if (selectedMonth !== 'ALL' && getMonthKey(r.date) !== selectedMonth) return false;
      if (!q) return true;
      return (
        r.platform.toLocaleLowerCase('tr-TR').includes(q) ||
        r.title.toLocaleLowerCase('tr-TR').includes(q) ||
        r.source.toLocaleLowerCase('tr-TR').includes(q)
      );
    });

    const map = new Map<string, { platform: string; total: number; items: PlatRow[] }>();
    for (const row of filteredRows) {
      const prev = map.get(row.platform) ?? { platform: row.platform, total: 0, items: [] };
      prev.total += row.amount;
      prev.items.push(row);
      map.set(row.platform, prev);
    }

    const groups = Array.from(map.values())
      .map((g) => ({ ...g, items: g.items.sort((a, b) => b.date.localeCompare(a.date)) }))
      .sort((a, b) => b.total - a.total);
    const grandTotal = groups.reduce((s, g) => s + g.total, 0);
    return { groups, grandTotal };
  }, [allRows, selectedMonth, searchQuery]);

  const monthDivisor = selectedMonth === 'ALL' ? Math.max(1, availableMonths.length) : 1;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-2xl bg-purple-500/10 border border-purple-500/25 px-3.5 py-2.5 text-[11px] text-purple-700 dark:text-purple-300">
        <Info className="h-3.5 w-3.5 shrink-0" />
        <span>
          <strong>Platform Harcamaları (LivU, Tango, Steam vb.):</strong> Olağan akıştaki
          hesaplamaya dahildir; burada sadece hangi platforma ne kadar ödediğini tek bakışta
          görmen için ayrılmıştır.
        </span>
      </div>

      {/* Search & Month Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div className="relative sm:col-span-8">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Platform veya işlem ara..."
            className="w-full rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] pl-10 pr-9 py-2.5 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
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
            aria-label="Platform ay filtresi"
            className="w-full rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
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

      <div className="glass-card rounded-3xl p-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {selectedMonth === 'ALL'
              ? 'Toplam Platform Harcaması (Son 1 Yıl)'
              : `${selectedMonth} Platform Harcaması`}
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-purple-600 dark:text-purple-400">
            {formatCurrency(platformGroups.grandTotal)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {selectedMonth === 'ALL'
              ? `Aylık ort: ${formatCurrency(platformGroups.grandTotal / monthDivisor)} • `
              : ''}
            {platformGroups.groups.length} farklı platform
          </p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-500/15 text-purple-500">
          <Sparkles className="h-6 w-6" />
        </div>
      </div>

      {platformGroups.groups.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Platform harcaması bulunamadı.
        </div>
      ) : (
        <div className="space-y-3">
          {platformGroups.groups.map((grp) => {
            const isOpen = Boolean(expandedPlatform[grp.platform]);
            const pct =
              platformGroups.grandTotal > 0
                ? Math.round((grp.total / platformGroups.grandTotal) * 100)
                : 0;
            const limit = platformLimits[grp.platform] ?? PAGE_SIZE;
            const visibleItems = grp.items.slice(0, limit);
            const remaining = grp.items.length - visibleItems.length;
            return (
              <div key={grp.platform} className="glass-card rounded-3xl overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedPlatform((p) => ({ ...p, [grp.platform]: !p[grp.platform] }))
                  }
                  className="w-full px-4 py-3.5 text-left hover:bg-slate-100/60 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        🎬 {grp.platform}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {grp.items.length} ödeme • Platform payı %{pct}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
                        {formatCurrency(grp.total)}
                      </span>
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200/70 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-500 to-pink-500"
                      style={{ width: `${Math.max(3, pct)}%` }}
                    />
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-200/70 dark:border-white/[0.06] bg-slate-50/50 dark:bg-black/15 p-2.5 space-y-2">
                    {visibleItems.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-white/80 dark:bg-white/[0.04] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {it.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {it.date} • {it.source}
                          </p>
                        </div>
                        <span className="text-xs font-extrabold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                          -{formatCurrency(it.amount)}
                        </span>
                      </div>
                    ))}
                    {remaining > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPlatformLimits((p) => ({
                            ...p,
                            [grp.platform]: (p[grp.platform] ?? PAGE_SIZE) + PAGE_SIZE,
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] py-2 text-xs font-bold text-purple-600 dark:text-purple-400 hover:bg-purple-500/10 transition-colors"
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
      )}
    </div>
  );
};

/* ============================================================================
 * 3. HÜRCAN HESAPLAR ARASI TRANSFERLER (Hesaplamaya kesinlikle katılmaz)
 * ============================================================================ */
export const InternalTransfersView: React.FC<{ transfers: InternalTransfer[] }> = ({
  transfers,
}) => {
  const [selectedRoute, setSelectedRoute] = useState<string>('ALL');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const routes = useMemo(() => {
    const map = new Map<string, { route: string; count: number; total: number }>();
    for (const tr of transfers) {
      const route = `${tr.fromBank} → ${tr.toBank}`;
      const prev = map.get(route) ?? { route, count: 0, total: 0 };
      prev.count += 1;
      prev.total += tr.amount;
      map.set(route, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [transfers]);

  const filtered = useMemo(
    () =>
      transfers
        .filter((tr) =>
          selectedRoute === 'ALL' ? true : `${tr.fromBank} → ${tr.toBank}` === selectedRoute
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [transfers, selectedRoute]
  );

  const visibleTransfers = filtered.slice(0, limit);
  const remaining = filtered.length - visibleTransfers.length;
  const totalVolume = filtered.reduce((s, tr) => s + tr.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-2xl bg-sky-500/10 border border-sky-500/25 px-3.5 py-2.5 text-[11px] text-sky-700 dark:text-sky-300">
        <Info className="h-3.5 w-3.5 shrink-0" />
        <span>
          <strong>Hürcan Hesaplar Arası Transferler:</strong> Kendi bankaların arasında gönderdiğin
          tutarlar gelir veya gider hesabına <strong>katılmaz</strong>. Sadece nereye ne kadar
          aktardığını takip etmen içindir.
        </span>
      </div>

      <div className="glass-card rounded-3xl p-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Kendi Hesapların Arası Transfer Hacmi
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-sky-600 dark:text-sky-400">
            {formatCurrency(totalVolume)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {filtered.length} transfer kaydı
          </p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-500">
          <ArrowRightLeft className="h-6 w-6" />
        </div>
      </div>

      {/* Route Summary Cards / Filter */}
      {routes.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300 px-1">
            Banka Güzergahlarına Göre Özet (Filtrelemek için dokun)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {routes.map((r) => {
              const active = selectedRoute === r.route;
              return (
                <button
                  key={r.route}
                  type="button"
                  onClick={() => {
                    setSelectedRoute(active ? 'ALL' : r.route);
                    setLimit(PAGE_SIZE);
                  }}
                  className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left border transition-all ${
                    active
                      ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                      : 'glass-card text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{r.route}</p>
                    <p className={`text-[10px] ${active ? 'text-sky-100' : 'text-slate-400'}`}>
                      {r.count} transfer
                    </p>
                  </div>
                  <span className="text-xs font-extrabold tabular-nums shrink-0">
                    {formatCurrency(r.total)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Chronological Transfer List */}
      {filtered.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Hesaplar arası transfer kaydı bulunmuyor.
        </div>
      ) : (
        <div className="space-y-2">
          {visibleTransfers.map((tr) => (
            <div
              key={tr.id}
              className="glass-card rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white flex-wrap">
                  <span>{tr.fromBank}</span>
                  <ArrowRight className="h-3 w-3 text-sky-500 shrink-0" />
                  <span>{tr.toBank}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {tr.date}
                  {tr.note ? ` • ${tr.note}` : ''}
                </p>
              </div>
              <span className="text-sm font-extrabold tabular-nums text-sky-600 dark:text-sky-400 shrink-0">
                {formatCurrency(tr.amount)}
              </span>
            </div>
          ))}
          {remaining > 0 && (
            <button
              type="button"
              onClick={() => setLimit((prev) => prev + PAGE_SIZE)}
              className="w-full rounded-2xl border border-slate-200/80 dark:border-white/10 glass-card py-2.5 text-xs font-bold text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 transition-colors"
            >
              Daha fazla göster (+{remaining})
            </button>
          )}
        </div>
      )}
    </div>
  );
};

