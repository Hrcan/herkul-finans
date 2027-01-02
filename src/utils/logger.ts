export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  id: string;
  timestamp: string; // ISO
  level: LogLevel;
  source: string;
  message: string;
  details?: string;
}

export const APP_VERSION = '3.0.0';
const LOG_STORAGE_KEY = 'herkul_finans_logs_v1';
const MAX_LOGS = 100;
const MAX_DETAILS_CHARS = 1000;

let listeners: Array<() => void> = [];
let globalInitialized = false;
let cachedLogs: LogEntry[] | null = null;
let isSavingLogs = false;

export function loadLogs(): LogEntry[] {
  if (cachedLogs !== null) return cachedLogs;
  try {
    const raw = localStorage.getItem(LOG_STORAGE_KEY);
    if (!raw) {
      cachedLogs = [];
      return cachedLogs;
    }
    const parsed = JSON.parse(raw);
    cachedLogs = Array.isArray(parsed) ? parsed : [];
    return cachedLogs;
  } catch {
    cachedLogs = [];
    return cachedLogs;
  }
}

function saveLogs(entries: LogEntry[]): void {
  if (isSavingLogs) return;
  isSavingLogs = true;
  try {
    const sliced = entries.slice(0, MAX_LOGS);
    cachedLogs = sliced;
    try {
      localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(sliced));
    } catch {
      // Ignore quota errors inside logger without recursing
    }
    listeners.forEach((fn) => fn());
  } finally {
    isSavingLogs = false;
  }
}

function formatSafeArg(arg: unknown): string {
  if (arg instanceof Error) {
    const stack = arg.stack ? `\n${arg.stack}` : '';
    return `${arg.name || 'Error'}: ${arg.message}${stack}`;
  }
  if (
    typeof arg === 'string' ||
    typeof arg === 'number' ||
    typeof arg === 'boolean' ||
    arg === null ||
    arg === undefined
  ) {
    return String(arg);
  }
  return '[Object]';
}

export function addLog(
  level: LogLevel,
  source: string,
  message: string,
  details?: string
): void {
  const entry: LogEntry = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    level,
    source,
    message: String(message).slice(0, 300),
    details: details ? String(details).slice(0, MAX_DETAILS_CHARS) : undefined,
  };
  const current = loadLogs();
  saveLogs([entry, ...current]);
}

export function clearLogs(): void {
  saveLogs([]);
  addLog('info', 'Logger', 'Log geçmişi temizlendi');
}

export function subscribeLogs(fn: () => void): () => void {
  listeners.push(fn);
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
}

export function formatLogsAsText(entries: LogEntry[], deviceName = 'Cihazım'): string {
  const header = [
    '========================================',
    `Herkül Finans v${APP_VERSION} — Uygulama Logları`,
    `Cihaz: ${deviceName}`,
    `Oluşturulma: ${new Date().toLocaleString('tr-TR')}`,
    `Toplam Kayıt: ${entries.length}`,
    '========================================',
    '',
  ].join('\n');

  const lines = entries.map((e) => {
    const dt = new Date(e.timestamp).toLocaleString('tr-TR');
    const lvl = e.level.toUpperCase().padEnd(5, ' ');
    const base = `[${dt}] [${lvl}] [${e.source}] ${e.message}`;
    return e.details ? `${base}\n  └─ ${e.details.replace(/\n/g, '\n     ')}` : base;
  });

  return header + lines.join('\n');
}

export function initGlobalErrorLogging(version = APP_VERSION): void {
  if (globalInitialized || typeof window === 'undefined') return;
  globalInitialized = true;

  const win = window as unknown as { HerkulAndroid?: unknown };
  const env = win.HerkulAndroid ? 'Android WebView' : 'Web/PWA';
  addLog(
    'info',
    'App',
    `Uygulama başlatıldı (v${version} • ${env} • ${window.innerWidth}x${window.innerHeight})`
  );

  window.addEventListener('error', (event) => {
    addLog(
      'error',
      'Runtime',
      event.message || 'Bilinmeyen çalışma zamanı hatası',
      `${event.filename || ''}:${event.lineno || 0}:${event.colno || 0}\n${event.error?.stack || ''}`.trim()
    );
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? `${reason.name || 'Error'}: ${reason.message}`
        : typeof reason === 'string'
        ? reason
        : 'Yakalanmamış Promise hatası';
    const stack =
      reason instanceof Error
        ? reason.stack
        : typeof reason === 'string'
        ? reason
        : undefined;
    addLog('error', 'Promise', msg, stack);
  });

  const origError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    origError(...args);
    if (isSavingLogs) return;
    try {
      const text = args.map(formatSafeArg).join(' ');
      addLog('error', 'Console', text.slice(0, 240), text.length > 240 ? text : undefined);
    } catch {
      // ignore
    }
  };
}
