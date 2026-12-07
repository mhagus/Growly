import { getLocalDateString, MONTH_NAMES_ID } from '@/features/habits';

import type {
  BudgetStatus,
  BudgetUsage,
  MonthlySummary,
  Transaction,
} from '../types';

const MONTH_SHORT_ID: readonly string[] = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

/**
 * Safely converts a numeric database value or user input string into a finite number.
 */
export function parseAmount(value: number | string | null | undefined): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }

  if (typeof value !== 'string') {
    return 0;
  }

  const trimmed = value.trim().replace(/^rp\s*/i, '').replace(/\s+/g, '');
  if (!trimmed) {
    return 0;
  }

  // Standard numeric string (e.g. "150000" or "150000.50")
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  // Indonesian formatted string (e.g. "150.000" or "150.000,50")
  const normalized = trimmed.replace(/\./g, '').replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Formats an amount in Indonesian Rupiah ("Rp 150.000") or masks it when hideNominal is true.
 */
export function formatCurrency(amount: number, hideNominal = false): string {
  if (hideNominal) {
    return 'Rp ••••••';
  }

  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  const absFormatted = Math.abs(safeAmount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  return safeAmount < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

/**
 * Returns local 'YYYY-MM' period string without UTC drift.
 */
export function getCurrentPeriodMonth(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Shifts a 'YYYY-MM' string by deltaMonths in local calendar time.
 */
export function shiftPeriodMonth(periodMonth: string, deltaMonths: number): string {
  const [yearStr, monthStr] = periodMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);

  if (!Number.isInteger(year) || !Number.isInteger(month)) {
    return getCurrentPeriodMonth();
  }

  const shifted = new Date(year, month - 1 + deltaMonths, 1);
  return getCurrentPeriodMonth(shifted);
}

/**
 * Formats 'YYYY-MM' into short ("Des 2026") or full ("Desember 2026") label.
 */
export function formatPeriodMonthLabel(periodMonth: string, full = false): string {
  const [yearStr, monthStr] = periodMonth.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;

  if (!Number.isInteger(year) || monthIndex < 0 || monthIndex > 11) {
    return periodMonth;
  }

  const monthName = full
    ? MONTH_NAMES_ID[monthIndex]
    : MONTH_SHORT_ID[monthIndex];

  return `${monthName ?? ''} ${year}`;
}

/**
 * Returns local { startDate, endDate } ('YYYY-MM-DD') for the given 'YYYY-MM' month.
 */
export function getMonthDateRange(periodMonth: string): {
  startDate: string;
  endDate: string;
} {
  const [yearStr, monthStr] = periodMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);

  const safeYear = Number.isInteger(year) ? year : new Date().getFullYear();
  const safeMonth =
    Number.isInteger(month) && month >= 1 && month <= 12
      ? month
      : new Date().getMonth() + 1;

  const startDate = getLocalDateString(new Date(safeYear, safeMonth - 1, 1));
  const endDate = getLocalDateString(new Date(safeYear, safeMonth, 0));

  return { startDate, endDate };
}

/**
 * Calculates total income, total expense, and net balance for a list of transactions.
 */
export function calculateMonthlySummary(
  transactions: Pick<Transaction, 'type' | 'amount'>[],
): MonthlySummary {
  let totalIncome = 0;
  let totalExpense = 0;

  for (const item of transactions) {
    const amount = parseAmount(item.amount);
    if (item.type === 'income') {
      totalIncome += amount;
    } else {
      totalExpense += amount;
    }
  }

  return {
    totalIncome,
    totalExpense,
    netBalance: totalIncome - totalExpense,
  };
}

/**
 * Calculates budget usage metrics and friendly status ('aman' | 'mendekati' | 'melebihi').
 */
export function calculateBudgetUsage(
  budgetAmount: number,
  spentAmount: number,
): BudgetUsage {
  const safeBudget = Math.max(0, parseAmount(budgetAmount));
  const safeSpent = Math.max(0, parseAmount(spentAmount));
  const remaining = safeBudget - safeSpent;
  const percentage =
    safeBudget > 0 ? Math.round((safeSpent / safeBudget) * 100) : 0;

  let status: BudgetStatus = 'aman';
  if (percentage > 100) {
    status = 'melebihi';
  } else if (percentage >= 80) {
    status = 'mendekati';
  }

  return {
    spent: safeSpent,
    remaining,
    percentage,
    status,
  };
}

/**
 * Calculates clamped progress (0-100) and remaining amount for a savings goal.
 */
export function calculateSavingsProgress(
  currentAmount: number,
  targetAmount: number,
): { percentage: number; remaining: number } {
  const safeCurrent = Math.max(0, parseAmount(currentAmount));
  const safeTarget = Math.max(0, parseAmount(targetAmount));

  const percentage =
    safeTarget > 0
      ? Math.max(0, Math.min(100, Math.round((safeCurrent / safeTarget) * 100)))
      : 0;

  return {
    percentage,
    remaining: Math.max(0, safeTarget - safeCurrent),
  };
}
