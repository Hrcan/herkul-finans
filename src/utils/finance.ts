import {
  CATEGORY_EMOJI,
  Currency,
  CustomCategory,
  ExchangeRates,
  EXPENSE_CATEGORIES,
  FinanceState,
  INCOME_CATEGORIES,
  Installment,
  PaymentStatus,
  Subscription,
  Transaction,
  TransactionFrequency,
  TransactionType,
} from '../types/finance';
import { getLocalTodayISO } from './storage';

export function toTRY(amount: number, currency: Currency, rates: ExchangeRates): number {
  if (currency === 'USD') return amount * rates.USD;
  if (currency === 'EUR') return amount * rates.EUR;
  return amount;
}

export function getTransactionFrequency(tx: Transaction): TransactionFrequency {
  if (tx.frequency) return tx.frequency;
  return tx.recurring ? 'monthly' : 'once';
}

export function frequencyLabel(freq: TransactionFrequency): string {
  if (freq === 'monthly') return 'Aylık';
  if (freq === 'quarterly') return '3 Aylık';
  if (freq === 'semiannual') return '6 Aylık';
  if (freq === 'yearly') return 'Yıllık';
  return 'Tek Seferlik';
}

export function transactionMonthlyEquivalent(tx: Transaction): number {
  const freq = getTransactionFrequency(tx);
  if (freq === 'yearly') return tx.amount / 12;
  if (freq === 'semiannual') return tx.amount / 6;
  if (freq === 'quarterly') return tx.amount / 3;
  return tx.amount;
}

export function transactionAnnualEquivalent(tx: Transaction): number {
  const freq = getTransactionFrequency(tx);
  if (freq === 'monthly') return tx.amount * 12;
  if (freq === 'quarterly') return tx.amount * 4;
  if (freq === 'semiannual') return tx.amount * 2;
  return tx.amount; // yearly or once
}

export function subscriptionMonthlyTRY(sub: Subscription, rates: ExchangeRates): number {
  const inTry = toTRY(sub.amount, sub.currency, rates);
  if (sub.cycle === 'yearly') return inTry / 12;
  if (sub.cycle === 'semiannual') return inTry / 6;
  if (sub.cycle === 'quarterly') return inTry / 3;
  return inTry;
}

export function subscriptionYearlyTRY(sub: Subscription, rates: ExchangeRates): number {
  const inTry = toTRY(sub.amount, sub.currency, rates);
  if (sub.cycle === 'yearly') return inTry;
  if (sub.cycle === 'semiannual') return inTry * 2;
  if (sub.cycle === 'quarterly') return inTry * 4;
  return inTry * 12;
}

export function totalSubscriptionsMonthlyTRY(subs: Subscription[], rates: ExchangeRates): number {
  return subs
    .filter((s) => s.active)
    .reduce((sum, s) => sum + subscriptionMonthlyTRY(s, rates), 0);
}

export function totalSubscriptionsYearlyTRY(subs: Subscription[], rates: ExchangeRates): number {
  return subs
    .filter((s) => s.active)
    .reduce((sum, s) => sum + subscriptionYearlyTRY(s, rates), 0);
}

export const TR_LOAN_TAX_MULTIPLIER = 1.3; // KKDF (%15) + BSMV (%15)

export function effectiveMonthlyRate(inst: Pick<Installment, 'interestRate' | 'includeTax' | 'loanType'>): number {
  const rate = inst.interestRate ?? 0;
  if (rate <= 0) return 0;
  const applyTax = inst.includeTax ?? (inst.loanType === 'loan' || inst.loanType === 'kmh');
  return (rate / 100) * (applyTax ? TR_LOAN_TAX_MULTIPLIER : 1);
}

export function installmentMonthlyPayment(inst: Installment): number {
  if (inst.customMonthlyPayment && inst.customMonthlyPayment > 0) {
    return inst.customMonthlyPayment;
  }
  if (inst.loanType === 'kmh') {
    // Revolving overdraft: monthly outflow is the monthly interest + tax burden
    const r = effectiveMonthlyRate(inst);
    return inst.totalAmount * r;
  }
  if (inst.totalMonths <= 0) return 0;
  const r = effectiveMonthlyRate(inst);
  if (r <= 0) {
    return inst.totalAmount / inst.totalMonths;
  }
  const factor = Math.pow(1 + r, inst.totalMonths);
  return (inst.totalAmount * r * factor) / (factor - 1);
}

export function installmentTotalRepayment(inst: Installment): number {
  if (inst.loanType === 'kmh') return inst.totalAmount;
  return installmentMonthlyPayment(inst) * inst.totalMonths;
}

export function installmentRemainingMonths(inst: Installment): number {
  if (inst.loanType === 'kmh') return 999; // Revolving until paid off
  return Math.max(0, inst.totalMonths - inst.paidMonths);
}

export function installmentPaymentForStep(inst: Installment, activeStepZeroIdx: number): number {
  if (
    activeStepZeroIdx === 0 &&
    inst.paidMonths === 0 &&
    inst.firstPaymentAmount &&
    inst.firstPaymentAmount > 0
  ) {
    return inst.firstPaymentAmount;
  }
  return installmentMonthlyPayment(inst);
}

/**
 * Remaining total installment payments (principal + remaining interest/tax).
 * For KMH, returns the current used KMH debt balance.
 */
export function installmentRemainingDebt(inst: Installment): number {
  if (inst.loanType === 'kmh') return inst.totalAmount;
  const rem = installmentRemainingMonths(inst);
  if (rem <= 0) return 0;
  if (inst.paidMonths === 0 && inst.firstPaymentAmount && inst.firstPaymentAmount > 0) {
    return inst.firstPaymentAmount + installmentMonthlyPayment(inst) * (rem - 1);
  }
  return installmentMonthlyPayment(inst) * rem;
}

/**
 * Remaining principal balance (early payoff principal) after paidMonths.
 */
export function installmentRemainingPrincipal(inst: Installment): number {
  if (inst.loanType === 'kmh') return inst.totalAmount;
  if (inst.totalMonths <= 0) return 0;
  const rem = installmentRemainingMonths(inst);
  if (rem <= 0) return 0;
  const r = effectiveMonthlyRate(inst);
  if (r <= 0) {
    return (inst.totalAmount / inst.totalMonths) * rem;
  }
  const powN = Math.pow(1 + r, inst.totalMonths);
  const powK = Math.pow(1 + r, inst.paidMonths);
  return (inst.totalAmount * (powN - powK)) / (powN - 1);
}

export function kmhPaymentForCalendarMonth(inst: Installment, calendarMonth1To12: number): number {
  if (inst.loanType !== 'kmh') return 0;
  const monthlyEq = installmentMonthlyPayment(inst);
  if (inst.kmhBillingMonths && inst.kmhBillingMonths.length > 0) {
    if (!inst.kmhBillingMonths.includes(calendarMonth1To12)) return 0;
    return monthlyEq * (12 / inst.kmhBillingMonths.length);
  }
  return monthlyEq;
}

export function totalInstallmentsMonthlyTRY(
  installments: Installment[],
  monthKey?: string
): number {
  const now = new Date();
  const startOffset = now.getDate() >= 20 ? 1 : 0;
  const baseDate = new Date(now.getFullYear(), now.getMonth() + startOffset, 1);
  const baseKey = `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}`;
  const targetKey = monthKey && /^\d{4}-\d{2}$/.test(monthKey) ? monthKey : baseKey;
  const [ty, tm] = targetKey.split('-').map(Number);
  const [by, bm] = baseKey.split('-').map(Number);
  const diffFromBase = (ty - by) * 12 + (tm - bm);
  const currentMonthKey = getCurrentMonthKey();

  return installments
    .filter((i) => i.active && (i.loanType === 'kmh' || installmentRemainingMonths(i) > 0))
    .reduce((sum, i) => {
      if (i.loanType === 'kmh') {
        return sum + kmhPaymentForCalendarMonth(i, tm);
      }
      const rem = installmentRemainingMonths(i);
      if (rem <= 0) return sum;
      if (i.firstPaymentMonth && /^\d{4}-\d{2}$/.test(i.firstPaymentMonth)) {
        if (targetKey < i.firstPaymentMonth) return sum;
        const [fy, fm] = i.firstPaymentMonth.split('-').map(Number);
        const activeIdx = (ty - fy) * 12 + (tm - fm);
        if (activeIdx < 0 || activeIdx >= rem) return sum;
        return sum + installmentPaymentForStep(i, activeIdx);
      }
      if (diffFromBase >= 0 && diffFromBase < rem) {
        return sum + installmentPaymentForStep(i, diffFromBase);
      }
      if (targetKey === currentMonthKey && diffFromBase === -1 && rem > 0) {
        return sum + installmentMonthlyPayment(i);
      }
      return sum;
    }, 0);
}

export function totalReceivablesOpenTRY(state: FinanceState): number {
  return (state.receivables ?? [])
    .filter((r) => !r.paid)
    .reduce((sum, r) => sum + r.amount, 0);
}

export function totalInstallmentsRemainingDebt(installments: Installment[]): number {
  return installments
    .filter((i) => i.active)
    .reduce((sum, i) => sum + installmentRemainingDebt(i), 0);
}

export function totalInstallmentsRemainingPrincipal(installments: Installment[]): number {
  return installments
    .filter((i) => i.active)
    .reduce((sum, i) => sum + installmentRemainingPrincipal(i), 0);
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function isLoanOrKmhDuplicateTx(t: Transaction): boolean {
  const titleUp = t.title.toLocaleUpperCase('tr-TR');
  return (
    (t.category === 'Kredi / Banka' &&
      (titleUp.includes('TAKSİT') ||
        titleUp.includes('TAKSIT') ||
        titleUp.includes('KREDİ') ||
        titleUp.includes('KREDI') ||
        titleUp.includes('KMH') ||
        titleUp.includes('EK HESAP'))) ||
    (t.category === 'Kredi Kartı / Yapılandırma' &&
      (titleUp.includes('KREDİ KARTI') || titleUp.includes('YAPILANDIRMA') || titleUp.includes('KK ')))
  );
}

export function getExcludedGroupIds(state: FinanceState): Set<string> {
  const set = new Set<string>();
  for (const g of state.paymentGroups ?? []) {
    if (g.excludeFromBudget) set.add(g.id);
  }
  return set;
}

export type ExpenseBucket = 'consumption' | 'debt' | 'investment_transfer';

export function classifyExpenseBucket(category: string): ExpenseBucket {
  if (
    category === 'Kredi / Banka' ||
    category === 'Kredi Kartı / Yapılandırma' ||
    category === 'Banka Masraf & Komisyon'
  ) {
    return 'debt';
  }
  if (
    category === 'Yatırım / Birikim' ||
    category === 'Havale / EFT / Transfer' ||
    category === 'Nakit Çekim (ATM)'
  ) {
    return 'investment_transfer';
  }
  return 'consumption';
}

/**
 * Returns true only when `monthKey` (past or current) actually has a recorded bank statement
 * with >= 3 past-dated one-time loan/CC payment rows (preventing a single scheduled future CC
 * item from falsely marking an active month like Jan 2027 as a completed statement month).
 */
export function hasRecordedBankStatement(state: FinanceState, monthKey: string): boolean {
  const currentMonthKey = getCurrentMonthKey();
  if (monthKey > currentMonthKey) return false;
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const excludedGroupIds = getExcludedGroupIds(state);
  let loanOrCcCount = 0;
  for (const t of state.transactions) {
    if (t.type !== 'expense') continue;
    if (t.groupId && excludedGroupIds.has(t.groupId)) continue;
    if (getTransactionFrequency(t) !== 'once') continue;
    if (getMonthKey(t.date) !== monthKey) continue;
    if (t.date > todayStr) continue;
    if (t.category === 'Kredi / Banka' || t.category === 'Kredi Kartı / Yapılandırma') {
      loanOrCcCount += 1;
      if (loanOrCcCount >= 3) return true;
    }
  }
  return false;
}

export function getMonthlySummary(state: FinanceState, monthKey: string) {
  let recurringIncome = 0;
  let oneTimeIncome = 0;
  let salaryIncome = 0;
  let borrowingIncome = 0;
  let otherIncome = 0;
  let recurringExpenses = 0;
  let oneTimeExpenses = 0;

  let actualMonthLoanAndCC = 0;
  let actualMonthBillsAndSubs = 0;
  let actualMonthTransfers = 0;
  let actualMonthInvestment = 0;
  let actualMonthOther = 0;
  let actualMonthConsumption = 0;
  const hasActualRecordedStatement = hasRecordedBankStatement(state, monthKey);

  const excludedGroupIds = getExcludedGroupIds(state);

  for (const t of state.transactions) {
    if (t.groupId && excludedGroupIds.has(t.groupId)) continue;
    const freq = getTransactionFrequency(t);
    const txMonth = getMonthKey(t.date);
    if (freq === 'once') {
      if (txMonth !== monthKey) continue;
      if (t.type === 'income') {
        oneTimeIncome += t.amount;
        if (t.category === 'Maaş' || t.category === 'Prim / İkramiye') {
          salaryIncome += t.amount;
        } else if (t.category === 'Kredi / Nakit Avans') {
          borrowingIncome += t.amount;
        } else {
          otherIncome += t.amount;
        }
      } else {
        oneTimeExpenses += t.amount;
        const bucket = classifyExpenseBucket(t.category);
        if (bucket === 'consumption') {
          actualMonthConsumption += t.amount;
        }
        if (
          t.category === 'Kredi / Banka' ||
          t.category === 'Kredi Kartı / Yapılandırma' ||
          t.category === 'Banka Masraf & Komisyon'
        ) {
          actualMonthLoanAndCC += t.amount;
        } else if (t.category === 'Yatırım / Birikim') {
          actualMonthInvestment += t.amount;
        } else if (
          t.category === 'Faturalar' ||
          t.category === 'Bağış / Yardım' ||
          t.category === 'Dijital Abonelik & Yazılım'
        ) {
          actualMonthBillsAndSubs += t.amount;
        } else if (
          t.category === 'Havale / EFT / Transfer' ||
          t.category === 'Nakit Çekim (ATM)'
        ) {
          actualMonthTransfers += t.amount;
        } else {
          actualMonthOther += t.amount;
        }
      }
    } else {
      if (txMonth > monthKey) continue;
      const monthlyEq = transactionMonthlyEquivalent(t);
      if (t.type === 'income') {
        recurringIncome += monthlyEq;
        if (t.category === 'Maaş' || t.category === 'Prim / İkramiye') salaryIncome += monthlyEq;
        else if (t.category === 'Kredi / Nakit Avans') borrowingIncome += monthlyEq;
        else otherIncome += monthlyEq;
      } else {
        recurringExpenses += monthlyEq;
      }
    }
  }

  const income = recurringIncome + oneTimeIncome;

  const subscriptionsMonthly = totalSubscriptionsMonthlyTRY(
    state.subscriptions,
    state.settings.rates
  );
  const subscriptionsYearly = totalSubscriptionsYearlyTRY(
    state.subscriptions,
    state.settings.rates
  );
  const installmentsMonthly = totalInstallmentsMonthlyTRY(state.installments, monthKey);
  const installmentsRemainingDebt = totalInstallmentsRemainingDebt(state.installments);
  const installmentsRemainingPrincipal = totalInstallmentsRemainingPrincipal(state.installments);

  // If this month already has actual recorded bank statement outflows (loans/CC/bills),
  // use exact actual outflows so Dashboard reconciles 100% with PastHistory ("Son 12 Ay")
  // instead of double-adding projected installments & subscriptions on top of actual paid rows.
  const directExpenses = hasActualRecordedStatement
    ? oneTimeExpenses
    : recurringExpenses + oneTimeExpenses;
  const totalOutflow = hasActualRecordedStatement
    ? oneTimeExpenses
    : directExpenses + subscriptionsMonthly + installmentsMonthly;
  const recurringOutflow = recurringExpenses + subscriptionsMonthly + installmentsMonthly;
  const netBalance = income - totalOutflow;
  const recurringNetBalance = recurringIncome - recurringOutflow;

  return {
    income,
    recurringIncome,
    oneTimeIncome,
    salaryIncome,
    borrowingIncome,
    otherIncome,
    directExpenses,
    recurringExpenses,
    oneTimeExpenses,
    subscriptionsMonthly,
    subscriptionsYearly,
    installmentsMonthly,
    installmentsRemainingDebt,
    installmentsRemainingPrincipal,
    recurringOutflow,
    totalOutflow,
    netBalance,
    recurringNetBalance,
    hasActualRecordedStatement,
    actualMonthLoanAndCC,
    actualMonthBillsAndSubs,
    actualMonthTransfers,
    actualMonthInvestment,
    actualMonthOther,
    actualMonthConsumption,
  };
}

let privacyMaskEnabled = false;

export function setPrivacyMasking(enabled: boolean): void {
  privacyMaskEnabled = enabled;
}

export function formatCurrency(amount: number, currency: Currency = 'TRY'): string {
  const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₺';
  if (privacyMaskEnabled) {
    return currency === 'TRY' ? `•••• ${symbol}` : `${symbol}••••`;
  }
  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: currency === 'TRY' ? 0 : 2,
  }).format(Math.abs(amount));
  const sign = amount < 0 ? '-' : '';
  return currency === 'TRY' ? `${sign}${formatted} ${symbol}` : `${sign}${symbol}${formatted}`;
}

export function installmentFinishMonthLabel(inst: Installment): string {
  if (inst.loanType === 'kmh') return 'Sürekli (KMH)';
  const rem = installmentRemainingMonths(inst);
  if (rem <= 0) return 'Tamamlandı';
  const months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  if (inst.firstPaymentMonth && /^\d{4}-\d{2}$/.test(inst.firstPaymentMonth)) {
    const [fy, fm] = inst.firstPaymentMonth.split('-').map(Number);
    const finish = new Date(fy, fm - 1 + rem - 1, 1);
    return `${months[finish.getMonth()]} ${finish.getFullYear()}`;
  }
  const now = new Date();
  const startOffset = now.getDate() >= 20 ? 1 : 0;
  const finish = new Date(now.getFullYear(), now.getMonth() + startOffset + rem - 1, 1);
  return `${months[finish.getMonth()]} ${finish.getFullYear()}`;
}

export function cycleLabel(cycle: Subscription['cycle']): string {
  if (cycle === 'yearly') return 'Yıllık';
  if (cycle === 'semiannual') return '6 Aylık';
  if (cycle === 'quarterly') return '3 Aylık';
  return 'Aylık';
}

export function daysUntilBillingDay(billingDay: number): number {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = now.getDate();
  const daysInThisMonth = new Date(y, m + 1, 0).getDate();
  const clampedThisMonth = Math.min(daysInThisMonth, Math.max(1, billingDay));
  if (clampedThisMonth >= today) return clampedThisMonth - today;
  const daysInNextMonth = new Date(y, m + 2, 0).getDate();
  const clampedNextMonth = Math.min(daysInNextMonth, Math.max(1, billingDay));
  return daysInThisMonth - today + clampedNextMonth;
}

export function guessExpenseCategory(title: string): string | null {
  const t = title.toLocaleLowerCase('tr-TR');
  if (/(eczane|ilaç|ilac|ecz\.)/.test(t)) return 'İlaç / Eczane';
  if (/(hastane|doktor|sağlık|saglik|medical|diyet|klinik|muayene|tahlil|optik|diş)/.test(t))
    return 'Sağlık';
  if (/(yatırım|yatirim|hisse|borsa|lot talep|kuyumcu|altın|altin|gümüş|gumus|platin|paladyum|fon al|bes )/.test(t))
    return 'Yatırım / Birikim';
  if (/(benzin|mazot|akaryakıt|akaryakit|lpg|petrol|opet|shell|poas|po |bp |total-|aytemiz|mehmetcik vakfi)/.test(t))
    return 'Akaryakıt';
  if (/(otopark|otopar|parking|hgs|ogs|istanbulkart|kentkart|otobüs|metro|marmaray|feribot|eskihisar|havaliman|sabiha|taksi|uber)/.test(t))
    return 'Ulaşım & Otopark';
  if (/(otomotiv|oto servis|oto yıkama|youwash|lastik|mtv|sigorta|kasko|poliçe|police|bakım|muayene|tuvturk)/.test(t))
    return 'Araç Bakım & Sigorta';
  if (/(otel|hotel|hilton|marina|oversea|konaklama|tatil|airbnb|turizm|spa )/.test(t))
    return 'Tatil & Konaklama';
  if (/(belediye|vergi|gib|harç|harc|ceza|noter|tapu|nüfus)/.test(t))
    return 'Vergi & Resmi Ödeme';
  if (/(üniversite|universit|okul|kurs|eğitim|egitim|kitap)/.test(t)) return 'Eğitim';
  if (/(kuaför|kuafor|berber|spor|gym|fitness|macfit|pilates|hamam)/.test(t))
    return 'Kişisel Bakım & Spor';
  if (/(livu|sailor online|tango live|voicemaker)/.test(t)) return 'Sosyal Platformlar';
  if (/(openai|chatgpt|claude|netflix|youtube|amazon prime|google one|canva|freepik|instagram|spotify|icloud|microsoft 365)/.test(t))
    return 'Dijital Abonelik & Yazılım';
  if (/(steam|game pass|playstation|xbox|oyun|sinema|konser|google play)/.test(t))
    return 'Oyun & Eğlence';
  if (/(yemek|kahve|restoran|restaurant|kafe|cafe|pastane|pizza|döner|doner|kebap|ocakbaşı|ocakbasi|kanat|sushi|dondurma|starbucks|sbx|yemeksepeti|küçük ev|happymoons|konoha|hikari)/.test(t))
    return 'Yemek & Kafe';
  if (/(market|migros|mjet|bim|a101|şok|sok|mopaş|mopas|file |carrefour|manav|kasap|et urun|kuruyemis|gıda|gida)/.test(t))
    return 'Market & Gıda';
  if (/(trendyol|amazon|lcw|waikiki|ikea|gratis|boyner|koton|defacto|koçtaş|vatan|teknosa|madame moss|penti|kılıf|saat ve saat|alışveriş)/.test(t))
    return 'Alışveriş / Giyim';
  if (/(ücret h|kesinti|komisyon|kkb|masraf|bsmv)/.test(t)) return 'Banka Masraf & Komisyon';
  if (/(havale|eft|fast|transfer)/.test(t)) return 'Havale / EFT / Transfer';
  if (/(kart|yapılandırma|yapilandirma)/.test(t)) return 'Kredi Kartı / Yapılandırma';
  if (/(kmh|kredi|faiz|taksit)/.test(t)) return 'Kredi / Banka';
  if (/(kira|aidat)/.test(t)) return 'Kira / Konut';
  if (/(elektrik|su |doğalgaz|dogalgaz|fatura|sepaş|sepas|palgaz|turkcell|türk telekom|turktelekom|internet|cep|gsm)/.test(t))
    return 'Faturalar';
  if (/(herkül|herkul|kedi|mama|kum|petshop|vet)/.test(t)) return 'Evcil Hayvan';
  if (/(unicef|bağış|bagis|kızılay|tema )/.test(t)) return 'Bağış / Yardım';
  if (/(atm|karekod|nakit çekim|nakit cekim)/.test(t)) return 'Nakit Çekim (ATM)';
  return null;
}

export function guessSubscriptionCategory(name: string): string | null {
  const n = name.toLocaleLowerCase('tr-TR');
  if (/(internet|fiber|cep|gsm|hat|turkcell|vodafone|telekom|superonline|turknet)/.test(n))
    return 'İnternet / GSM';
  if (/(claude|chatgpt|gpt|gemini|copilot|perplexity|cursor|midjourney)/.test(n))
    return 'Yapay Zeka';
  if (/(netflix|youtube|disney|prime|blutv|exxen|gain|mubi|apple tv)/.test(n))
    return 'Dijital / Yayın';
  if (/(spotify|apple music|tidal|deezer)/.test(n)) return 'Müzik';
  if (/(icloud|google one|dropbox|canva|adobe|office|microsoft|notion)/.test(n))
    return 'Bulut / Yazılım';
  if (/(playstation|xbox|steam|game pass|ps plus)/.test(n)) return 'Oyun';
  if (/(gym|spor|macfit|pilates)/.test(n)) return 'Spor / Sağlık';
  return null;
}

const MONTH_NAMES_TR = [
  'Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz',
  'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara',
];

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getNextMonthKey(monthKey: string): string {
  return shiftMonthKey(monthKey, 1);
}

export function getPrevMonthKey(monthKey: string): string {
  return shiftMonthKey(monthKey, -1);
}

export function formatMonthShortTr(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const name = MONTH_NAMES_TR[((m || 1) - 1 + 12) % 12] ?? 'Oca';
  return `${name} ${String(y || 2027).slice(-2)}`;
}

export function getPaymentStatusKey(monthKey: string, itemKey: string): string {
  return `${monthKey}::${itemKey}`;
}

export function getCarryoverOriginKey(originMonthKey: string, originItemKey: string): string {
  const cleanOrigin = originItemKey.startsWith('carry:')
    ? originItemKey.replace(/^carry:[^:]+:/, '')
    : originItemKey;
  return `carry:${originMonthKey}:${cleanOrigin}`;
}

export function getPaymentStatus(
  state: FinanceState,
  monthKey: string,
  itemKey: string
): PaymentStatus | 'pending' {
  const val = state.paymentStatuses?.[getPaymentStatusKey(monthKey, itemKey)];
  return val === 'paid' || val === 'unpaid' ? val : 'pending';
}

export interface MonthlyScheduleItem {
  id: string;
  itemKey: string;
  statusKey: string;
  day: number;
  title: string;
  bankName?: string;
  amount: number;
  kind: 'loan' | 'cc' | 'kmh' | 'sub' | 'bill' | 'carryover';
  badge?: string;
  status: PaymentStatus | 'pending';
  isCarryover?: boolean;
  isSimulated?: boolean;
  originMonthKey?: string;
  originMonthLabel?: string;
}

export type ForecastMonthItem = MonthlyScheduleItem;

export interface MonthPaymentSchedule {
  monthKey: string;
  label: string;
  income: number;
  fixedExpenses: number;
  subscriptions: number;
  installments: number;
  loanPayments: number;
  ccPayments: number;
  kmhInterest: number;
  carryoverTotal: number;
  scheduledTotal: number;
  paidTotal: number;
  unpaidCarryoutTotal: number;
  pendingTotal: number;
  remainingToPay: number;
  totalOutflow: number;
  net: number;
  paidCount: number;
  unpaidCount: number;
  pendingCount: number;
  finishingInstallments: string[];
  items: MonthlyScheduleItem[];
}

export interface ForecastMonth extends MonthPaymentSchedule {
  index: number;
  cumulative: number;
}

export interface ForecastResult {
  months: ForecastMonth[];
  avgMonthlyNet: number;
  totalPeriodNet: number;
  totalAnnualSpending: number;
  totalAnnualIncome: number;
  annualSubscriptions: number;
  totalPeriodSubscriptions: number;
}

export function occursInMonth(tx: Transaction, targetYear: number, targetMonthZeroIdx: number): boolean {
  const freq = getTransactionFrequency(tx);
  const txYear = parseInt(tx.date.slice(0, 4), 10) || targetYear;
  const txMonth = (parseInt(tx.date.slice(5, 7), 10) || 1) - 1;
  if (freq === 'once') {
    return txYear === targetYear && txMonth === targetMonthZeroIdx;
  }
  const diffMonths = (targetYear - txYear) * 12 + (targetMonthZeroIdx - txMonth);
  if (diffMonths < 0) return false;
  if (freq === 'monthly') return true;
  const step = freq === 'quarterly' ? 3 : freq === 'semiannual' ? 6 : 12;
  return diffMonths % step === 0;
}

function hasAnyUnpaidStatusInMonth(state: FinanceState, monthKey: string): boolean {
  const map = state.paymentStatuses;
  if (!map) return false;
  const prefix = `${monthKey}::`;
  for (const [k, v] of Object.entries(map)) {
    if (v === 'unpaid' && k.startsWith(prefix)) return true;
  }
  return false;
}

interface BaseMonthData {
  income: number;
  fixedExpenses: number;
  subscriptions: number;
  loanPayments: number;
  ccPayments: number;
  kmhInterest: number;
  finishingInstallments: string[];
  items: MonthlyScheduleItem[];
}

function computeBasePlannedMonth(
  state: FinanceState,
  monthKey: string,
  extraMonthlyExpense = 0,
  extraMonthlyIncome = 0
): BaseMonthData {
  const [y, month1To12] = monthKey.split('-').map(Number);
  const m = (month1To12 || 1) - 1;
  const now = new Date();
  const currentMonthKey = getCurrentMonthKey();
  const startOffset = now.getDate() >= 20 ? 1 : 0;
  const baseDate = new Date(now.getFullYear(), now.getMonth() + startOffset, 1);
  const baseKey = `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}`;
  const [by, bm] = baseKey.split('-').map(Number);
  const diffFromBase = (y - by) * 12 + (month1To12 - bm);

  const hasActiveInstallments = state.installments.some((i) => i.active);
  const excludedGroupIds = getExcludedGroupIds(state);

  let income = extraMonthlyIncome;
  let fixedExpenses = extraMonthlyExpense;
  let subscriptions = 0;
  let loanPayments = 0;
  let ccPayments = 0;
  let kmhInterest = 0;
  const finishingInstallments: string[] = [];
  const items: MonthlyScheduleItem[] = [];

  if (extraMonthlyExpense > 0) {
    const simKey = 'sim:extra-expense';
    items.push({
      id: `sim-exp-${monthKey}`,
      itemKey: simKey,
      statusKey: getPaymentStatusKey(monthKey, simKey),
      day: 15,
      title: 'Simülatör Ek Aylık Gider',
      amount: extraMonthlyExpense,
      kind: 'bill',
      badge: 'Simülasyon',
      status: 'pending',
      isSimulated: true,
    });
  }

  for (const tx of state.transactions) {
    if (tx.groupId && excludedGroupIds.has(tx.groupId)) continue;
    if (!occursInMonth(tx, y, m)) continue;
    if (tx.type === 'income') {
      income += tx.amount;
      continue;
    }
    if (
      monthKey === currentMonthKey &&
      getTransactionFrequency(tx) === 'once' &&
      hasActiveInstallments &&
      isLoanOrKmhDuplicateTx(tx)
    ) {
      continue;
    }
    const day = parseInt(tx.date.slice(8, 10), 10) || 1;
    const isCC = tx.category === 'Kredi Kartı / Yapılandırma';
    if (isCC) ccPayments += tx.amount;
    else fixedExpenses += tx.amount;

    const itemKey = `tx:${tx.id}`;
    items.push({
      id: `tx-${tx.id}-${monthKey}`,
      itemKey,
      statusKey: getPaymentStatusKey(monthKey, itemKey),
      day,
      title: tx.title,
      bankName: tx.bankName,
      amount: tx.amount,
      kind: isCC ? 'cc' : 'bill',
      badge: getTransactionFrequency(tx) === 'once' ? 'Tek Seferlik' : 'Sabit Fatura',
      status: getPaymentStatus(state, monthKey, itemKey),
    });
  }

  for (const sub of state.subscriptions) {
    if (!sub.active) continue;
    const amt = subscriptionMonthlyTRY(sub, state.settings.rates);
    subscriptions += amt;
    const itemKey = `sub:${sub.id}`;
    items.push({
      id: `sub-${sub.id}-${monthKey}`,
      itemKey,
      statusKey: getPaymentStatusKey(monthKey, itemKey),
      day: sub.billingDay,
      title: sub.name,
      bankName: sub.bankName,
      amount: amt,
      kind: 'sub',
      badge: 'Abonelik',
      status: getPaymentStatus(state, monthKey, itemKey),
    });
  }

  for (const inst of state.installments) {
    if (!inst.active) continue;
    const payDay = inst.paymentDay ?? (parseInt(inst.startDate.slice(8, 10), 10) || 1);
    if (inst.loanType === 'kmh') {
      const kmhAmt = kmhPaymentForCalendarMonth(inst, month1To12);
      if (kmhAmt > 0) {
        kmhInterest += kmhAmt;
        const itemKey = `kmh:${inst.id}`;
        items.push({
          id: `kmh-${inst.id}-${monthKey}`,
          itemKey,
          statusKey: getPaymentStatusKey(monthKey, itemKey),
          day: payDay,
          title: inst.title,
          bankName: inst.bankName,
          amount: kmhAmt,
          kind: 'kmh',
          badge:
            inst.kmhBillingMonths && inst.kmhBillingMonths.length > 0
              ? '3 Aylık KMH Faizi'
              : 'Aylık KMH Faizi',
          status: getPaymentStatus(state, monthKey, itemKey),
        });
      }
      continue;
    }

    const rem = installmentRemainingMonths(inst);
    if (rem <= 0) continue;

    let activeIdx = -1;
    let amt = 0;
    if (inst.firstPaymentMonth && /^\d{4}-\d{2}$/.test(inst.firstPaymentMonth)) {
      if (monthKey < inst.firstPaymentMonth) continue;
      const [fy, fm] = inst.firstPaymentMonth.split('-').map(Number);
      activeIdx = (y - fy) * 12 + (month1To12 - fm);
      if (activeIdx < 0 || activeIdx >= rem) continue;
      amt = installmentPaymentForStep(inst, activeIdx);
    } else if (diffFromBase >= 0 && diffFromBase < rem) {
      activeIdx = diffFromBase;
      amt = installmentPaymentForStep(inst, activeIdx);
    } else if (monthKey === currentMonthKey && diffFromBase === -1 && rem > 0) {
      activeIdx = 0;
      amt = installmentMonthlyPayment(inst);
    } else {
      continue;
    }

    const isCC = inst.category === 'Kredi Kartı / Yapılandırma';
    if (isCC) ccPayments += amt;
    else loanPayments += amt;

    const installmentNo = inst.paidMonths + activeIdx + 1;
    const itemKey = `inst:${inst.id}`;
    items.push({
      id: `inst-${inst.id}-${monthKey}`,
      itemKey,
      statusKey: getPaymentStatusKey(monthKey, itemKey),
      day: payDay,
      title: inst.title,
      bankName: inst.bankName,
      amount: amt,
      kind: isCC ? 'cc' : 'loan',
      badge: `${installmentNo}/${inst.totalMonths} Taksit`,
      status: getPaymentStatus(state, monthKey, itemKey),
    });

    if (activeIdx === rem - 1) {
      finishingInstallments.push(inst.title);
    }
  }

  return {
    income,
    fixedExpenses,
    subscriptions,
    loanPayments,
    ccPayments,
    kmhInterest,
    finishingInstallments,
    items,
  };
}

function getCarryoverItemsIntoMonth(
  state: FinanceState,
  targetMonthKey: string,
  depth = 0
): MonthlyScheduleItem[] {
  if (depth >= 6) return [];
  const prevMonthKey = getPrevMonthKey(targetMonthKey);
  if (!hasAnyUnpaidStatusInMonth(state, prevMonthKey)) return [];
  if (hasRecordedBankStatement(state, prevMonthKey)) return [];

  const prevCarryovers = getCarryoverItemsIntoMonth(state, prevMonthKey, depth + 1);
  const prevBase = computeBasePlannedMonth(state, prevMonthKey, 0, 0);
  const prevAll = [...prevCarryovers, ...prevBase.items];

  const carried: MonthlyScheduleItem[] = [];
  for (const prevItem of prevAll) {
    if (prevItem.isSimulated) continue;
    if (prevItem.status !== 'unpaid') continue;

    const originMonthKey = prevItem.originMonthKey ?? prevMonthKey;
    const originMonthLabel = prevItem.originMonthLabel ?? formatMonthShortTr(originMonthKey);
    const carryItemKey = getCarryoverOriginKey(originMonthKey, prevItem.itemKey);
    const statusKey = getPaymentStatusKey(targetMonthKey, carryItemKey);

    carried.push({
      id: `carry-${originMonthKey}-${prevItem.itemKey}-${targetMonthKey}`,
      itemKey: carryItemKey,
      statusKey,
      day: 1,
      title: prevItem.title,
      bankName: prevItem.bankName,
      amount: prevItem.amount,
      kind: 'carryover',
      badge: `Önceki Aydan Devreden (${originMonthLabel})`,
      status: getPaymentStatus(state, targetMonthKey, carryItemKey),
      isCarryover: true,
      originMonthKey,
      originMonthLabel,
    });
  }

  return carried;
}

export function getMonthPaymentSchedule(
  state: FinanceState,
  monthKey: string,
  extraMonthlyExpense = 0,
  extraMonthlyIncome = 0
): MonthPaymentSchedule {
  const base = computeBasePlannedMonth(state, monthKey, extraMonthlyExpense, extraMonthlyIncome);
  const carryovers = getCarryoverItemsIntoMonth(state, monthKey, 0);
  const items = [...carryovers, ...base.items];

  items.sort((a, b) => {
    if (a.isCarryover && !b.isCarryover) return -1;
    if (!a.isCarryover && b.isCarryover) return 1;
    return a.day - b.day || b.amount - a.amount;
  });

  const carryoverTotal = carryovers.reduce((s, it) => s + it.amount, 0);
  const installments = base.loanPayments + base.ccPayments + base.kmhInterest;
  const scheduledTotal = base.fixedExpenses + base.subscriptions + installments + carryoverTotal;

  let paidTotal = 0;
  let unpaidCarryoutTotal = 0;
  let pendingTotal = 0;
  let paidCount = 0;
  let unpaidCount = 0;
  let pendingCount = 0;

  for (const it of items) {
    if (it.isSimulated) {
      pendingTotal += it.amount;
      continue;
    }
    if (it.status === 'paid') {
      paidTotal += it.amount;
      paidCount += 1;
    } else if (it.status === 'unpaid') {
      unpaidCarryoutTotal += it.amount;
      unpaidCount += 1;
    } else {
      pendingTotal += it.amount;
      pendingCount += 1;
    }
  }

  // Deferring an unpaid item to next month reduces this month's actual cash outflow
  // and adds it to next month's carryoverTotal, preventing double-counting across months.
  const totalOutflow = Math.max(0, scheduledTotal - unpaidCarryoutTotal);
  const net = base.income - totalOutflow;

  return {
    monthKey,
    label: formatMonthShortTr(monthKey),
    income: base.income,
    fixedExpenses: base.fixedExpenses,
    subscriptions: base.subscriptions,
    installments,
    loanPayments: base.loanPayments,
    ccPayments: base.ccPayments,
    kmhInterest: base.kmhInterest,
    carryoverTotal,
    scheduledTotal,
    paidTotal,
    unpaidCarryoutTotal,
    pendingTotal,
    remainingToPay: pendingTotal,
    totalOutflow,
    net,
    paidCount,
    unpaidCount,
    pendingCount,
    finishingInstallments: base.finishingInstallments,
    items,
  };
}

export function generateForecast(
  state: FinanceState,
  horizonMonths = 12,
  extraMonthlyIncome = 0,
  extraMonthlyExpense = 0
): ForecastResult {
  const annualSubscriptions = totalSubscriptionsYearlyTRY(state.subscriptions, state.settings.rates);
  const now = new Date();
  const startOffset = now.getDate() >= 20 ? 1 : 0;
  const months: ForecastMonth[] = [];
  let cumulative = 0;

  for (let i = 0; i < horizonMonths; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + startOffset + i, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const schedule = getMonthPaymentSchedule(state, monthKey, extraMonthlyExpense, extraMonthlyIncome);
    cumulative += schedule.net;
    months.push({
      ...schedule,
      index: i + 1,
      cumulative,
    });
  }

  const totalPeriodNet = months.reduce((s, m) => s + m.net, 0);
  const avgMonthlyNet = months.length > 0 ? totalPeriodNet / months.length : 0;
  const totalAnnualSpending = months.reduce((s, m) => s + m.totalOutflow, 0);
  const totalAnnualIncome = months.reduce((s, m) => s + m.income, 0);
  const totalPeriodSubscriptions = months.reduce((s, m) => s + m.subscriptions, 0);

  return {
    months,
    avgMonthlyNet,
    totalPeriodNet,
    totalAnnualSpending,
    totalAnnualIncome,
    annualSubscriptions,
    totalPeriodSubscriptions,
  };
}

export interface CategorySlice {
  category: string;
  annualAmount: number;
  percent: number;
  color: string;
}

const SLICE_COLORS = [
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#F59E0B',
  '#EF4444',
  '#06B6D4',
  '#EC4899',
  '#6366F1',
];

export function getAnnualCategoryBreakdown(state: FinanceState): CategorySlice[] {
  // Strictly breakdown of the UPCOMING 12-month obligations (exact match with generateForecast(state, 12))
  const map = new Map<string, number>();
  const f12 = generateForecast(state, 12);

  for (const m of f12.months) {
    if (m.loanPayments > 0) {
      map.set('Bireysel Krediler', (map.get('Bireysel Krediler') ?? 0) + m.loanPayments);
    }
    if (m.ccPayments > 0) {
      map.set(
        'Kredi Kartı & Yapılandırma',
        (map.get('Kredi Kartı & Yapılandırma') ?? 0) + m.ccPayments
      );
    }
    if (m.kmhInterest > 0) {
      map.set('KMH Faiz Yükü', (map.get('KMH Faiz Yükü') ?? 0) + m.kmhInterest);
    }
    if (m.subscriptions > 0) {
      map.set('Abonelikler', (map.get('Abonelikler') ?? 0) + m.subscriptions);
    }
    if (m.fixedExpenses > 0) {
      map.set('Sabit Faturalar', (map.get('Sabit Faturalar') ?? 0) + m.fixedExpenses);
    }
  }

  const total = Array.from(map.values()).reduce((s, v) => s + v, 0);
  if (total <= 0) return [];

  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([category, annualAmount], idx) => ({
      category,
      annualAmount,
      percent: Math.round((annualAmount / total) * 100),
      color: SLICE_COLORS[idx % SLICE_COLORS.length],
    }));
}

export interface PastMonthSummary {
  monthKey: string;
  label: string;
  openingCarryOver: number;
  closingCarryOver: number;
  income: number;
  expense: number;
  net: number;
  loanPayments: number;
  ccPayments: number;
  internalTransferVolume: number;
  txCount: number;
  topCategories: { category: string; amount: number }[];
}

export interface PastHistoryResult {
  months: PastMonthSummary[];
  totalIncome: number;
  totalExpense: number;
  totalNet: number;
  totalInternalTransferVolume: number;
  avgMonthlyIncome: number;
  avgMonthlyExpense: number;
}

export function generatePastHistory(state: FinanceState, monthsBack = 12): PastHistoryResult {
  const now = new Date();
  const todayStr = getLocalTodayISO(now);
  const months: PastMonthSummary[] = [];
  const excludedGroupIds = getExcludedGroupIds(state);
  let runningCarryOver = 0;

  for (let offset = monthsBack - 1; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
    const label = `${MONTH_NAMES_TR[m]} ${String(y).slice(-2)}`;

    let income = 0;
    let expense = 0;
    let loanPayments = 0;
    let ccPayments = 0;
    let txCount = 0;
    const catMap = new Map<string, number>();

    for (const tx of state.transactions) {
      if (tx.groupId && excludedGroupIds.has(tx.groupId)) continue;
      if (!tx.date || getMonthKey(tx.date) !== monthKey) continue;
      if (tx.date > todayStr) continue;
      txCount += 1;
      if (tx.type === 'income') {
        income += tx.amount;
      } else {
        expense += tx.amount;
        if (tx.category === 'Kredi / Banka') loanPayments += tx.amount;
        if (tx.category === 'Kredi Kartı / Yapılandırma') ccPayments += tx.amount;
        catMap.set(tx.category, (catMap.get(tx.category) ?? 0) + tx.amount);
      }
    }

    let internalTransferVolume = 0;
    for (const tr of state.internalTransfers ?? []) {
      if (tr.date && tr.date <= todayStr && getMonthKey(tr.date) === monthKey) {
        internalTransferVolume += tr.amount;
      }
    }

    const net = income - expense;
    const openingCarryOver = runningCarryOver;
    const closingCarryOver = openingCarryOver + net;
    runningCarryOver = closingCarryOver;

    const topCategories = Array.from(catMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);

    months.push({
      monthKey,
      label,
      openingCarryOver,
      closingCarryOver,
      income,
      expense,
      net,
      loanPayments,
      ccPayments,
      internalTransferVolume,
      txCount,
      topCategories,
    });
  }

  const totalIncome = months.reduce((s, m) => s + m.income, 0);
  const totalExpense = months.reduce((s, m) => s + m.expense, 0);
  const totalNet = totalIncome - totalExpense;
  const totalInternalTransferVolume = months.reduce((s, m) => s + m.internalTransferVolume, 0);
  const activeCount = Math.max(1, months.filter((m) => m.txCount > 0).length);

  return {
    months,
    totalIncome,
    totalExpense,
    totalNet,
    totalInternalTransferVolume,
    avgMonthlyIncome: totalIncome / activeCount,
    avgMonthlyExpense: totalExpense / activeCount,
  };
}

export function detectPlatformName(title: string): string | null {
  const u = title.toUpperCase();
  if (u.includes('VOICEMAKER')) return 'Voicemaker Media';
  if (u.includes('LIVU')) return 'LivU';
  if (/\bAMAR\b/.test(u) || u.includes('AMAR CHAT')) return 'Amar Chat';
  if (u.includes('TANGO')) return 'Tango Live';
  if (u.includes('MOBILEALPHA')) return 'Google MobileAlphaLI';
  if (u.includes('GOOGLE HONG')) return 'Google Hong';
  if (u.includes('GOOGLE FOUND')) return 'Google Found';
  if (u.includes('GOOGLE NETTH') || u.includes('GOOGLE NETSH')) return 'Google NetSh / Netth';
  if (u.includes('GOOGLE POLIC')) return 'Google Polic';
  if (u.includes('GOOGLE DRAMA')) return 'Google Drama';
  if (u.includes('GOOGLE STAYE')) return 'Google Staye';
  if (u.includes('GOOGLE EMREC')) return 'Google EMREC';
  if (u.includes('GOOGLE INNOR') || u.includes('GOOGLE IMMOR')) return 'Google Immor / Innor';
  if (u.includes('GOOGLE CROWN')) return 'Google Crown';
  if (u.includes('GOOGLE RENT')) return 'Google Rent';
  if (u.includes('GOOGLE INSTAGRAM')) return 'Google Instagram';
  if (u.includes('GOOGLE BOO')) return 'Google Boo Dating';
  if (u.includes('GOOGLE TELEGRAM') || u.includes('TELEGRAM')) return 'Telegram';
  if (u.includes('GOOGLE YMXG')) return 'Google YMXG';
  if (u.includes('GOOGLE PLAY') || u.includes('GOOGLE UYGULAMA') || u.includes('GOOGLE COM C')) return 'Google Play / Uygulama';
  if (u.includes('STEAM')) return 'Steam';
  if (u.includes('TIKTOK')) return 'TikTok';
  if (u.includes('BIGO')) return 'Bigo Live';
  if (u.includes('AZAR')) return 'Azar';
  if (u.includes('TINDER') || u.includes('BUMBLE')) return 'Flört Uygulamaları';
  return null;
}

export function getAllCategories(
  type: TransactionType,
  customCategories?: CustomCategory[]
): string[] {
  const base = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const extras = (customCategories ?? [])
    .filter((c) => c.type === type && c.name.trim().length > 0)
    .map((c) => c.name.trim());
  const seen = new Set(base);
  const merged = [...base];
  for (const name of extras) {
    if (!seen.has(name)) {
      seen.add(name);
      merged.push(name);
    }
  }
  return merged;
}

export function getCategoryEmoji(
  category: string,
  customCategories?: CustomCategory[]
): string {
  const custom = (customCategories ?? []).find((c) => c.name === category);
  if (custom?.emoji) return custom.emoji;
  return CATEGORY_EMOJI[category] || '📦';
}

export interface UpcomingReminderSummary {
  count: number;
  totalAmount: number;
  title: string;
  body: string;
  items: { label: string; amount: number; daysUntil: number }[];
}

export function getUpcomingRemindersSummary(
  state: FinanceState
): UpcomingReminderSummary {
  const daysBefore = state.settings.reminders?.daysBefore ?? 1;
  const windowDays = Math.max(0, daysBefore);
  const items: { label: string; amount: number; daysUntil: number }[] = [];

  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = now.getDate();
  const daysInThisMonth = new Date(y, m + 1, 0).getDate();
  const currentMonthKey = getCurrentMonthKey();
  const nextMonthKey = getNextMonthKey(currentMonthKey);
  const excludedGroupIds = getExcludedGroupIds(state);

  const resolveDueMonth = (dayOfMonth: number): { dueMonthKey: string; dueYear: number; dueMonth1To12: number } => {
    const clamped = Math.min(daysInThisMonth, Math.max(1, dayOfMonth));
    const dueMonthKey = clamped >= today ? currentMonthKey : nextMonthKey;
    const [dy, dm] = dueMonthKey.split('-').map(Number);
    return { dueMonthKey, dueYear: dy, dueMonth1To12: dm };
  };

  for (const sub of state.subscriptions) {
    if (!sub.active) continue;
    const d = daysUntilBillingDay(sub.billingDay);
    if (d > windowDays) continue;
    const { dueMonthKey } = resolveDueMonth(sub.billingDay);
    if (getPaymentStatus(state, dueMonthKey, `sub:${sub.id}`) === 'paid') continue;
    items.push({
      label: sub.name,
      amount: subscriptionMonthlyTRY(sub, state.settings.rates),
      daysUntil: d,
    });
  }

  for (const inst of state.installments) {
    if (!inst.active) continue;
    const payDay = inst.paymentDay ?? (parseInt(inst.startDate.slice(8, 10), 10) || 15);
    const d = daysUntilBillingDay(payDay);
    if (d > windowDays) continue;
    const { dueMonthKey, dueYear, dueMonth1To12 } = resolveDueMonth(payDay);

    if (inst.loanType === 'kmh') {
      const kmhAmt = kmhPaymentForCalendarMonth(inst, dueMonth1To12);
      if (kmhAmt <= 0) continue;
      if (getPaymentStatus(state, dueMonthKey, `kmh:${inst.id}`) === 'paid') continue;
      items.push({
        label: inst.title,
        amount: kmhAmt,
        daysUntil: d,
      });
      continue;
    }

    const rem = installmentRemainingMonths(inst);
    if (rem <= 0) continue;
    if (inst.firstPaymentMonth && dueMonthKey < inst.firstPaymentMonth) continue;
    let activeIdx = 0;
    if (inst.firstPaymentMonth && /^\d{4}-\d{2}$/.test(inst.firstPaymentMonth)) {
      const [fy, fm] = inst.firstPaymentMonth.split('-').map(Number);
      activeIdx = (dueYear - fy) * 12 + (dueMonth1To12 - fm);
      if (activeIdx < 0 || activeIdx >= rem) continue;
    }
    if (getPaymentStatus(state, dueMonthKey, `inst:${inst.id}`) === 'paid') continue;
    items.push({
      label: inst.title,
      amount: installmentPaymentForStep(inst, activeIdx),
      daysUntil: d,
    });
  }

  for (const tx of state.transactions) {
    if (tx.type !== 'expense') continue;
    if (tx.groupId && excludedGroupIds.has(tx.groupId)) continue;
    const freq = getTransactionFrequency(tx);
    if (freq === 'once') continue;
    const day = parseInt(tx.date.slice(8, 10), 10) || 1;
    const d = daysUntilBillingDay(day);
    if (d > windowDays) continue;
    const { dueMonthKey, dueYear, dueMonth1To12 } = resolveDueMonth(day);
    if (!occursInMonth(tx, dueYear, dueMonth1To12 - 1)) continue;
    if (getPaymentStatus(state, dueMonthKey, `tx:${tx.id}`) === 'paid') continue;
    items.push({
      label: tx.title,
      amount: tx.amount,
      daysUntil: d,
    });
  }

  items.sort((a, b) => a.daysUntil - b.daysUntil || b.amount - a.amount);
  const totalAmount = items.reduce((s, x) => s + x.amount, 0);

  if (items.length === 0) {
    return {
      count: 0,
      totalAmount: 0,
      title: 'Herkül Finans — Ödeme Hatırlatıcısı',
      body:
        windowDays === 0
          ? 'Bugün vadesi gelen ödeme bulunmuyor.'
          : `Önümüzdeki ${windowDays} gün içinde vadesi gelen ödeme bulunmuyor.`,
      items: [],
    };
  }

  const topNames = items
    .slice(0, 3)
    .map((x) => `${x.label} (${formatCurrency(x.amount)})`)
    .join(', ');
  const extra = items.length > 3 ? ` ve +${items.length - 3} ödeme` : '';

  return {
    count: items.length,
    totalAmount,
    title: `${items.length} yaklaşan ödeme • ${formatCurrency(totalAmount)}`,
    body: `${topNames}${extra}`,
    items,
  };
}

