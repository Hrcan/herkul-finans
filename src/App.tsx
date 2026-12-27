import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  CreditCard,
  Eye,
  EyeOff,
  LayoutDashboard,
  LineChart,
  Moon,
  Receipt,
  Repeat,
  RotateCcw,
  Settings,
  Sun,
} from 'lucide-react';
import { FinanceState, Installment, PaymentGroup, Receivable, Subscription, Transaction } from './types/finance';
import { loadState, saveState, stripSampleData } from './utils/storage';
import { getUpcomingRemindersSummary, setPrivacyMasking } from './utils/finance';
import { HerkulLogo } from './components/HerkulLogo';
import { DashboardTab } from './components/DashboardTab';
import { PaymentCalendar } from './components/PaymentCalendar';
import { TransactionsTab } from './components/TransactionsTab';
import { SubscriptionsTab } from './components/SubscriptionsTab';
import { InstallmentsTab } from './components/InstallmentsTab';
import { ForecastTab } from './components/ForecastTab';
import { SettingsTab } from './components/SettingsTab';
import { OrhunSplash } from './components/OrhunSplash';

type TabKey =
  | 'dashboard'
  | 'calendar'
  | 'forecast'
  | 'transactions'
  | 'subscriptions'
  | 'installments'
  | 'settings';

type TxSubTab = 'main' | 'groups' | 'cc' | 'platforms' | 'transfers';
type ForecastMode = 'future' | 'past';

interface AndroidThemeWindow extends Window {
  HerkulAndroid?: {
    setThemeColors?: (bgHex: string, isLight: boolean) => void;
    schedulePaymentReminders?: (enabled: boolean, hour: number, title: string, body: string) => void;
    sendTestNotification?: (title: string, body: string) => void;
  };
  __herkulOnBackPressed?: () => boolean;
}

export default function App() {
  const [state, setState] = useState<FinanceState>(() => loadState());
  const [showIntro, setShowIntro] = useState(true);
  const [activeTab, setActiveTabState] = useState<TabKey>('dashboard');
  const [tabHistory, setTabHistory] = useState<TabKey[]>([]);
  const [txSubTab, setTxSubTab] = useState<TxSubTab>('main');
  const [forecastMode, setForecastMode] = useState<ForecastMode>('future');
  const [calendarInitialOffset, setCalendarInitialOffset] = useState<number | undefined>(undefined);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const [undoToast, setUndoToast] = useState<{ label: string; prev: FinanceState } | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const triggerUndoToast = (label: string, prev: FinanceState) => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
    }
    setUndoToast({ label, prev });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoToast(null);
      undoTimerRef.current = null;
    }, 5000);
  };

  const handleUndo = () => {
    if (!undoToast) return;
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setState(undoToast.prev);
    setUndoToast(null);
  };

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  const setActiveTab = (next: TabKey, monthOffset?: number) => {
    if (next === 'calendar') {
      setCalendarInitialOffset(monthOffset);
    }
    if (next === activeTab) return;
    setTabHistory((prev) => [...prev.slice(-15), activeTab]);
    setActiveTabState(next);
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    const win = window as AndroidThemeWindow;
    win.__herkulOnBackPressed = () => {
      // 1. If a BottomSheet / dialog modal is open, trigger Escape to close it
      if (document.querySelector('[role="dialog"]')) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        return true;
      }
      // 2. Step back inside sub-tabs before popping main tab
      if (activeTab === 'transactions' && txSubTab !== 'main') {
        setTxSubTab('main');
        return true;
      }
      if (activeTab === 'forecast' && forecastMode !== 'future') {
        setForecastMode('future');
        return true;
      }
      // 3. Pop main tab history
      if (tabHistory.length > 0) {
        const prev = tabHistory[tabHistory.length - 1];
        setTabHistory((h) => h.slice(0, -1));
        setActiveTabState(prev);
        return true;
      }
      if (activeTab !== 'dashboard') {
        setActiveTabState('dashboard');
        return true;
      }
      return false;
    };
    return () => {
      delete win.__herkulOnBackPressed;
    };
  }, [activeTab, tabHistory, txSubTab, forecastMode]);

  const privacyMode = Boolean(state.settings.privacyMode);
  setPrivacyMasking(privacyMode);

  useEffect(() => {
    saveState(state);
    const win = window as AndroidThemeWindow;
    if (win.HerkulAndroid?.schedulePaymentReminders) {
      const rem = state.settings.reminders ?? { enabled: true, daysBefore: 1, hour: 9 };
      const summary = getUpcomingRemindersSummary(state);
      win.HerkulAndroid.schedulePaymentReminders(
        rem.enabled,
        rem.hour,
        summary.title,
        summary.body
      );
    }
  }, [state]);

  useEffect(() => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark =
      state.settings.theme === 'dark' ||
      (state.settings.theme === 'system' && prefersDark);

    document.documentElement.classList.toggle('dark', isDark);

    const themeColor = isDark ? '#070B14' : '#F4F6FA';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', themeColor);

    const win = window as AndroidThemeWindow;
    win.HerkulAndroid?.setThemeColors?.(themeColor, !isDark);
  }, [state.settings.theme]);

  // Hide mobile floating bottom nav when Android keyboard opens
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        const type = (e.target as HTMLInputElement).type;
        if (type !== 'range' && type !== 'checkbox') {
          setKeyboardOpen(true);
        }
      }
    };
    const onFocusOut = () => {
      setTimeout(() => {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
          setKeyboardOpen(false);
        }
      }, 120);
    };
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('focusout', onFocusOut);
    return () => {
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  const toggleQuickTheme = () => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  };

  const togglePrivacyMode = () => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        privacyMode: !prev.settings.privacyMode,
      },
    }));
  };

  // Safe sample clear: removes ONLY starter sample records, keeping all user-added entries
  const clearSampleData = () => {
    setState((prev) => stripSampleData(prev));
  };

  const addTransaction = (tx: Omit<Transaction, 'id'>) => {
    setState((prev) => ({
      ...prev,
      transactions: [{ ...tx, id: `tx-${Date.now()}` }, ...prev.transactions],
    }));
  };

  const updateTransaction = (updated: Transaction) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === updated.id ? updated : t)),
    }));
  };

  const deleteTransaction = (id: string) => {
    const target = state.transactions.find((t) => t.id === id);
    if (!target) return;
    triggerUndoToast(`"${target.title}" silindi`, state);
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  };

  const bulkUpdateCategoryByTitle = (
    matchTitle: string,
    nextCategory: string,
    txType: Transaction['type']
  ) => {
    const needle = matchTitle.trim().toLocaleLowerCase('tr-TR');
    if (!needle) return;
    const count = state.transactions.filter(
      (t) => t.type === txType && t.title.trim().toLocaleLowerCase('tr-TR') === needle
    ).length;
    if (count > 1) {
      triggerUndoToast(`${count} benzer kayıt "${nextCategory}" yapıldı`, state);
    }
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.type === txType && t.title.trim().toLocaleLowerCase('tr-TR') === needle
          ? { ...t, category: nextCategory }
          : t
      ),
    }));
  };

  const updateCategoryBudget = (category: string, limit: number) => {
    setState((prev) => {
      const next = { ...(prev.settings.categoryBudgets ?? {}) };
      if (limit > 0) {
        next[category] = Math.round(limit);
      } else {
        delete next[category];
      }
      return {
        ...prev,
        settings: {
          ...prev.settings,
          categoryBudgets: next,
        },
      };
    });
  };

  const addSubscription = (sub: Omit<Subscription, 'id'>) => {
    setState((prev) => ({
      ...prev,
      subscriptions: [{ ...sub, id: `sub-${Date.now()}` }, ...prev.subscriptions],
    }));
  };

  const updateSubscription = (updated: Subscription) => {
    setState((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.map((s) => (s.id === updated.id ? updated : s)),
    }));
  };

  const toggleSubscription = (id: string) => {
    setState((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.map((s) =>
        s.id === id ? { ...s, active: !s.active } : s
      ),
    }));
  };

  const deleteSubscription = (id: string) => {
    const target = state.subscriptions.find((s) => s.id === id);
    if (!target) return;
    triggerUndoToast(`"${target.name}" silindi`, state);
    setState((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.filter((s) => s.id !== id),
    }));
  };

  const addInstallment = (inst: Omit<Installment, 'id'>) => {
    setState((prev) => ({
      ...prev,
      installments: [{ ...inst, id: `inst-${Date.now()}` }, ...prev.installments],
    }));
  };

  const updateInstallment = (updated: Installment) => {
    setState((prev) => ({
      ...prev,
      installments: prev.installments.map((i) => (i.id === updated.id ? updated : i)),
    }));
  };

  const incrementInstallmentPaid = (id: string) => {
    setState((prev) => ({
      ...prev,
      installments: prev.installments.map((i) =>
        i.id === id ? { ...i, paidMonths: Math.min(i.totalMonths, i.paidMonths + 1) } : i
      ),
    }));
  };

  const deleteInstallment = (id: string) => {
    const target = state.installments.find((i) => i.id === id);
    if (!target) return;
    triggerUndoToast(`"${target.title}" silindi`, state);
    setState((prev) => ({
      ...prev,
      installments: prev.installments.filter((i) => i.id !== id),
    }));
  };

  const addPaymentGroup = (group: Omit<PaymentGroup, 'id' | 'createdAt'>) => {
    const created: PaymentGroup = {
      ...group,
      id: `grp-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({
      ...prev,
      paymentGroups: [created, ...(prev.paymentGroups ?? [])],
    }));
  };

  const updatePaymentGroup = (updated: PaymentGroup) => {
    setState((prev) => ({
      ...prev,
      paymentGroups: (prev.paymentGroups ?? []).map((g) => (g.id === updated.id ? updated : g)),
    }));
  };

  const deletePaymentGroup = (id: string) => {
    const target = (state.paymentGroups ?? []).find((g) => g.id === id);
    if (!target) return;
    triggerUndoToast(`"${target.name}" grubu silindi`, state);
    setState((prev) => ({
      ...prev,
      paymentGroups: (prev.paymentGroups ?? []).filter((g) => g.id !== id),
      transactions: prev.transactions.map((t) =>
        t.groupId === id ? { ...t, groupId: undefined } : t
      ),
    }));
  };

  const toggleTransactionGroup = (txId: string, groupId: string | undefined) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === txId ? { ...t, groupId } : t)),
    }));
  };

  const addReceivable = (rec: Omit<Receivable, 'id'>) => {
    setState((prev) => ({
      ...prev,
      receivables: [{ ...rec, id: `rec-${Date.now()}` }, ...(prev.receivables ?? [])],
    }));
  };

  const toggleReceivablePaid = (id: string) => {
    setState((prev) => ({
      ...prev,
      receivables: (prev.receivables ?? []).map((r) =>
        r.id === id ? { ...r, paid: !r.paid } : r
      ),
    }));
  };

  const deleteReceivable = (id: string) => {
    const target = (state.receivables ?? []).find((r) => r.id === id);
    if (!target) return;
    triggerUndoToast(`"${target.person}" alacağı silindi`, state);
    setState((prev) => ({
      ...prev,
      receivables: (prev.receivables ?? []).filter((r) => r.id !== id),
    }));
  };

  const updateCashBalance = (amount: number) => {
    setState((prev) => ({
      ...prev,
      cashBalance: Math.max(0, amount),
    }));
  };

  const navItems: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Özet', icon: <LayoutDashboard className="h-[18px] w-[18px]" /> },
    { key: 'calendar', label: 'Takvim', icon: <CalendarDays className="h-[18px] w-[18px]" /> },
    { key: 'forecast', label: 'Öngörü', icon: <LineChart className="h-[18px] w-[18px]" /> },
    { key: 'transactions', label: 'İşlem', icon: <Receipt className="h-[18px] w-[18px]" /> },
    { key: 'subscriptions', label: 'Abonelik', icon: <Repeat className="h-[18px] w-[18px]" /> },
    { key: 'installments', label: 'Kredi', icon: <CreditCard className="h-[18px] w-[18px]" /> },
    { key: 'settings', label: 'Ayarlar', icon: <Settings className="h-[18px] w-[18px]" /> },
  ];

  const mobileNavItems = navItems.filter((item) => item.key !== 'settings');

  const isDarkActive =
    state.settings.theme === 'dark' ||
    (state.settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <div className="min-h-dvh bg-[#F4F6FA] dark:bg-[#070B14] text-slate-900 dark:text-slate-100 flex">
      {showIntro && <OrhunSplash onEnter={() => setShowIntro(false)} />}

      {/* Tablet / Desktop / Landscape Sidebar */}
      <aside className="herkul-sidebar hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200/80 dark:border-white/[0.06] bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-xl z-30">
        <button
          type="button"
          onClick={() => setShowIntro(true)}
          title="Orhun Giriş Ekranını Göster"
          className="herkul-sidebar-header p-5 flex items-center gap-2.5 border-b border-slate-200/70 dark:border-white/[0.06] shrink-0 text-left hover:bg-slate-100/60 dark:hover:bg-white/[0.03] transition-colors"
        >
          <HerkulLogo className="h-9 w-9 shrink-0 rounded-2xl shadow-md" />
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
              Herkül Finans
            </p>
            <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 truncate">
              Hürcan Özel • {state.settings.deviceName}
            </p>
          </div>
        </button>

        <nav className="herkul-sidebar-nav flex-1 overflow-y-auto p-3 flex flex-col gap-1 min-h-0">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl text-sm font-bold transition-all shrink-0 ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="herkul-sidebar-footer p-3 border-t border-slate-200/70 dark:border-white/[0.06] grid grid-cols-2 gap-1.5 shrink-0">
          <button
            type="button"
            onClick={togglePrivacyMode}
            title={privacyMode ? 'Tutarları Göster' : 'Gizlilik Modu'}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11px] font-bold transition-colors ${
              privacyMode
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-slate-100 dark:bg-white/[0.05] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/[0.09]'
            }`}
          >
            {privacyMode ? <EyeOff className="h-3.5 w-3.5 shrink-0" /> : <Eye className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate">{privacyMode ? 'Göster' : 'Gizle'}</span>
          </button>

          <button
            type="button"
            onClick={toggleQuickTheme}
            title={isDarkActive ? 'Açık Temaya Geç' : 'Koyu Temaya Geç'}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.05] px-2 py-2 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/[0.09] transition-colors"
          >
            {isDarkActive ? (
              <Sun className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            ) : (
              <Moon className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
            )}
            <span className="truncate">{isDarkActive ? 'Açık' : 'Koyu'}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="herkul-main-col flex-1 flex flex-col md:pl-64 min-w-0">
        {/* Mobile Header */}
        <header className="md:hidden sticky top-0 z-30 border-b border-slate-200/70 dark:border-white/[0.06] bg-[#F4F6FA]/85 dark:bg-[#070B14]/85 backdrop-blur-xl safe-top">
          <div className="px-4 py-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowIntro(true)}
              className="flex items-center gap-2.5 text-left"
              title="Orhun Giriş Ekranını Göster"
            >
              <HerkulLogo className="h-9 w-9 shrink-0 rounded-xl shadow-md" />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                    Herkül Finans
                  </span>
                  <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                    Hürcan
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Yerel • {state.settings.deviceName}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePrivacyMode}
                aria-label={privacyMode ? 'Tutarları göster' : 'Tutarları gizle'}
                className={`rounded-2xl p-2.5 border shadow-sm transition-colors ${
                  privacyMode
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                    : 'bg-white dark:bg-white/[0.06] border-slate-200/80 dark:border-white/[0.07] text-slate-700 dark:text-slate-200'
                }`}
              >
                {privacyMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={toggleQuickTheme}
                aria-label="Temayı değiştir"
                className="rounded-2xl p-2.5 bg-white dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.07] text-slate-700 dark:text-slate-200 shadow-sm"
              >
                {isDarkActive ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-indigo-500" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                aria-label="Ayarlar"
                className={`rounded-2xl p-2.5 border shadow-sm transition-colors ${
                  activeTab === 'settings'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                    : 'bg-white dark:bg-white/[0.06] border-slate-200/80 dark:border-white/[0.07] text-slate-700 dark:text-slate-200'
                }`}
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 py-4 sm:py-5 pb-32 md:pb-10">
          {activeTab === 'dashboard' && (
            <DashboardTab
              state={state}
              onNavigate={(t, mo) => setActiveTab(t, mo)}
              onClearSampleData={clearSampleData}
            />
          )}
          {activeTab === 'calendar' && (
            <PaymentCalendar state={state} initialMonthOffset={calendarInitialOffset} />
          )}
          {activeTab === 'forecast' && (
            <ForecastTab
              state={state}
              mode={forecastMode}
              onModeChange={setForecastMode}
            />
          )}
          {activeTab === 'transactions' && (
            <TransactionsTab
              transactions={state.transactions}
              internalTransfers={state.internalTransfers}
              creditCardExpenses={state.creditCardExpenses}
              paymentGroups={state.paymentGroups}
              customCategories={state.settings.customCategories}
              categoryBudgets={state.settings.categoryBudgets}
              subTab={txSubTab}
              onSubTabChange={setTxSubTab}
              onAdd={addTransaction}
              onUpdate={updateTransaction}
              onDelete={deleteTransaction}
              onBulkUpdateCategory={bulkUpdateCategoryByTitle}
              onUpdateCategoryBudget={updateCategoryBudget}
              onAddGroup={addPaymentGroup}
              onUpdateGroup={updatePaymentGroup}
              onDeleteGroup={deletePaymentGroup}
              onToggleTxGroup={toggleTransactionGroup}
            />
          )}
          {activeTab === 'subscriptions' && (
            <SubscriptionsTab
              subscriptions={state.subscriptions}
              rates={state.settings.rates}
              onAdd={addSubscription}
              onUpdate={updateSubscription}
              onToggle={toggleSubscription}
              onDelete={deleteSubscription}
            />
          )}
          {activeTab === 'installments' && (
            <InstallmentsTab
              installments={state.installments}
              receivables={state.receivables ?? []}
              cashBalance={state.cashBalance ?? 0}
              onAdd={addInstallment}
              onUpdate={updateInstallment}
              onIncrementPaid={incrementInstallmentPaid}
              onDelete={deleteInstallment}
              onAddReceivable={addReceivable}
              onToggleReceivablePaid={toggleReceivablePaid}
              onDeleteReceivable={deleteReceivable}
              onUpdateCashBalance={updateCashBalance}
            />
          )}
          {activeTab === 'settings' && (
            <SettingsTab state={state} onUpdateState={setState} />
          )}
        </main>

        {/* Floating 5-second Undo Toast */}
        {undoToast && (
          <div
            role="status"
            className="fixed bottom-20 md:bottom-6 inset-x-4 md:left-auto md:right-6 md:w-96 z-40 flex items-center justify-between gap-3 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white border border-white/15 px-4 py-3 shadow-2xl"
          >
            <span className="text-xs font-semibold truncate">{undoToast.label}</span>
            <button
              type="button"
              onClick={handleUndo}
              className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-3 py-1.5 text-xs font-extrabold transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Geri Al
            </button>
          </div>
        )}

        {/* Floating Glass Pill Bottom Navigation (auto-hides when keyboard opens) */}
        {!keyboardOpen && (
          <nav className="md:hidden fixed bottom-3 inset-x-3 z-30 rounded-3xl border border-slate-200/90 dark:border-white/10 bg-white/90 dark:bg-[#0D1424]/92 backdrop-blur-xl shadow-2xl shadow-slate-950/30 px-1.5 py-1.5">
            <div className="grid grid-cols-6 gap-0.5">
              {mobileNavItems.map((item) => {
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-all ${
                      active
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.icon}
                    <span className="text-[10px] font-bold leading-none mt-0.5">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}

