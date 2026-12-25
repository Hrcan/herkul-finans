import React from 'react';
import { AlertTriangle, Download, RefreshCw } from 'lucide-react';
import { addLog, formatLogsAsText, loadLogs } from '../utils/logger';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error?.message || 'Beklenmeyen ekran hatası' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    addLog(
      'error',
      'ErrorBoundary',
      error?.message || 'React bileşen hatası',
      `${error?.stack || ''}\n${info?.componentStack || ''}`.trim()
    );
  }

  handleExportLogs = () => {
    const text = formatLogsAsText(loadLogs());
    const filename = `herkul-finans-hata-log-${new Date().toISOString().slice(0, 10)}.txt`;
    const win = window as unknown as {
      HerkulAndroid?: { saveBackupFile?: (f: string, c: string, m: string) => string };
    };
    if (win.HerkulAndroid?.saveBackupFile) {
      win.HerkulAndroid.saveBackupFile(filename, text, 'text/plain');
      return;
    }
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#070B14] text-slate-100 flex items-center justify-center p-5">
          <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-rose-500/30 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-400">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <h1 className="text-base font-extrabold">Bir Hata Oluştu</h1>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Hata ayrıntıları otomatik olarak uygulama loglarına kaydedildi. Log dosyasını indirip paylaşabilir veya uygulamayı yenileyebilirsin.
            </p>
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3 text-[11px] font-mono text-rose-300 break-words">
              {this.state.errorMessage}
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={this.handleExportLogs}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-slate-800 hover:bg-slate-700 py-2.5 text-xs font-bold text-white"
              >
                <Download className="h-4 w-4" />
                Logu İndir
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-bold text-white"
              >
                <RefreshCw className="h-4 w-4" />
                Yenile
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
