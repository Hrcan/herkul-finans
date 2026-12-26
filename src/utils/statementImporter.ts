import * as XLSX from 'xlsx';
import { InternalTransfer, Transaction } from '../types/finance';
import { guessExpenseCategory } from './finance';

export interface StatementImportPreview {
  bankHint: string;
  fileName: string;
  newTransactions: Omit<Transaction, 'id'>[];
  newTransfers: Omit<InternalTransfer, 'id'>[];
  skippedDuplicates: number;
  skippedNonIncome: number;
}

function normalizeUpperTR(value: string): string {
  return value.toLocaleUpperCase('tr-TR').replace(/\s+/g, ' ').trim();
}

function parseDateValue(raw: unknown): string | null {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    const d = XLSX.SSF.parse_date_code(raw);
    if (d && d.y >= 2000 && d.y <= 2100) {
      return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
    }
  }
  const s = String(raw).trim();
  const iso = s.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (iso) {
    const [, y, m, d] = iso;
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
  }
  const tr = s.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (tr) {
    const [, d, m, y] = tr;
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
  }
  return null;
}

function parseAmountValue(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (raw == null) return null;
  let s = String(raw)
    .replace(/\u00a0/g, ' ')
    .replace(/[₺TLTRY€$]/gi, '')
    .trim();
  if (!s || s === '-' || s === '--') return null;

  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1).trim();
  }
  if (s.endsWith('-')) {
    negative = true;
    s = s.slice(0, -1).trim();
  }
  if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1).trim();
  }
  if (s.startsWith('+')) {
    s = s.slice(1).trim();
  }
  s = s.replace(/\s+/g, '');

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastDot !== -1 && lastComma !== -1) {
    if (lastComma > lastDot) {
      // Turkish format: 1.234,56
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 1,234.56
      s = s.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    const after = s.length - lastComma - 1;
    if (after === 2 || after === 1) {
      s = s.replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (lastDot !== -1) {
    const dots = s.split('.').length - 1;
    const after = s.length - lastDot - 1;
    if (dots > 1 || after === 3) {
      s = s.replace(/\./g, '');
    }
  }

  const num = parseFloat(s);
  if (!Number.isFinite(num) || num === 0) return null;
  return negative ? -Math.abs(num) : num;
}

function detectBankHint(fileName: string, textSample: string): string {
  const u = normalizeUpperTR(`${fileName} ${textSample.slice(0, 1500)}`);
  if (u.includes('HALKBANK') || u.includes('PARAF')) return 'Halkbank';
  if (u.includes('ZİRAAT') || u.includes('ZIRAAT')) return 'Ziraat Bankası';
  if (u.includes('GARANTİ') || u.includes('GARANTI')) return 'Garanti BBVA';
  if (u.includes('İŞ BANKASI') || u.includes('ISBANK') || u.includes('İŞBANK')) return 'İş Bankası';
  if (u.includes('VAKIF')) return 'VakıfBank';
  if (u.includes('AKBANK')) return 'Akbank';
  if (u.includes('YAPI KREDİ') || u.includes('YAPIKREDI')) return 'Yapı Kredi';
  if (u.includes('ENPARA') || u.includes('QNB')) return 'Enpara / QNB';
  return 'Banka';
}

function detectTargetBank(desc: string): string {
  const u = normalizeUpperTR(desc);
  if (u.includes('GARANTİ') || u.includes('GARANTI')) return 'Garanti BBVA';
  if (u.includes('ZİRAAT') || u.includes('ZIRAAT')) return 'Ziraat Bankası';
  if (u.includes('İŞ BANKASI') || u.includes('İŞBANK') || u.includes('ISBANK')) return 'İş Bankası';
  if (u.includes('VAKIF')) return 'VakıfBank';
  if (u.includes('AKBANK')) return 'Akbank';
  if (u.includes('YAPI KREDİ') || u.includes('YAPIKREDI')) return 'Yapı Kredi';
  if (u.includes('HALKBANK')) return 'Halkbank';
  if (u.includes('ENPARA') || u.includes('QNB')) return 'Enpara / QNB';
  if (u.includes('PAPARA')) return 'Papara';
  return 'Kendi Hesabım';
}

/**
 * Carefully distinguishes own-account transfers ("Hürcan Omca") from
 * third-party transfers whose memo merely contains "HÜRCAN OMCA TARAFINDAN GÖNDERİLEN".
 */
function isOwnAccountTransfer(desc: string, amount: number): boolean {
  const u = normalizeUpperTR(desc);

  if (u.includes('VİRMAN') || u.includes('VIRMAN') || u.includes('HESAPLAR ARASI') || u.includes('KENDİ HESABIM')) {
    return true;
  }

  // Extract recipient / primary counterparty segment BEFORE comma, asterisk or sender phrase
  const withoutSenderMemo = u
    .replace(/HÜRCAN\s+OMCA\s+TARAFINDAN\s+GÖNDERİLEN.*$/g, '')
    .replace(/HURCAN\s+OMCA\s+TARAFINDAN\s+GONDERILEN.*$/g, '')
    .replace(/GÖNDEREN\s*:\s*HÜRCAN\s+OMCA/g, '')
    .replace(/GONDEREN\s*:\s*HURCAN\s+OMCA/g, '');

  const firstPart = withoutSenderMemo.split(/[,*]| - |AÇIKLAMA:|ACIKLAMA:/)[0] || withoutSenderMemo;

  // Explicit recipient label
  const recipientMatch = withoutSenderMemo.match(/ALICI\s*:\s*([^,*;-]+)/);
  if (recipientMatch) {
    const rec = recipientMatch[1];
    return rec.includes('HÜRCAN') || rec.includes('HURCAN') || rec.includes('OMCA');
  }

  // Outgoing transfers mentioning third party name before comma/memo are NOT own-account
  if (amount < 0 && (u.includes('TARAFINDAN GÖNDERİLEN') || u.includes('TARAFINDAN GONDERILEN'))) {
    // Check if the prefix explicitly says HÜRCAN OMCA as recipient (not just sender)
    return firstPart.includes('HÜRCAN') || firstPart.includes('HURCAN');
  }

  if (
    firstPart.includes('HÜRCAN OMCA') ||
    firstPart.includes('HURCAN OMCA') ||
    (withoutSenderMemo.includes('HÜRCAN OMCA') && !/(?:BEYZA|TÜLİN|TULIN|AYŞE|MERVE|MEHMET|AHMET|ALİ|FATMA|ZEYNEP)/.test(firstPart))
  ) {
    return true;
  }

  return false;
}

function makeDedupKey(date: string, amount: number, title: string): string {
  const normTitle = title.slice(0, 20).toLocaleLowerCase('tr-TR').trim();
  return `${date}|${Math.round(Math.abs(amount) * 100)}|${normTitle}`;
}

function extractRowsFromMatrix(matrix: unknown[][]): { date: string; title: string; amount: number }[] {
  const results: { date: string; title: string; amount: number }[] = [];

  // Try to locate header row
  let headerIdx = -1;
  let dateCol = -1;
  let descCol = -1;
  let amountCol = -1;
  let debitCol = -1;
  let creditCol = -1;

  for (let r = 0; r < Math.min(40, matrix.length); r++) {
    const row = matrix[r];
    if (!Array.isArray(row) || row.length < 2) continue;
    const upperCells = row.map((c) => normalizeUpperTR(String(c ?? '')));

    const dIdx = upperCells.findIndex((c) => c === 'TARİH' || c === 'TARIH' || c.includes('İŞLEM TARİH') || c.includes('ISLEM TARIH') || c === 'DATE');
    const descIdx = upperCells.findIndex((c) => c.includes('AÇIKLAMA') || c.includes('ACIKLAMA') || c.includes('İŞLEM') || c.includes('DESCRIPTION') || c.includes('DETAY'));
    const amtIdx = upperCells.findIndex((c) => c === 'TUTAR' || c.includes('İŞLEM TUTAR') || c.includes('ISLEM TUTAR') || c === 'AMOUNT' || c.includes('TUTAR (TL)') || c.includes('TUTAR(TL)'));
    const debIdx = upperCells.findIndex((c) => c === 'BORÇ' || c === 'BORC' || c.includes('GİDEN') || c.includes('DEBIT'));
    const credIdx = upperCells.findIndex((c) => c === 'ALACAK' || c.includes('GELEN') || c.includes('CREDIT'));

    if (dIdx !== -1 && (amtIdx !== -1 || debIdx !== -1 || credIdx !== -1)) {
      headerIdx = r;
      dateCol = dIdx;
      descCol = descIdx !== -1 ? descIdx : dIdx + 1;
      amountCol = amtIdx;
      debitCol = debIdx;
      creditCol = credIdx;
      break;
    }
  }

  const startRow = headerIdx !== -1 ? headerIdx + 1 : 0;

  for (let r = startRow; r < matrix.length; r++) {
    const row = matrix[r];
    if (!Array.isArray(row) || row.length < 2) continue;

    let date: string | null = null;
    let title = '';
    let amount: number | null = null;

    if (headerIdx !== -1) {
      date = parseDateValue(row[dateCol]);
      title = String(row[descCol] ?? '').replace(/\s+/g, ' ').trim();
      if (amountCol !== -1) {
        amount = parseAmountValue(row[amountCol]);
      } else {
        const debit = debitCol !== -1 ? parseAmountValue(row[debitCol]) : null;
        const credit = creditCol !== -1 ? parseAmountValue(row[creditCol]) : null;
        if (debit !== null && debit !== 0) amount = -Math.abs(debit);
        else if (credit !== null && credit !== 0) amount = Math.abs(credit);
      }
    } else {
      // Heuristic fallback per row: first date cell, longest non-numeric text cell, amount cell
      let dateIdx = -1;
      for (let c = 0; c < row.length; c++) {
        const parsedD = parseDateValue(row[c]);
        if (parsedD) {
          date = parsedD;
          dateIdx = c;
          break;
        }
      }
      if (!date) continue;

      let bestTextLen = 0;
      for (let c = 0; c < row.length; c++) {
        if (c === dateIdx) continue;
        const rawStr = String(row[c] ?? '').trim();
        if (!rawStr) continue;
        if (rawStr.length > bestTextLen && /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(rawStr)) {
          bestTextLen = rawStr.length;
          title = rawStr.replace(/\s+/g, ' ');
        }
      }

      // Take the first valid numeric amount that isn't obviously a balance (prefer right-before-last if >1)
      const candidates: number[] = [];
      for (let c = 0; c < row.length; c++) {
        if (c === dateIdx) continue;
        const rawStr = String(row[c] ?? '').trim();
        if (!rawStr || /[A-Za-zÇĞİÖŞÜçğıöşü]{3,}/.test(rawStr)) continue;
        const val = parseAmountValue(row[c]);
        if (val !== null) candidates.push(val);
      }
      if (candidates.length > 0) {
        amount = candidates[0];
      }
    }

    if (!date || amount === null || amount === 0) continue;
    if (!title) title = 'Banka İşlemi';
    const titleU = normalizeUpperTR(title);
    if (titleU === 'DEVİR' || titleU === 'DEVIR' || titleU === 'TOPLAM' || titleU.includes('BAKİYE ÖZET')) {
      continue;
    }

    results.push({ date, title, amount });
  }

  return results;
}

function extractRowsFromHTML(html: string): { date: string; title: string; amount: number }[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const tables = Array.from(doc.querySelectorAll('table'));
  let bestRows: { date: string; title: string; amount: number }[] = [];

  for (const table of tables) {
    const matrix: unknown[][] = [];
    const trs = Array.from(table.querySelectorAll('tr'));
    for (const tr of trs) {
      const cells = Array.from(tr.querySelectorAll('th, td')).map((el) =>
        (el.textContent || '').replace(/\s+/g, ' ').trim()
      );
      if (cells.length >= 2) matrix.push(cells);
    }
    const extracted = extractRowsFromMatrix(matrix);
    if (extracted.length > bestRows.length) {
      bestRows = extracted;
    }
  }
  return bestRows;
}

export async function parseBankStatementFile(
  file: File,
  existingTransactions: Transaction[],
  existingTransfers: InternalTransfer[] = []
): Promise<StatementImportPreview> {
  const nameLower = file.name.toLowerCase();
  let rawRows: { date: string; title: string; amount: number }[] = [];
  let textSample = '';

  if (nameLower.endsWith('.html') || nameLower.endsWith('.htm')) {
    const text = await file.text();
    textSample = text;
    rawRows = extractRowsFromHTML(text);
  } else if (nameLower.endsWith('.csv') || nameLower.endsWith('.txt')) {
    const text = await file.text();
    textSample = text;
    const wb = XLSX.read(text, { type: 'string', raw: true });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '' });
    rawRows = extractRowsFromMatrix(matrix);
  } else {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const allMatrix: unknown[][] = [];
    for (const sheetName of wb.SheetNames) {
      const sheet = wb.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
      const extracted = extractRowsFromMatrix(matrix);
      if (extracted.length > rawRows.length) {
        rawRows = extracted;
        textSample = matrix.slice(0, 15).flat().join(' ');
      }
      if (allMatrix.length === 0) allMatrix.push(...matrix);
    }
  }

  const bankHint = detectBankHint(file.name, textSample);

  const existingKeys = new Set<string>();
  for (const tx of existingTransactions) {
    existingKeys.add(makeDedupKey(tx.date, tx.amount, tx.title));
  }
  for (const tr of existingTransfers) {
    existingKeys.add(makeDedupKey(tr.date, tr.amount, tr.note || `${tr.fromBank} ${tr.toBank}`));
  }

  const newTransactions: Omit<Transaction, 'id'>[] = [];
  const newTransfers: Omit<InternalTransfer, 'id'>[] = [];
  let skippedDuplicates = 0;
  let skippedNonIncome = 0;

  for (const row of rawRows) {
    const key = makeDedupKey(row.date, row.amount, row.title);
    if (existingKeys.has(key)) {
      skippedDuplicates += 1;
      continue;
    }

    const u = normalizeUpperTR(row.title);

    if (isOwnAccountTransfer(row.title, row.amount)) {
      existingKeys.add(key);
      const otherBank = detectTargetBank(row.title);
      newTransfers.push({
        date: row.date,
        fromBank: row.amount < 0 ? bankHint : otherBank,
        toBank: row.amount < 0 ? otherBank : bankHint,
        amount: Math.abs(row.amount),
        note: row.title,
      });
      continue;
    }

    if (row.amount > 0) {
      const isSalary = u.includes('MAAŞ') || u.includes('MAAS') || u.includes('İKRAMİYE') || u.includes('BORDRO');
      const isLoanDisbursal =
        u.includes('KREDİ KULLANDIRIM') ||
        u.includes('KREDI KULLANDIRIM') ||
        u.includes('İHTİYAÇ KREDİSİ') ||
        u.includes('IHTIYAC KREDISI') ||
        (u.includes('KREDİ') && u.includes('AKTARIM'));
      const isThirdPartyTransfer =
        u.includes('HAVALE') ||
        u.includes('FAST') ||
        u.includes('EFT') ||
        u.includes('TARAFINDAN AKTARILAN') ||
        u.includes('TARAFINDAN GÖNDERİLEN');

      if (isSalary || isLoanDisbursal || isThirdPartyTransfer) {
        existingKeys.add(key);
        newTransactions.push({
          title: row.title,
          amount: Math.abs(row.amount),
          type: 'income',
          category: isSalary
            ? 'Maaş'
            : isLoanDisbursal
            ? 'Diğer Gelir'
            : 'Gelen Havale / EFT / FAST',
          date: row.date,
          recurring: false,
          frequency: 'once',
          note: bankHint !== 'Banka' ? `${bankHint} ekstresinden aktarıldı` : undefined,
        });
      } else {
        skippedNonIncome += 1;
      }
      continue;
    }

    existingKeys.add(key);
    const category = guessExpenseCategory(row.title) || 'Diğer Gider';
    newTransactions.push({
      title: row.title,
      amount: Math.abs(row.amount),
      type: 'expense',
      category,
      date: row.date,
      recurring: false,
      frequency: 'once',
      note: bankHint !== 'Banka' ? `${bankHint} ekstresinden aktarıldı` : undefined,
    });
  }

  return {
    bankHint,
    fileName: file.name,
    newTransactions,
    newTransfers,
    skippedDuplicates,
    skippedNonIncome,
  };
}
