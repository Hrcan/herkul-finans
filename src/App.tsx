import React, { useEffect, useState } from 'react';
import { CreditCard, LayoutDashboard, LineChart, Receipt, Repeat } from 'lucide-react';
import { FinanceState, Installment, Subscription, Transaction } from './types/finance';
import { loadState, saveState } from './utils/storage';
import { HerkulLogo } from './components/HerkulLogo';
import { DashboardTab } from './components/DashboardTab';
import { TransactionsTab } from './components/TransactionsTab';
import { SubscriptionsTab } from './components/SubscriptionsTab';
import { InstallmentsTab } from './components/InstallmentsTab';
import { ForecastTab } from './components/ForecastTab';

type TabKey = 'dashboard' | 'forecast' | 'transactions' | 'subscriptions' | 'installments';

export default function App() {
  const [state, setState] = useState<FinanceState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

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
  ];

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#0B1120]/85 backdrop-blur-md safe-top">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <HerkulLogo className="h-9 w-9 shrink-0 rounded-xl shadow-sm" />
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Herkül Finans
              </span>
              <span className="ml-2 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                v1.1.0
              </span>
            </div>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Yerel Veri • {state.settings.deviceName}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-24">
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
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md safe-bottom">
        <div className="mx-auto max-w-5xl grid grid-cols-5 px-1 pt-2">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`flex flex-col items-center gap-1 py-1.5 rounded-xl transition-colors ${
                  active
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {item.icon}
                <span className="text-[11px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
