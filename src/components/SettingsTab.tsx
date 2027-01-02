import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileUp,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sun,
  Tablet,
  Tag,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CustomCategory,
  FinanceState,
  ThemeMode,
  TransactionType,
} from '../types/finance';
import {
  createEmptyState,
  createStarterState,
  getLocalTodayISO,
  safeJsonParse,
  sanitizeFinanceState,
  slugifyDevice,
} from '../utils/storage';
import {
  cycleLabel,
  formatCurrency,
  frequencyLabel,
  getTransactionFrequency,
  getUpcomingRemindersSummary,
  subscriptionMonthlyTRY,
  subscriptionYearlyTRY,
} from '../utils/finance';
import {
  parseBankStatementFile,
  StatementImportPreview,
} from '../utils/statementImporter';
import {
  addLog,
  clearLogs,
  formatLogsAsText,
  loadLogs,
  LogEntry,
  LogLevel,
  subscribeLogs,
} from '../utils/logger';

interface AndroidBridgeWindow extends Window {
  HerkulAndroid?: {
    saveBackupFile: (filename: string, content: string, mimeType: string) => string;
    shareText: (title: string, content: string) => void;
    setThemeColors: (bgHex: string, isLight: boolean) => void;
    schedulePaymentReminders?: (enabled: boolean, hour: number, title: string, body: string) => void;
    sendTestNotification?: (title: string, body: string) => void;
  };
}

const CUSTOM_EMOJIS = [
  '🏠', '🚗', '⛽', '🛒', '🍽️', '☕', '💊', '🩺', '⚡', '📱',
  '🎓', '🐱', '🎬', '🎮', '✈️', '🎁', '🛠️', '👕', '🏦', '📦',
  '💼', '💻', '📈', '💰',
];

const REMINDER_DAYS_OPTIONS = [0, 1, 2];
const REMINDER_HOURS_OPTIONS = [8, 9, 10, 19];
const MAX_JSON_BACKUP_BYTES = 5 * 1024 * 1024;

function sanitizeCsvCell(val: string): string {
  const str = String(val);
  const isPureNumber = /^\s*[+-]?\d+([.,]\d+)?\s*$/.test(str);
  const safe = !isPureNumber && /^[\s]*[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

interface SettingsTabProps {
  state: FinanceState;
  onUpdateState: (next: FinanceState) => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({ state, onUpdateState }) => {
  const [deviceName, setDeviceName] = useState(state.settings.deviceName);
  const [usdRate, setUsdRate] = useState(String(state.settings.rates.USD));
  const [eurRate, setEurRate] = useState(String(state.settings.rates.EUR));
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>(() => loadLogs());
  const [logFilter, setLogFilter] = useState<'all' | LogLevel>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const statementInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Bank statement importer state
  const [statementLoading, setStatementLoading] = useState(false);
  const [statementPreview, setStatementPreview] = useState<StatementImportPreview | null>(null);

  // Custom category form state
  const [catType, setCatType] = useState<TransactionType>('expense');
  const [catName, setCatName] = useState('');
  const [catEmoji, setCatEmoji] = useState('📦');

  const reminders = state.settings.reminders ?? { enabled: true, daysBefore: 1, hour: 9 };
  const customCategories = state.settings.customCategories ?? [];

  useEffect(() => {
    setDeviceName(state.settings.deviceName);
    setUsdRate(String(state.settings.rates.USD));
    setEurRate(String(state.settings.rates.EUR));
  }, [state.settings.deviceName, state.settings.rates.USD, state.settings.rates.EUR]);

  useEffect(() => {
    return subscribeLogs(() => setLogs(loadLogs()));
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setStatusMsg(msg);
    toastTimerRef.current = setTimeout(() => {
      setStatusMsg(null);
      toastTimerRef.current = null;
    }, 4500);
  };

  const triggerDownload = (filename: string, content: string, mimeType: string) => {
    const win = window as AndroidBridgeWindow;
    if (win.HerkulAndroid?.saveBackupFile) {
      const res = win.HerkulAndroid.saveBackupFile(filename, content, mimeType);
      if (res === 'ok') {
        showToast(`İndirilenler/HerkulFinans klasörüne kaydedildi: ${filename}`);
        return;
      }
    }
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Dosya indirildi: ${filename}`);
  };

  const createStampedBackupPayload = () => {
    const date = getLocalTodayISO();
    const slug = slugifyDevice(state.settings.deviceName);
    const filename = `herkul-finans-${slug}-${date}.json`;
    const nowLabel = new Date().toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const stampedState: FinanceState = {
      ...state,
      settings: {
        ...state.settings,
        lastBackupAt: nowLabel,
      },
    };
    const payload = JSON.stringify(
      {
        app: 'Herkül Finans',
        exportedAt: new Date().toISOString(),
        deviceName: stampedState.settings.deviceName,
        data: stampedState,
      },
      null,
      2
    );
    onUpdateState(stampedState);
    return { date, filename, payload };
  };

  const handleExportJSON = () => {
    const { filename, payload } = createStampedBackupPayload();
    triggerDownload(filename, payload, 'application/json');
  };

  const handleShareBackup = () => {
    const { date, filename, payload } = createStampedBackupPayload();
    const win = window as AndroidBridgeWindow;
    if (win.HerkulAndroid?.shareText) {
      win.HerkulAndroid.shareText(`Herkül Finans Yedek (${state.settings.deviceName} - ${date})`, payload);
      return;
    }
    if (navigator.share) {
      navigator
        .share({
          title: `Herkül Finans Yedek (${state.settings.deviceName})`,
          text: payload,
        })
        .catch(() => {});
      return;
    }
    triggerDownload(filename, payload, 'application/json');
  };

  const handleExportCSV = () => {
    const date = getLocalTodayISO();
    const slug = slugifyDevice(state.settings.deviceName);
    const groupMap = new Map((state.paymentGroups ?? []).map((g) => [g.id, g.name]));
    const rows: string[][] = [
      ['Tür', 'Başlık', 'Kategori', 'Tutar (TRY)', 'Detay / Periyot', 'Tarih'],
    ];
    for (const tx of state.transactions) {
      const grpName = tx.groupId ? groupMap.get(tx.groupId) : undefined;
      const freqText = frequencyLabel(getTransactionFrequency(tx));
      rows.push([
        tx.type === 'income' ? 'Gelir' : 'Gider',
        tx.title,
        tx.category,
        String(tx.amount),
        grpName ? `${freqText} | Grup: ${grpName}` : freqText,
        tx.date,
      ]);
    }
    for (const sub of state.subscriptions) {
      const m = Math.round(subscriptionMonthlyTRY(sub, state.settings.rates));
      const y = Math.round(subscriptionYearlyTRY(sub, state.settings.rates));
      rows.push([
        'Abonelik',
        sub.name,
        sub.category,
        String(m),
        `${cycleLabel(sub.cycle)} | Yıllık: ${y} TRY (${sub.amount} ${sub.currency})`,
        `Her ayın ${sub.billingDay}. günü`,
      ]);
    }
    for (const inst of state.installments) {
      rows.push([
        inst.loanType === 'kmh' ? 'KMH' : 'Kredi/Taksit',
        inst.title,
        inst.category,
        String(inst.totalAmount),
        inst.loanType === 'kmh'
          ? `Faiz: %${inst.interestRate ?? 0}/ay`
          : `${inst.paidMonths}/${inst.totalMonths} taksit ödendi`,
        inst.startDate,
      ]);
    }
    for (const tr of state.internalTransfers ?? []) {
      rows.push([
        'Hesaplar Arası Transfer',
        `${tr.fromBank} → ${tr.toBank}`,
        'Transfer (Hariç)',
        String(tr.amount),
        tr.note || '',
        tr.date,
      ]);
    }
    for (const cc of state.creditCardExpenses ?? []) {
      rows.push([
        'KK Detay',
        cc.title,
        cc.category,
        String(cc.amount),
        `${cc.cardName} | Dönem: ${cc.statementMonth}`,
        cc.date,
      ]);
    }

    const csv =
      '\uFEFF' +
      rows
        .map((r) => r.map((cell) => sanitizeCsvCell(cell)).join(';'))
        .join('\n');
    triggerDownload(`herkul-finans-${slug}-${date}.csv`, csv, 'text/csv');
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_JSON_BACKUP_BYTES) {
      addLog('error', 'Backup', 'JSON geri yükleme başarısız: dosya boyutu 5 MB sınırını aşıyor');
      showToast('Yedek dosyası çok büyük (en fazla 5 MB desteklenir).');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = safeJsonParse<Record<string, unknown>>(String(reader.result));
        const candidate =
          parsed && typeof parsed === 'object' && 'data' in parsed && parsed.data
            ? parsed.data
            : parsed;
        const sanitized = sanitizeFinanceState(candidate, {
          deviceName: state.settings.deviceName,
          theme: state.settings.theme,
        });
        if (!sanitized) {
          addLog('error', 'Backup', 'JSON geri yükleme başarısız: geçersiz dosya formatı');
          showToast('Geçersiz yedek dosyası formatı.');
          return;
        }
        onUpdateState(sanitized);
        addLog(
          'info',
          'Backup',
          `JSON yedek geri yüklendi (${sanitized.transactions.length} işlem, ${sanitized.subscriptions.length} abonelik, ${sanitized.installments.length} kredi)`
        );
        showToast('Yedek başarıyla geri yüklendi!');
      } catch (err) {
        addLog(
          'error',
          'Backup',
          'JSON dosyası okunamadı',
          err instanceof Error ? err.message : String(err)
        );
        showToast('Dosya okunamadı. Lütfen geçerli bir JSON yedek dosyası seçin.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSelectStatement = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatementLoading(true);
    setStatementPreview(null);
    try {
      const preview = await parseBankStatementFile(
        file,
        state.transactions,
        state.internalTransfers ?? []
      );
      setStatementPreview(preview);
      addLog(
        'info',
        'Importer',
        `Ekstre analiz edildi: ${preview.newTransactions.length} yeni işlem, ${preview.newTransfers.length} transfer, ${preview.skippedDuplicates} tekrar atlandı`,
        preview.bankHint
      );
    } catch (err) {
      addLog(
        'error',
        'Importer',
        'Banka ekstresi okunamadı',
        err instanceof Error ? err.message : String(err)
      );
      showToast('Ekstre dosyası okunamadı. Lütfen Excel (.xlsx/.xls), CSV veya HTML dosyası seçin.');
    } finally {
      setStatementLoading(false);
      e.target.value = '';
    }
  };

  const handleConfirmStatementImport = () => {
    if (!statementPreview) return;
    const now = Date.now();
    const addedTx = statementPreview.newTransactions.map((tx, idx) => ({
      ...tx,
      id: `imp-tx-${now}-${idx}`,
    }));
    const addedTr = statementPreview.newTransfers.map((tr, idx) => ({
      ...tr,
      id: `imp-tr-${now}-${idx}`,
    }));

    onUpdateState({
      ...state,
      transactions: [...addedTx, ...state.transactions],
      internalTransfers: [...addedTr, ...(state.internalTransfers ?? [])],
    });
    addLog(
      'info',
      'Importer',
      `Ekstre içe aktarıldı: +${addedTx.length} işlem, +${addedTr.length} transfer`,
      statementPreview.bankHint
    );
    showToast(`+${addedTx.length} işlem ve +${addedTr.length} transfer eklendi.`);
    setStatementPreview(null);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const u = parseFloat(usdRate.replace(',', '.'));
    const eu = parseFloat(eurRate.replace(',', '.'));
    onUpdateState({
      ...state,
      settings: {
        ...state.settings,
        deviceName: deviceName.trim() || 'Cihazım',
        rates: {
          USD: !Number.isNaN(u) && u > 0 ? u : state.settings.rates.USD,
          EUR: !Number.isNaN(eu) && eu > 0 ? eu : state.settings.rates.EUR,
          updatedAt: getLocalTodayISO(),
        },
      },
    });
    showToast('Cihaz ve döviz kuru ayarları kaydedildi.');
  };

  const setTheme = (theme: ThemeMode) => {
    onUpdateState({
      ...state,
      settings: { ...state.settings, theme },
    });
  };

  const updateReminders = (patch: Partial<typeof reminders>) => {
    const nextReminders = { ...reminders, ...patch };
    onUpdateState({
      ...state,
      settings: { ...state.settings, reminders: nextReminders },
    });
  };

  const handleSendTestNotification = () => {
    const summary = getUpcomingRemindersSummary(state);
    const win = window as AndroidBridgeWindow;
    if (win.HerkulAndroid?.sendTestNotification) {
      win.HerkulAndroid.sendTestNotification(summary.title, summary.body);
      showToast('Test bildirimi gönderildi.');
      return;
    }
    if (typeof Notification !== 'undefined') {
      if (Notification.permission === 'granted') {
        new Notification(summary.title, { body: summary.body });
        showToast('Test bildirimi gönderildi.');
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then((perm) => {
          if (perm === 'granted') {
            new Notification(summary.title, { body: summary.body });
            showToast('Test bildirimi gönderildi.');
          } else {
            showToast('Bildirim izni reddedildi.');
          }
        });
      } else {
        showToast('Tarayıcı bildirim izni kapalı. APK üzerinde yerel bildirim çalışır.');
      }
      return;
    }
    showToast(`Önizleme: ${summary.title} — ${summary.body}`);
  };

  const handleAddCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = catName.trim();
    if (!trimmed) return;
    if (customCategories.some((c) => c.name.toLocaleLowerCase('tr-TR') === trimmed.toLocaleLowerCase('tr-TR') && c.type === catType)) {
      showToast('Bu kategori zaten ekli.');
      return;
    }
    const next: CustomCategory = { name: trimmed, emoji: catEmoji, type: catType };
    onUpdateState({
      ...state,
      settings: {
        ...state.settings,
        customCategories: [...customCategories, next],
      },
    });
    setCatName('');
    showToast(`Kategori eklendi: ${catEmoji} ${trimmed}`);
  };

  const handleDeleteCustomCategory = (cat: CustomCategory) => {
    onUpdateState({
      ...state,
      settings: {
        ...state.settings,
        customCategories: customCategories.filter(
          (c) => !(c.name === cat.name && c.type === cat.type)
        ),
      },
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Ayarlar & Yedekleme
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Telefon ve tablet verileri cihaz içinde bağımsız saklanır; dilediğinde Drive&apos;a veya dosyaya yedekle
        </p>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300"
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Theme Selector */}
      <section className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
          Görünüm Teması
        </h2>
        <div className="grid grid-cols-3 gap-2.5">
          {(
            [
              ['dark', 'Koyu', <Moon key="m" className="h-4 w-4" />],
              ['light', 'Açık', <Sun key="s" className="h-4 w-4" />],
              ['system', 'Sistem', <Monitor key="sys" className="h-4 w-4" />],
            ] as const
          ).map(([mode, label, icon]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTheme(mode)}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold border transition-colors ${
                state.settings.theme === mode
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Payment Reminder Notifications */}
      <section className="glass-card rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-emerald-500" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Ödeme Hatırlatıcı Bildirimleri
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Yaklaşan abonelik, kredi ve düzenli ödemeler için yerel Android bildirimi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => updateReminders({ enabled: !reminders.enabled })}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
              reminders.enabled
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
            }`}
          >
            {reminders.enabled ? 'Açık' : 'Kapalı'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Ne Kadar Önce Hatırlat?
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {REMINDER_DAYS_OPTIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => updateReminders({ daysBefore: d })}
                  className={`rounded-xl py-2 text-xs font-bold border transition-colors ${
                    reminders.daysBefore === d
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-100 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                  }`}
                >
                  {d === 0 ? 'Aynı gün' : `${d} gün önce`}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Bildirim Saati
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {REMINDER_HOURS_OPTIONS.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => updateReminders({ hour: h })}
                  className={`rounded-xl py-2 text-xs font-bold border tabular-nums transition-colors ${
                    reminders.hour === h
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-100 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                  }`}
                >
                  {String(h).padStart(2, '0')}:00
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSendTestNotification}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-700 px-4 py-2 text-xs font-bold text-white transition-colors"
        >
          <Bell className="h-3.5 w-3.5 text-emerald-400" />
          Test Bildirimi Gönder
        </button>
      </section>

      {/* Bank Statement Importer (Offline) */}
      <section className="glass-card rounded-3xl p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <FileUp className="h-4 w-4 text-sky-500" />
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Banka Ekstresi İçe Aktar (Excel / CSV / HTML)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Tamamen çevrimdışı analiz edilir. Kendi hesapların arası (Hürcan Omca) transferler
              ayrılır, tekrarlanan işlemler atlanır.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={statementLoading}
            onClick={() => statementInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 px-4 py-2.5 text-xs font-bold text-white transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4" />
            {statementLoading ? 'Analiz Ediliyor...' : 'Ekstre Dosyası Seç'}
          </button>
          <input
            ref={statementInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,.txt,.html,.htm"
            onChange={handleSelectStatement}
            className="hidden"
          />
          <span className="text-[11px] text-slate-400">
            Desteklenen: .xlsx, .xls, .csv, .txt, .html (Ziraat dahil)
          </span>
        </div>

        {statementPreview && (
          <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-sky-800 dark:text-sky-200">
                Önizleme: {statementPreview.fileName} ({statementPreview.bankHint})
              </p>
              <button
                type="button"
                onClick={() => setStatementPreview(null)}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-700 dark:text-slate-300"
              >
                İptal
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center tabular-nums">
              <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 p-2">
                <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                  +{statementPreview.newTransactions.length}
                </p>
                <p className="text-[10px] text-slate-500">Yeni İşlem</p>
              </div>
              <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 p-2">
                <p className="text-base font-extrabold text-sky-600 dark:text-sky-400">
                  +{statementPreview.newTransfers.length}
                </p>
                <p className="text-[10px] text-slate-500">Kendi Transfer</p>
              </div>
              <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 p-2">
                <p className="text-base font-extrabold text-amber-600 dark:text-amber-400">
                  {statementPreview.skippedDuplicates}
                </p>
                <p className="text-[10px] text-slate-500">Tekrar Atlandı</p>
              </div>
              <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 p-2">
                <p className="text-base font-extrabold text-slate-600 dark:text-slate-300">
                  {statementPreview.skippedNonIncome ?? 0}
                </p>
                <p className="text-[10px] text-slate-500">Gelir Dışı Giriş</p>
              </div>
            </div>

            {statementPreview.newTransactions.length > 0 && (
              <div className="max-h-36 overflow-y-auto space-y-1 text-[11px] bg-white/60 dark:bg-slate-950/50 rounded-xl p-2">
                {statementPreview.newTransactions.slice(0, 6).map((tx, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2">
                    <span className="truncate text-slate-700 dark:text-slate-200">
                      {tx.date} • {tx.title} ({tx.category})
                    </span>
                    <span
                      className={`font-bold tabular-nums shrink-0 ${
                        tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </span>
                  </div>
                ))}
                {statementPreview.newTransactions.length > 6 && (
                  <p className="text-center text-slate-400 pt-1">
                    ve +{statementPreview.newTransactions.length - 6} işlem daha...
                  </p>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={
                statementPreview.newTransactions.length === 0 &&
                statementPreview.newTransfers.length === 0
              }
              onClick={handleConfirmStatementImport}
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-2.5 text-xs font-bold text-white transition-colors"
            >
              İçe Aktar ({statementPreview.newTransactions.length} işlem,{' '}
              {statementPreview.newTransfers.length} transfer)
            </button>
          </div>
        )}
      </section>

      {/* Custom Categories */}
      <section className="glass-card rounded-3xl p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-purple-500" />
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Özel Kategoriler
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              İşlem eklerken ve filtrelerken görünecek kendi gider/gelir kategorilerini oluştur
            </p>
          </div>
        </div>

        <form onSubmit={handleAddCustomCategory} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
              <button
                type="button"
                onClick={() => setCatType('expense')}
                className={`rounded-lg py-1.5 text-xs font-bold transition-colors ${
                  catType === 'expense'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Gider
              </button>
              <button
                type="button"
                onClick={() => setCatType('income')}
                className={`rounded-lg py-1.5 text-xs font-bold transition-colors ${
                  catType === 'income'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Gelir
              </button>
            </div>
            <input
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Örn: Ev Tadilatı, Ekipman..."
              className="sm:col-span-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <button
              type="submit"
              className="sm:col-span-3 inline-flex items-center justify-center gap-1 rounded-xl bg-purple-600 hover:bg-purple-500 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Ekle ({catEmoji})
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CUSTOM_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setCatEmoji(em)}
                className={`h-8 w-8 rounded-lg text-sm flex items-center justify-center border transition-all ${
                  catEmoji === em
                    ? 'bg-purple-500/20 border-purple-500 scale-105'
                    : 'bg-slate-100 dark:bg-white/[0.04] border-transparent'
                }`}
              >
                {em}
              </button>
            ))}
          </div>
        </form>

        {customCategories.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {customCategories.map((c) => (
              <span
                key={`${c.type}-${c.name}`}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${
                  c.type === 'income'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                    : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25'
                }`}
              >
                <span>{c.emoji}</span>
                <span>{c.name}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteCustomCategory(c)}
                  aria-label={`${c.name} kategorisini sil`}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Device Identity & Exchange Rates */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Cihaz Kimliği & Döviz Kurları
          </h2>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Bu Cihazın Adı (Yedek dosyaları bu adla etiketlenir)
          </label>
          <div className="flex flex-wrap gap-2 mb-2">
            <button
              type="button"
              onClick={() => setDeviceName('Telefonum')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-emerald-500/15"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Telefonum
            </button>
            <button
              type="button"
              onClick={() => setDeviceName('Tabletim')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-emerald-500/15"
            >
              <Tablet className="h-3.5 w-3.5" />
              Tabletim
            </button>
          </div>
          <input
            type="text"
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              1 USD ($ → ₺)
            </label>
            <input
              type="number"
              step="0.01"
              value={usdRate}
              onChange={(e) => setUsdRate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              1 EUR (€ → ₺)
            </label>
            <input
              type="number"
              step="0.01"
              value={eurRate}
              onChange={(e) => setEurRate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 text-sm font-semibold text-white"
          >
            Ayarları Kaydet
          </button>
        </div>
      </form>

      {/* Backup & Restore Center */}
      <section className="glass-card rounded-3xl p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Yedekleme & Dışa Aktarma
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Verilerin yalnızca bu cihazda tutulur. Düzenli olarak Google Drive&apos;a veya İndirilenler klasörüne yedek alabilirsin.
            </p>
          </div>
          {state.settings.lastBackupAt && (
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
              Son yedek: {state.settings.lastBackupAt}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportJSON}
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-3 text-sm font-semibold text-white transition-colors"
          >
            <Download className="h-4 w-4" />
            JSON Yedek Al
          </button>

          <button
            type="button"
            onClick={handleShareBackup}
            className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 px-4 py-3 text-sm font-semibold text-white transition-colors"
          >
            <Share2 className="h-4 w-4" />
            Drive / Paylaş
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
            Excel / CSV İndir
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-emerald-500 px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 transition-colors"
          >
            <Upload className="h-4 w-4 text-sky-500" />
            JSON Yedek Yükle
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJSON}
            className="hidden"
          />
        </div>
      </section>

      {/* Data Management */}
      <section className="rounded-2xl bg-white dark:bg-slate-900/90 p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Veri Yönetimi</h2>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              const starter = createStarterState();
              starter.settings.deviceName = state.settings.deviceName;
              starter.settings.theme = state.settings.theme;
              starter.settings.customCategories = state.settings.customCategories;
              starter.settings.reminders = state.settings.reminders;
              onUpdateState(starter);
              showToast('Örnek veriler yüklendi.');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Örnek Veriyi Yükle
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Bu Cihazdaki Verileri Temizle
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const empty = createEmptyState(state.settings.deviceName);
                  empty.settings.theme = state.settings.theme;
                  empty.settings.customCategories = state.settings.customCategories;
                  empty.settings.reminders = state.settings.reminders;
                  onUpdateState(empty);
                  setConfirmReset(false);
                  showToast('Bu cihazdaki tüm veriler sıfırlandı.');
                }}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white"
              >
                Evet, Sıfırla
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-xl bg-slate-200 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                İptal
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Application Logs & Error Diagnostics */}
      <section className="glass-card rounded-3xl p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-500" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Uygulama Logları & Hata Kayıtları
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Hata veya beklenmeyen bir durum olursa logu indirip paylaşabilirsin
              </p>
            </div>
          </div>
          {(() => {
            const errCount = logs.filter((l) => l.level === 'error').length;
            return (
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums ${
                  errCount > 0
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {errCount} Hata • {logs.length} Kayıt
              </span>
            );
          })()}
        </div>

        {/* Log Actions */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => {
              const date = getLocalTodayISO();
              const slug = slugifyDevice(state.settings.deviceName);
              const text = formatLogsAsText(logs, state.settings.deviceName);
              triggerDownload(`herkul-finans-log-${slug}-${date}.txt`, text, 'text/plain');
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-bold text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Log İndir
          </button>

          <button
            type="button"
            onClick={() => {
              const text = formatLogsAsText(logs, state.settings.deviceName);
              const win = window as AndroidBridgeWindow;
              if (win.HerkulAndroid?.shareText) {
                win.HerkulAndroid.shareText('Herkül Finans Uygulama Logları', text);
                return;
              }
              if (navigator.share) {
                navigator.share({ title: 'Herkül Finans Logları', text }).catch(() => {});
                return;
              }
              navigator.clipboard?.writeText(text).then(() => showToast('Loglar panoya kopyalandı.'));
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-bold text-white"
          >
            <Share2 className="h-3.5 w-3.5" />
            Paylaş
          </button>

          <button
            type="button"
            onClick={() => {
              const text = formatLogsAsText(logs, state.settings.deviceName);
              navigator.clipboard
                ?.writeText(text)
                .then(() => showToast('Loglar panoya kopyalandı.'))
                .catch(() => showToast('Panoya kopyalanamadı, Log İndir kullanabilirsin.'));
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            <Copy className="h-3.5 w-3.5" />
            Kopyala
          </button>

          <button
            type="button"
            onClick={() => {
              clearLogs();
              showToast('Log kayıtları temizlendi.');
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Temizle
          </button>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'Tümü'],
              ['error', 'Hatalar'],
              ['warn', 'Uyarılar'],
              ['info', 'Bilgi'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setLogFilter(key)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                logFilter === key
                  ? 'bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950'
                  : 'bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable Log Console */}
        <div className="max-h-60 overflow-y-auto rounded-2xl bg-slate-950 text-slate-200 border border-white/10 p-3 font-mono text-[11px] space-y-2">
          {logs
            .filter((l) => (logFilter === 'all' ? true : l.level === logFilter))
            .slice(0, 60)
            .map((entry) => (
              <div
                key={entry.id}
                className="border-b border-white/[0.06] pb-1.5 last:border-0 last:pb-0"
              >
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-slate-500">
                    {new Date(entry.timestamp).toLocaleTimeString('tr-TR')}
                  </span>
                  <span
                    className={`rounded px-1 py-0.5 text-[9px] font-bold uppercase ${
                      entry.level === 'error'
                        ? 'bg-rose-500/20 text-rose-300'
                        : entry.level === 'warn'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {entry.level}
                  </span>
                  <span className="text-sky-400">[{entry.source}]</span>
                  <span className="text-slate-100 break-words">{entry.message}</span>
                </div>
                {entry.details && (
                  <p className="mt-1 pl-2 text-[10px] text-slate-400 whitespace-pre-wrap break-all">
                    {entry.details}
                  </p>
                )}
              </div>
            ))}
          {logs.filter((l) => (logFilter === 'all' ? true : l.level === logFilter)).length === 0 && (
            <p className="text-center text-slate-500 py-4">Bu filtrede log kaydı bulunmuyor.</p>
          )}
        </div>
      </section>
    </div>
  );
};

