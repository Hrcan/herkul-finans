import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  LayoutDashboard,
  LineChart,
  Moon,
  Receipt,
  Repeat,
  Settings,
  Sun,
} from 'lucide-react';
import { FinanceState, Installment, Subscription, Transaction } from './types/finance';
import { loadState, saveState } from './utils/storage';
import { HerkulLogo } from './components/HerkulLogo';
import { DashboardTab } from './components/DashboardTab';
import { TransactionsTab } from './components/TransactionsTab';
import { SubscriptionsTab } from './components/SubscriptionsTab';
import { InstallmentsTab } from './components/InstallmentsTab';
import { ForecastTab } from './components/ForecastTab';
import { SettingsTab } from './components/SettingsTab';

type TabKey =
  | 'dashboard'
  | 'forecast'
  | 'transactions'
  | 'subscriptions'
  | 'installments'
  | 'settings';

interface AndroidThemeWindow extends Window {
  HerkulAndroid?: {
    setThemeColors?: (bgHex: string, isLight: boolean) => void;
  };
}

export default function App() {
  const [state, setState] = useState<FinanceState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark =
      state.settings.theme === 'dark' ||
      (state.settings.theme === 'system' && prefersDark);

    document.documentElement.classList.toggle('dark', isDark);

    const themeColor = isDark ? '#0B1120' : '#F8FAFC';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', themeColor);

    const win = window as AndroidThemeWindow;
    win.HerkulAndroid?.setThemeColors?.(themeColor, !isDark);
  }, [state.settings.theme]);

  const toggleQuickTheme = () => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  };

  const addTransaction = (tx: Omit<Transaction, 'id'>) => {
    setState((prev) => ({
      ...prev,
      transactions: [{ ...tx, id: `tx-${Date.now()}` }, ...prev.transactions],
    }));
  };

  const deleteTransaction = (id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  };

  const addSubscription = (sub: Omit<Subscription, 'id'>) => {
    setState((prev) => ({
      ...prev,
      subscriptions: [{ ...sub, id: `sub-${Date.now()}` }, ...prev.subscriptions],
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

  const incrementInstallmentPaid = (id: string) => {
    setState((prev) => ({
      ...prev,
      installments: prev.installments.map((i) =>
        i.id === id ? { ...i, paidMonths: Math.min(i.totalMonths, i.paidMonths + 1) } : i
      ),
    }));
  };

  const deleteInstallment = (id: string) => {
    setState((prev) => ({
      ...prev,
      installments: prev.installments.filter((i) => i.id !== id),
    }));
  };

  const navItems: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Özet', icon: <LayoutDashboard className="h-5 w-5" /> },
    { key: 'forecast', label: 'Öngörü', icon: <LineChart className="h-5 w-5" /> },
    { key: 'transactions', label: 'İşlemler', icon: <Receipt className="h-5 w-5" /> },
    { key: 'subscriptions', label: 'Abonelik', icon: <Repeat className="h-5 w-5" /> },
    { key: 'installments', label: 'Taksit', icon: <CreditCard className="h-5 w-5" /> },
    { key: 'settings', label: 'Ayarlar', icon: <Settings className="h-5 w-5" /> },
  ];

  const isDarkActive =
    state.settings.theme === 'dark' ||
    (state.settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex">
      {/* Tablet / Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-950/80 backdrop-blur-md z-30">
        <div className="p-5 flex items-center gap-3 border-b border-slate-200/70 dark:border-slate-800/70">
          <HerkulLogo className="h-10 w-10 shrink-0 rounded-xl shadow-sm" />
          <div className="min-w-0">
            <p className="text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
              Herkül Finans
            </p>
            <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              v1.2.0 • {state.settings.deviceName}
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200/70 dark:border-slate-800/70">
          <button
            type="button"
            onClick={toggleQuickTheme}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
          >
            {isDarkActive ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-500" />}
            {isDarkActive ? 'Açık Temaya Geç' : 'Koyu Temaya Geç'}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col md:pl-64 min-w-0">
        {/* Mobile Header */}
        <header className="md:hidden sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#0B1120]/90 backdrop-blur-md safe-top">
          <div className="px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <HerkulLogo className="h-9 w-9 shrink-0 rounded-xl shadow-sm" />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                    Herkül Finans
                  </span>
                  <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    v1.2.0
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Yerel • {state.settings.deviceName}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label="Temayı değiştir"
              className="rounded-xl p-2 bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200"
            >
              {isDarkActive ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-500" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 py-5 pb-24 md:pb-10">
          {activeTab === 'dashboard' && (
            <DashboardTab state={state} onNavigate={(t) => setActiveTab(t)} />
          )}
          {activeTab === 'forecast' && <ForecastTab state={state} />}
          {activeTab === 'transactions' && (
            <TransactionsTab
              transactions={state.transactions}
              onAdd={addTransaction}
              onDelete={deleteTransaction}
            />
          )}
          {activeTab === 'subscriptions' && (
            <SubscriptionsTab
              subscriptions={state.subscriptions}
              rates={state.settings.rates}
              onAdd={addSubscription}
              onToggle={toggleSubscription}
              onDelete={deleteSubscription}
            />
          )}
          {activeTab === 'installments' && (
            <InstallmentsTab
              installments={state.installments}
              onAdd={addInstallment}
              onIncrementPaid={incrementInstallmentPaid}
              onDelete={deleteInstallment}
            />
          )}
          {activeTab === 'settings' && (
            <SettingsTab state={state} onUpdateState={setState} />
          )}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md safe-bottom">
          <div className="grid grid-cols-6 px-1 pt-2">
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`flex flex-col items-center gap-0.5 py-1.5 rounded-xl transition-colors ${
                    active
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {item.icon}
                  <span className="text-[10px] font-semibold">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
