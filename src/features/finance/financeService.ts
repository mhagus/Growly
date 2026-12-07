import { mapAuthError } from '@/features/auth';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/tokens';

import type {
  Budget,
  FinanceCategory,
  FinanceCategoryInput,
  FinanceType,
  SavingsGoal,
  SavingsGoalInput,
  SavingsGoalStatus,
  SavingsGoalTransitionResult,
  SavingsGoalWithProgress,
  Transaction,
  TransactionInput,
  TransactionWithCategory,
} from './types';
import {
  calculateSavingsProgress,
  getMonthDateRange,
  parseAmount,
} from './utils/financeUtils';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseFinanceType(value: unknown): FinanceType {
  return value === 'income' ? 'income' : 'expense';
}

function parseSavingsStatus(value: unknown): SavingsGoalStatus {
  if (value === 'completed' || value === 'archived') {
    return value;
  }
  return 'active';
}

function parseCategoryRow(raw: unknown): FinanceCategory {
  if (!isRecord(raw)) {
    throw new Error('Data kategori tidak valid.');
  }

  return {
    id: String(raw.id ?? ''),
    user_id: typeof raw.user_id === 'string' ? raw.user_id : null,
    name: String(raw.name ?? ''),
    type: parseFinanceType(raw.type),
    icon: typeof raw.icon === 'string' && raw.icon ? raw.icon : 'tag',
    color: typeof raw.color === 'string' && raw.color ? raw.color : colors.primary,
    is_default: Boolean(raw.is_default),
    created_at: String(raw.created_at ?? ''),
  };
}

function parseTransactionRow(raw: unknown): Transaction {
  if (!isRecord(raw)) {
    throw new Error('Data transaksi tidak valid.');
  }

  const amountVal =
    typeof raw.amount === 'number' || typeof raw.amount === 'string'
      ? raw.amount
      : 0;

  return {
    id: String(raw.id ?? ''),
    user_id: String(raw.user_id ?? ''),
    category_id: typeof raw.category_id === 'string' ? raw.category_id : null,
    type: parseFinanceType(raw.type),
    amount: parseAmount(amountVal),
    transaction_date: String(raw.transaction_date ?? ''),
    note: typeof raw.note === 'string' ? raw.note : null,
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
  };
}

function parseBudgetRow(raw: unknown): Budget {
  if (!isRecord(raw)) {
    throw new Error('Data budget tidak valid.');
  }

  const amountVal =
    typeof raw.amount === 'number' || typeof raw.amount === 'string'
      ? raw.amount
      : 0;

  return {
    id: String(raw.id ?? ''),
    user_id: String(raw.user_id ?? ''),
    category_id: typeof raw.category_id === 'string' ? raw.category_id : null,
    period_month: String(raw.period_month ?? ''),
    amount: parseAmount(amountVal),
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
  };
}

function parseSavingsGoalRow(raw: unknown): SavingsGoal {
  if (!isRecord(raw)) {
    throw new Error('Data target tabungan tidak valid.');
  }

  const targetVal =
    typeof raw.target_amount === 'number' || typeof raw.target_amount === 'string'
      ? raw.target_amount
      : 0;
  const currentVal =
    typeof raw.current_amount === 'number' || typeof raw.current_amount === 'string'
      ? raw.current_amount
      : 0;

  return {
    id: String(raw.id ?? ''),
    user_id: String(raw.user_id ?? ''),
    title: String(raw.title ?? ''),
    target_amount: parseAmount(targetVal),
    current_amount: parseAmount(currentVal),
    target_date: typeof raw.target_date === 'string' ? raw.target_date : null,
    status: parseSavingsStatus(raw.status),
    completed_at: typeof raw.completed_at === 'string' ? raw.completed_at : null,
    note: typeof raw.note === 'string' ? raw.note : null,
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
  };
}

export function buildSavingsGoalWithProgress(
  goal: SavingsGoal,
): SavingsGoalWithProgress {
  const { percentage, remaining } = calculateSavingsProgress(
    goal.current_amount,
    goal.target_amount,
  );
  return {
    ...goal,
    percentage,
    remaining,
  };
}

export function mapFinanceError(error: unknown): string {
  return mapAuthError(error);
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function getCategories(userId: string): Promise<FinanceCategory[]> {
  const { data, error } = await supabase
    .from('finance_categories')
    .select('*')
    .or(`user_id.is.null,user_id.eq.${userId}`)
    .order('is_default', { ascending: false })
    .order('name', { ascending: true });

  if (error) {
    throw new Error(mapFinanceError(error));
  }

  return (data ?? []).map(parseCategoryRow);
}

export async function createCustomCategory(
  userId: string,
  input: FinanceCategoryInput,
): Promise<FinanceCategory> {
  const { data, error } = await supabase
    .from('finance_categories')
    .insert({
      user_id: userId,
      name: input.name.trim(),
      type: input.type,
      icon: input.icon ?? 'tag',
      color: input.color ?? colors.primary,
      is_default: false,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(mapFinanceError(error));
  }

  return parseCategoryRow(data);
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export async function getTransactionsByMonth(
  userId: string,
  periodMonth: string,
): Promise<TransactionWithCategory[]> {
  const { startDate, endDate } = getMonthDateRange(periodMonth);

  const [txRes, categories] = await Promise.all([
    supabase
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .gte('transaction_date', startDate)
      .lte('transaction_date', endDate)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false }),
    getCategories(userId),
  ]);

  if (txRes.error) {
    throw new Error(mapFinanceError(txRes.error));
  }

  const categoryMap = new Map<string, FinanceCategory>();
  for (const cat of categories) {
    categoryMap.set(cat.id, cat);
  }

  return (txRes.data ?? []).map((row) => {
    const tx = parseTransactionRow(row);
    return {
      ...tx,
      category: tx.category_id ? categoryMap.get(tx.category_id) ?? null : null,
    };
  });
}

export async function getTransactionById(id: string): Promise<Transaction | null> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(mapFinanceError(error));
  }

  return data ? parseTransactionRow(data) : null;
}

export async function createTransaction(
  userId: string,
  input: TransactionInput,
): Promise<Transaction> {
  const { data, error } = await supabase
    .from('transactions')
    .insert({
      user_id: userId,
      category_id: input.category_id,
      type: input.type,
      amount: input.amount,
      transaction_date: input.transaction_date,
      note: input.note?.trim() || null,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(mapFinanceError(error));
  }

  return parseTransactionRow(data);
}

export async function updateTransaction(
  id: string,
  input: TransactionInput,
): Promise<Transaction> {
  const { data, error } = await supabase
    .from('transactions')
    .update({
      category_id: input.category_id,
      type: input.type,
      amount: input.amount,
      transaction_date: input.transaction_date,
      note: input.note?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    throw new Error(mapFinanceError(error));
  }

  return parseTransactionRow(data);
}

export async function deleteTransaction(id: string): Promise<void> {
  const { error } = await supabase.from('transactions').delete().eq('id', id);
  if (error) {
    throw new Error(mapFinanceError(error));
  }
}

// ---------------------------------------------------------------------------
// Budgets
// ---------------------------------------------------------------------------

export async function getBudgetsByMonth(
  userId: string,
  periodMonth: string,
): Promise<Budget[]> {
  const { data, error } = await supabase
    .from('budgets')
    .select('*')
    .eq('user_id', userId)
    .eq('period_month', periodMonth)
    .order('category_id', { ascending: true, nullsFirst: true });

  if (error) {
    throw new Error(mapFinanceError(error));
  }

  return (data ?? []).map(parseBudgetRow);
}

export async function getBudgetById(id: string): Promise<Budget | null> {
  const { data, error } = await supabase
    .from('budgets')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(mapFinanceError(error));
  }

  return data ? parseBudgetRow(data) : null;
}

export async function upsertBudget(
  userId: string,
  periodMonth: string,
  amount: number,
  categoryId: string | null = null,
): Promise<Budget> {
  const lookupQuery = supabase
    .from('budgets')
    .select('id')
    .eq('user_id', userId)
    .eq('period_month', periodMonth);

  const { data: existing, error: lookupError } = categoryId
    ? await lookupQuery.eq('category_id', categoryId).maybeSingle()
    : await lookupQuery.is('category_id', null).maybeSingle();

  if (lookupError) {
    throw new Error(mapFinanceError(lookupError));
  }

  if (existing && isRecord(existing) && typeof existing.id === 'string') {
    const { data, error } = await supabase
      .from('budgets')
      .update({
        amount,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select('*')
      .single();

    if (error) {
      throw new Error(mapFinanceError(error));
    }

    return parseBudgetRow(data);
  }

  const { data, error } = await supabase
    .from('budgets')
    .insert({
      user_id: userId,
      period_month: periodMonth,
      category_id: categoryId,
      amount,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(mapFinanceError(error));
  }

  return parseBudgetRow(data);
}

export async function deleteBudget(id: string): Promise<void> {
  const { error } = await supabase.from('budgets').delete().eq('id', id);
  if (error) {
    throw new Error(mapFinanceError(error));
  }
}

// ---------------------------------------------------------------------------
// Savings Goals
// ---------------------------------------------------------------------------

export async function getSavingsGoals(
  userId: string,
): Promise<SavingsGoalWithProgress[]> {
  const { data, error } = await supabase
    .from('savings_goals')
    .select('*')
    .eq('user_id', userId)
    .in('status', ['active', 'completed'])
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(mapFinanceError(error));
  }

  return (data ?? []).map((row) =>
    buildSavingsGoalWithProgress(parseSavingsGoalRow(row)),
  );
}

export async function getSavingsGoalById(
  id: string,
): Promise<SavingsGoalWithProgress | null> {
  const { data, error } = await supabase
    .from('savings_goals')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(mapFinanceError(error));
  }

  return data ? buildSavingsGoalWithProgress(parseSavingsGoalRow(data)) : null;
}

export async function createSavingsGoal(
  userId: string,
  input: SavingsGoalInput,
): Promise<SavingsGoal> {
  const initialCurrent = Math.max(0, input.current_amount ?? 0);
  const isCompleted = initialCurrent >= input.target_amount && input.target_amount > 0;
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from('savings_goals')
    .insert({
      user_id: userId,
      title: input.title.trim(),
      target_amount: input.target_amount,
      current_amount: initialCurrent,
      target_date: input.target_date ?? null,
      status: isCompleted ? 'completed' : 'active',
      completed_at: isCompleted ? nowIso : null,
      note: input.note?.trim() || null,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(mapFinanceError(error));
  }

  return parseSavingsGoalRow(data);
}

export async function updateSavingsGoal(
  id: string,
  input: SavingsGoalInput,
): Promise<SavingsGoal> {
  const existing = await getSavingsGoalById(id);
  if (!existing) {
    throw new Error('Target tabungan tidak ditemukan.');
  }

  const nextCurrent =
    input.current_amount !== undefined
      ? Math.max(0, input.current_amount)
      : existing.current_amount;
  const isCompleted = nextCurrent >= input.target_amount && input.target_amount > 0;
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from('savings_goals')
    .update({
      title: input.title.trim(),
      target_amount: input.target_amount,
      current_amount: nextCurrent,
      target_date: input.target_date ?? null,
      status: isCompleted ? 'completed' : 'active',
      completed_at: isCompleted ? (existing.completed_at ?? nowIso) : null,
      note: input.note?.trim() || null,
      updated_at: nowIso,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    throw new Error(mapFinanceError(error));
  }

  return parseSavingsGoalRow(data);
}

/**
 * Adds (or subtracts) a contribution to a savings goal and updates completion status.
 */
export async function addSavingsContribution(
  goalId: string,
  deltaAmount: number,
): Promise<SavingsGoalTransitionResult> {
  const { data: currentRow, error: fetchError } = await supabase
    .from('savings_goals')
    .select('*')
    .eq('id', goalId)
    .single();

  if (fetchError) {
    throw new Error(mapFinanceError(fetchError));
  }

  const currentGoal = parseSavingsGoalRow(currentRow);
  const nextAmount = Math.max(0, currentGoal.current_amount + deltaAmount);
  const nextStatus: SavingsGoalStatus =
    nextAmount >= currentGoal.target_amount && currentGoal.target_amount > 0
      ? 'completed'
      : 'active';
  const nowIso = new Date().toISOString();

  const { data: updatedRow, error: updateError } = await supabase
    .from('savings_goals')
    .update({
      current_amount: nextAmount,
      status: nextStatus,
      completed_at:
        nextStatus === 'completed' ? (currentGoal.completed_at ?? nowIso) : null,
      updated_at: nowIso,
    })
    .eq('id', goalId)
    .select('*')
    .single();

  if (updateError) {
    throw new Error(mapFinanceError(updateError));
  }

  const updatedGoal = parseSavingsGoalRow(updatedRow);
  return {
    goal: updatedGoal,
    justCompleted:
      currentGoal.status !== 'completed' && updatedGoal.status === 'completed',
  };
}

export async function deleteSavingsGoal(id: string): Promise<void> {
  const { error } = await supabase.from('savings_goals').delete().eq('id', id);
  if (error) {
    throw new Error(mapFinanceError(error));
  }
}
