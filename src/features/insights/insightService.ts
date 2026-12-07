import { mapAuthError } from '@/features/auth';
import {
  parseAmount,
  type FinanceCategory,
  type FinanceType,
  type SavingsGoal,
  type SavingsGoalStatus,
  type Transaction,
} from '@/features/finance';
import type { Goal, GoalMilestone, GoalStatus } from '@/features/goals';
import type { Habit, HabitCheckin, HabitFrequency } from '@/features/habits';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/tokens';

import type { InsightPeriodType, InsightsSnapshot } from './types';
import {
  calculateFinanceInsights,
  calculateGoalInsights,
  calculateHabitInsights,
  generateMeaningfulInsights,
  getInsightPeriodRange,
} from './utils/insightUtils';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseHabitRow(raw: unknown): Habit {
  if (!isRecord(raw)) {
    throw new Error('Data habit tidak valid.');
  }
  const frequency: HabitFrequency =
    raw.frequency_type === 'weekly' ? 'weekly' : 'daily';
  const targetDays = Array.isArray(raw.target_days)
    ? raw.target_days.filter(
        (d): d is number => typeof d === 'number' && Number.isInteger(d),
      )
    : [];

  return {
    id: String(raw.id ?? ''),
    user_id: String(raw.user_id ?? ''),
    title: String(raw.title ?? ''),
    description: typeof raw.description === 'string' ? raw.description : null,
    frequency_type: frequency,
    target_days: targetDays,
    color: typeof raw.color === 'string' && raw.color ? raw.color : colors.primary,
    is_archived: Boolean(raw.is_archived),
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
  };
}

function parseCheckinRow(raw: unknown): HabitCheckin {
  if (!isRecord(raw)) {
    throw new Error('Data check-in tidak valid.');
  }
  return {
    id: String(raw.id ?? ''),
    habit_id: String(raw.habit_id ?? ''),
    user_id: String(raw.user_id ?? ''),
    checkin_date: String(raw.checkin_date ?? ''),
    note: typeof raw.note === 'string' ? raw.note : null,
    created_at: String(raw.created_at ?? ''),
  };
}

function parseGoalRow(raw: unknown): Goal {
  if (!isRecord(raw)) {
    throw new Error('Data goal tidak valid.');
  }
  const status: GoalStatus =
    raw.status === 'completed' || raw.status === 'archived'
      ? raw.status
      : 'active';
  const progressRaw =
    typeof raw.progress_percentage === 'number' ? raw.progress_percentage : 0;

  return {
    id: String(raw.id ?? ''),
    user_id: String(raw.user_id ?? ''),
    title: String(raw.title ?? ''),
    description: typeof raw.description === 'string' ? raw.description : null,
    target_date: typeof raw.target_date === 'string' ? raw.target_date : null,
    status,
    progress_percentage: Math.max(0, Math.min(100, Math.round(progressRaw))),
    completed_at: typeof raw.completed_at === 'string' ? raw.completed_at : null,
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
  };
}

function parseMilestoneRow(raw: unknown): GoalMilestone {
  if (!isRecord(raw)) {
    throw new Error('Data milestone tidak valid.');
  }
  return {
    id: String(raw.id ?? ''),
    goal_id: String(raw.goal_id ?? ''),
    user_id: String(raw.user_id ?? ''),
    title: String(raw.title ?? ''),
    is_completed: Boolean(raw.is_completed),
    completed_at: typeof raw.completed_at === 'string' ? raw.completed_at : null,
    sort_order: typeof raw.sort_order === 'number' ? raw.sort_order : 0,
    created_at: String(raw.created_at ?? ''),
  };
}

function parseTransactionRow(raw: unknown): Transaction {
  if (!isRecord(raw)) {
    throw new Error('Data transaksi tidak valid.');
  }
  const type: FinanceType = raw.type === 'income' ? 'income' : 'expense';
  const amountRaw =
    typeof raw.amount === 'number' || typeof raw.amount === 'string'
      ? raw.amount
      : 0;

  return {
    id: String(raw.id ?? ''),
    user_id: String(raw.user_id ?? ''),
    category_id: typeof raw.category_id === 'string' ? raw.category_id : null,
    type,
    amount: parseAmount(amountRaw),
    transaction_date: String(raw.transaction_date ?? ''),
    note: typeof raw.note === 'string' ? raw.note : null,
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
  };
}

function parseCategoryRow(raw: unknown): FinanceCategory {
  if (!isRecord(raw)) {
    throw new Error('Data kategori tidak valid.');
  }
  const type: FinanceType = raw.type === 'income' ? 'income' : 'expense';

  return {
    id: String(raw.id ?? ''),
    user_id: typeof raw.user_id === 'string' ? raw.user_id : null,
    name: String(raw.name ?? ''),
    type,
    icon: typeof raw.icon === 'string' && raw.icon ? raw.icon : 'tag',
    color: typeof raw.color === 'string' && raw.color ? raw.color : colors.primary,
    is_default: Boolean(raw.is_default),
    created_at: String(raw.created_at ?? ''),
  };
}

function parseSavingsGoalRow(raw: unknown): SavingsGoal {
  if (!isRecord(raw)) {
    throw new Error('Data tabungan tidak valid.');
  }
  const status: SavingsGoalStatus =
    raw.status === 'completed' || raw.status === 'archived'
      ? raw.status
      : 'active';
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
    status,
    completed_at: typeof raw.completed_at === 'string' ? raw.completed_at : null,
    note: typeof raw.note === 'string' ? raw.note : null,
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
  };
}

export function mapInsightError(error: unknown): string {
  return mapAuthError(error);
}

/**
 * Fetches cross-feature data in parallel and builds a complete InsightsSnapshot
 * for the selected period ('weekly' | 'monthly') and offset (0 = current, -1 = previous, ...).
 */
export async function getInsightsSnapshot(
  userId: string,
  periodType: InsightPeriodType,
  offset = 0,
  hideNominal = false,
): Promise<InsightsSnapshot> {
  const period = getInsightPeriodRange(periodType, offset);
  const queryStart = period.previousStartDate;
  const queryEnd = period.endDate;

  const [
    habitsRes,
    checkinsRes,
    goalsRes,
    milestonesRes,
    transactionsRes,
    categoriesRes,
    budgetsRes,
    savingsRes,
  ] = await Promise.all([
    supabase
      .from('habits')
      .select('*')
      .eq('user_id', userId)
      .eq('is_archived', false),
    supabase
      .from('habit_checkins')
      .select('*')
      .eq('user_id', userId)
      .gte('checkin_date', queryStart)
      .lte('checkin_date', queryEnd),
    supabase
      .from('goals')
      .select('*')
      .eq('user_id', userId)
      .in('status', ['active', 'completed']),
    supabase.from('goal_milestones').select('*').eq('user_id', userId),
    supabase
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .gte('transaction_date', queryStart)
      .lte('transaction_date', queryEnd),
    supabase
      .from('finance_categories')
      .select('*')
      .or(`user_id.is.null,user_id.eq.${userId}`),
    supabase
      .from('budgets')
      .select('id')
      .eq('user_id', userId)
      .limit(1),
    supabase
      .from('savings_goals')
      .select('*')
      .eq('user_id', userId)
      .in('status', ['active', 'completed']),
  ]);

  if (habitsRes.error) {
    throw new Error(mapInsightError(habitsRes.error));
  }
  if (checkinsRes.error) {
    throw new Error(mapInsightError(checkinsRes.error));
  }
  if (goalsRes.error) {
    throw new Error(mapInsightError(goalsRes.error));
  }
  if (milestonesRes.error) {
    throw new Error(mapInsightError(milestonesRes.error));
  }
  if (transactionsRes.error) {
    throw new Error(mapInsightError(transactionsRes.error));
  }
  if (categoriesRes.error) {
    throw new Error(mapInsightError(categoriesRes.error));
  }
  if (budgetsRes.error) {
    throw new Error(mapInsightError(budgetsRes.error));
  }
  if (savingsRes.error) {
    throw new Error(mapInsightError(savingsRes.error));
  }

  const habits = (habitsRes.data ?? []).map(parseHabitRow);
  const checkins = (checkinsRes.data ?? []).map(parseCheckinRow);
  const goals = (goalsRes.data ?? []).map(parseGoalRow);
  const milestones = (milestonesRes.data ?? []).map(parseMilestoneRow);
  const allTransactions = (transactionsRes.data ?? []).map(parseTransactionRow);
  const categories = (categoriesRes.data ?? []).map(parseCategoryRow);
  const savingsGoals = (savingsRes.data ?? []).map(parseSavingsGoalRow);

  const currentTransactions = allTransactions.filter(
    (tx) =>
      tx.transaction_date >= period.startDate &&
      tx.transaction_date <= period.endDate,
  );
  const previousTransactions = allTransactions.filter(
    (tx) =>
      tx.transaction_date >= period.previousStartDate &&
      tx.transaction_date <= period.previousEndDate,
  );

  const habitInsights = calculateHabitInsights(habits, checkins, period);
  const goalInsights = calculateGoalInsights(goals, milestones, period);
  const financeInsights = calculateFinanceInsights(
    currentTransactions,
    previousTransactions,
    categories,
    savingsGoals,
  );

  const reflectiveInsights = generateMeaningfulInsights({
    habits: habitInsights,
    goals: goalInsights,
    finance: financeInsights,
    period,
    hideNominal,
  });

  const hasAnyDataInPeriod =
    habitInsights.totalCheckins > 0 ||
    habitInsights.activeHabitsCount > 0 ||
    goalInsights.activeCount > 0 ||
    goalInsights.completedTotalCount > 0 ||
    financeInsights.transactionCount > 0 ||
    financeInsights.activeSavingsGoalsCount > 0;

  return {
    period,
    habits: habitInsights,
    goals: goalInsights,
    finance: financeInsights,
    reflectiveInsights,
    hasAnyDataInPeriod,
  };
}
