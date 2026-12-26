import React from 'react';

interface MoneyInputProps {
  value: string; // Raw numeric string with optional dot decimal, e.g. "100000" or "1250.5"
  onChange: (rawValue: string) => void;
  placeholder?: string;
  required?: boolean;
  suffix?: string;
  className?: string;
}

/**
 * Formats a raw numeric string ("100000.5") into Turkish display format ("100.000,5").
 */
export function formatDisplayNumber(raw: string): string {
  if (!raw) return '';
  const [intPart, decPart] = raw.split('.');
  const cleanInt = intPart.replace(/\D/g, '');
  const formattedInt = cleanInt.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (decPart !== undefined) {
    return `${formattedInt || '0'},${decPart.slice(0, 2)}`;
  }
  return formattedInt;
}

/**
 * Parses user-typed Turkish formatted text ("100.000,50") back to canonical numeric string ("100000.50").
 */
export function parseDisplayNumber(input: string): string {
  // If comma is present, always treat comma as Turkish decimal separator and dots as thousand separators
  if (input.includes(',')) {
    const [intRaw, ...rest] = input.split(',');
    const intDigits = intRaw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    const decDigits = rest.join('').replace(/\D/g, '').slice(0, 2);
    return `${intDigits || '0'}.${decDigits}`;
  }
  // If a single dot is present (e.g. Android decimal keypad emits "." instead of ","),
  // treat it as decimal when it ends with "." or has 1-2 digits after it (125.50 -> 125.50),
  // while preserving 3-digit Turkish thousand grouping (100.000 -> 100000).
  const dots = (input.match(/\./g) || []).length;
  if (dots === 1) {
    const [intRaw, decRaw] = input.split('.');
    if (decRaw.length <= 2 && /^\d*$/.test(decRaw)) {
      const intDigits = intRaw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
      return `${intDigits || '0'}.${decRaw}`;
    }
  }
  const digits = input.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return digits;
}

export const MoneyInput: React.FC<MoneyInputProps> = ({
  value,
  onChange,
  placeholder = '0',
  required = false,
  suffix,
  className = '',
}) => {
  const display = formatDisplayNumber(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = parseDisplayNumber(e.target.value);
    onChange(raw);
  };

  return (
    <div className="relative">
      <input
        type="text"
        inputMode="decimal"
        required={required}
        placeholder={placeholder}
        value={display}
        onChange={handleChange}
        className={`w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-sm font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
          suffix ? 'pr-10' : ''
        } ${className}`}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
          {suffix}
        </span>
      )}
    </div>
  );
};
