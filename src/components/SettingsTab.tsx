import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Monitor,
  Moon,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sun,
  Tablet,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { FinanceState, ThemeMode } from '../types/finance';
import { createEmptyState, createStarterState, slugifyDevice } from '../utils/storage';
import {
  cycleLabel,
  subscriptionMonthlyTRY,
  subscriptionYearlyTRY,
} from '../utils/finance';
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
  };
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

  useEffect(() => {
    return subscribeLogs(() => setLogs(loadLogs()));
  }, []);

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 4000);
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

  const stampBackup = () => {
    const nowLabel = new Date().toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    onUpdateState({
      ...state,
      settings: {
        ...state.settings,
        lastBackupAt: nowLabel,
      },
    });
  };

  const handleExportJSON = () => {
    const date = new Date().toISOString().slice(0, 10);
    const slug = slugifyDevice(state.settings.deviceName);
    const filename = `herkul-finans-${slug}-${date}.json`;
    const payload = JSON.stringify(
      {
        app: 'Herkül Finans',
        exportedAt: new Date().toISOString(),
        deviceName: state.settings.deviceName,
        data: state,
      },
      null,
      2
    );
    stampBackup();
    triggerDownload(filename, payload, 'application/json');
  };

  const handleShareBackup = () => {
    const date = new Date().toISOString().slice(0, 10);
    const payload = JSON.stringify(
      {
        app: 'Herkül Finans',
        exportedAt: new Date().toISOString(),
        deviceName: state.settings.deviceName,
        data: state,
      },
      null,
      2
    );
    stampBackup();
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
    handleExportJSON();
  };

  const handleExportCSV = () => {
    const date = new Date().toISOString().slice(0, 10);
    const slug = slugifyDevice(state.settings.deviceName);
    const rows: string[][] = [
      ['Tür', 'Başlık', 'Kategori', 'Tutar (TRY)', 'Detay / Periyot', 'Tarih'],
    ];
    for (const tx of state.transactions) {
      rows.push([
        tx.type === 'income' ? 'Gelir' : 'Gider',
        tx.title,
        tx.category,
        String(tx.amount),
        tx.recurring ? 'Her ay' : 'Tek seferlik',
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
        'Taksit',
        inst.title,
        inst.category,
        String(inst.totalAmount),
        `${inst.paidMonths}/${inst.totalMonths} taksit ödendi`,
        inst.startDate,
      ]);
    }

    const csv =
      '\uFEFF' +
      rows
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
        .join('\n');
    triggerDownload(`herkul-finans-${slug}-${date}.csv`, csv, 'text/csv');
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const imported: FinanceState = parsed.data ? parsed.data : parsed;
        if (
          !Array.isArray(imported.transactions) ||
          !Array.isArray(imported.subscriptions) ||
          !Array.isArray(imported.installments)
        ) {
          addLog('error', 'Backup', 'JSON geri yükleme başarısız: geçersiz dosya formatı', file.name);
          showToast('Geçersiz yedek dosyası formatı.');
          return;
        }
        onUpdateState({
          ...imported,
          internalTransfers: Array.isArray(imported.internalTransfers)
            ? imported.internalTransfers
            : [],
          creditCardExpenses: Array.isArray(imported.creditCardExpenses)
            ? imported.creditCardExpenses
            : [],
          settings: {
            ...state.settings,
            ...(imported.settings || {}),
          },
        });
        setDeviceName(imported.settings?.deviceName || state.settings.deviceName);
        setUsdRate(String(imported.settings?.rates?.USD ?? state.settings.rates.USD));
        setEurRate(String(imported.settings?.rates?.EUR ?? state.settings.rates.EUR));
        addLog(
          'info',
          'Backup',
          `JSON yedek geri yüklendi (${imported.transactions.length} işlem, ${imported.subscriptions.length} abonelik, ${imported.installments.length} kredi)`,
          file.name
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
          updatedAt: new Date().toISOString().slice(0, 10),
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
              const date = new Date().toISOString().slice(0, 10);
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
