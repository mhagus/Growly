import { mapAuthError } from '@/features/auth';
import type { SavingsGoal, SavingsGoalStatus } from '@/features/finance/types';
import {
  calculateSavingsProgress,
  parseAmount,
} from '@/features/finance/utils/financeUtils';
import type { Goal, GoalStatus } from '@/features/goals/types';
import type { Habit, HabitCheckin, HabitFrequency } from '@/features/habits/types';
import {
  calculateCurrentStreak,
  calculateLongestStreak,
  getLocalDateString,
  isHabitScheduledOnDate,
  parseLocalDate,
  shiftLocalDate,
} from '@/features/habits/utils/streak';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/tokens';

import { STREAK_MILESTONES, type CelebrationPayload } from './types';

const DAILY_WINS_LOOKBACK_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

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

  return {
    id: String(raw.id ?? ''),
    user_id: String(raw.user_id ?? ''),
    title: String(raw.title ?? ''),
    description: typeof raw.description === 'string' ? raw.description : null,
    target_date: typeof raw.target_date === 'string' ? raw.target_date : null,
    status,
    progress_percentage:
      typeof raw.progress_percentage === 'number' ? raw.progress_percentage : 0,
    completed_at: typeof raw.completed_at === 'string' ? raw.completed_at : null,
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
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

export function mapCelebrationError(error: unknown): string {
  return mapAuthError(error);
}

export function buildDailyWinsPayload(params: {
  dateString: string;
  completedCount: number;
  totalCount: number;
}): CelebrationPayload {
  return {
    celebrationKey: `daily_wins:${params.dateString}`,
    type: 'daily_wins',
    title: 'Semua Habit Hari Ini Selesai',
    subtitle: 'Konsistensi harian yang luar biasa!',
    metricValue: `${params.completedCount}/${params.totalCount} Habits`,
    metricLabel: 'Terpenuhi Penuh',
    achievedAt: params.dateString,
    completedCount: params.completedCount,
    totalCount: params.totalCount,
  };
}

export function buildStreakMilestonePayload(params: {
  habitId: string;
  habitTitle: string;
  streakDays: number;
  dateString: string;
}): CelebrationPayload {
  return {
    celebrationKey: `streak_milestone:${params.habitId}:${params.streakDays}`,
    type: 'streak_milestone',
    title: params.habitTitle,
    subtitle: 'Milestone Konsistensi Habit',
    metricValue: `${params.streakDays} Hari`,
    metricLabel: 'Berturut-turut',
    achievedAt: params.dateString,
    streakDays: params.streakDays,
  };
}

export function buildGoalCompletedPayload(params: {
  goalId: string;
  goalTitle: string;
  achievedDate?: string;
  createdAtIso?: string | null;
}): CelebrationPayload {
  const achievedDate = params.achievedDate ?? getLocalDateString();
  let durationDays: number | null = null;

  if (params.createdAtIso) {
    const createdDate = getLocalDateString(new Date(params.createdAtIso));
    const diff = Math.round(
      (parseLocalDate(achievedDate).getTime() -
        parseLocalDate(createdDate).getTime()) /
        MS_PER_DAY,
    );
    durationDays = Math.max(1, diff + 1);
  }

  return {
    celebrationKey: `goal_completed:${params.goalId}`,
    type: 'goal_completed',
    title: params.goalTitle,
    subtitle:
      durationDays !== null
        ? `Diselesaikan dalam ${durationDays} hari`
        : 'Target berhasil dituntaskan!',
    metricValue: '100% Tuntas',
    metricLabel: 'Target Tercapai',
    achievedAt: achievedDate,
    durationDays,
  };
}

export function buildFinancialAchievementPayload(params: {
  savingsGoalId: string;
  title: string;
  currentAmount: number;
  targetAmount: number;
  achievedDate?: string;
}): CelebrationPayload {
  const achievedDate = params.achievedDate ?? getLocalDateString();
  const { percentage } = calculateSavingsProgress(
    params.currentAmount,
    params.targetAmount,
  );

  return {
    celebrationKey: `financial_achievement:${params.savingsGoalId}`,
    type: 'financial_achievement',
    title: params.title,
    subtitle: 'Target Tabungan Tercapai',
    metricValue: `${percentage}% Tercapai`,
    metricLabel: 'Tabungan Terpenuhi',
    achievedAt: achievedDate,
    financialCurrentAmount: params.currentAmount,
    financialTargetAmount: params.targetAmount,
    financialPercentage: percentage,
  };
}

export function serializeCelebrationPayload(payload: CelebrationPayload): string {
  return JSON.stringify(payload);
}

export function parseCelebrationPayload(
  raw: string | undefined,
): CelebrationPayload | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return null;
    }

    const type = parsed.type;
    if (
      type !== 'daily_wins' &&
      type !== 'streak_milestone' &&
      type !== 'goal_completed' &&
      type !== 'financial_achievement'
    ) {
      return null;
    }

    return {
      celebrationKey: String(parsed.celebrationKey ?? ''),
      type,
      title: String(parsed.title ?? ''),
      subtitle:
        typeof parsed.subtitle === 'string' ? parsed.subtitle : undefined,
      metricValue: String(parsed.metricValue ?? ''),
      metricLabel:
        typeof parsed.metricLabel === 'string' ? parsed.metricLabel : undefined,
      achievedAt: String(parsed.achievedAt ?? getLocalDateString()),
      financialCurrentAmount:
        typeof parsed.financialCurrentAmount === 'number'
          ? parsed.financialCurrentAmount
          : undefined,
      financialTargetAmount:
        typeof parsed.financialTargetAmount === 'number'
          ? parsed.financialTargetAmount
          : undefined,
      financialPercentage:
        typeof parsed.financialPercentage === 'number'
          ? parsed.financialPercentage
          : undefined,
      durationDays:
        typeof parsed.durationDays === 'number' ? parsed.durationDays : null,
      completedCount:
        typeof parsed.completedCount === 'number'
          ? parsed.completedCount
          : undefined,
      totalCount:
        typeof parsed.totalCount === 'number' ? parsed.totalCount : undefined,
      streakDays:
        typeof parsed.streakDays === 'number' ? parsed.streakDays : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Fetches all qualified Celebration Cards from the user's real Supabase history.
 */
export async function getEarnedCelebrations(
  userId: string,
): Promise<CelebrationPayload[]> {
  const [habitsRes, checkinsRes, goalsRes, savingsRes] = await Promise.all([
    supabase
      .from('habits')
      .select('*')
      .eq('user_id', userId)
      .eq('is_archived', false),
    supabase
      .from('habit_checkins')
      .select('*')
      .eq('user_id', userId)
      .order('checkin_date', { ascending: false }),
    supabase
      .from('goals')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'completed')
      .order('completed_at', { ascending: false }),
    supabase
      .from('savings_goals')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'completed')
      .order('completed_at', { ascending: false }),
  ]);

  if (habitsRes.error) {
    throw new Error(mapCelebrationError(habitsRes.error));
  }
  if (checkinsRes.error) {
    throw new Error(mapCelebrationError(checkinsRes.error));
  }
  if (goalsRes.error) {
    throw new Error(mapCelebrationError(goalsRes.error));
  }
  if (savingsRes.error) {
    throw new Error(mapCelebrationError(savingsRes.error));
  }

  const habits = (habitsRes.data ?? []).map(parseHabitRow);
  const checkins = (checkinsRes.data ?? []).map(parseCheckinRow);
  const completedGoals = (goalsRes.data ?? []).map(parseGoalRow);
  const completedSavings = (savingsRes.data ?? []).map(parseSavingsGoalRow);

  const cards: CelebrationPayload[] = [];
  const todayString = getLocalDateString();

  // Map checkins by habitId and by date
  const datesByHabit = new Map<string, string[]>();
  const habitsCheckedOnDate = new Map<string, Set<string>>();

  for (const checkin of checkins) {
    const list = datesByHabit.get(checkin.habit_id);
    if (list) {
      list.push(checkin.checkin_date);
    } else {
      datesByHabit.set(checkin.habit_id, [checkin.checkin_date]);
    }

    const dateSet = habitsCheckedOnDate.get(checkin.checkin_date);
    if (dateSet) {
      dateSet.add(checkin.habit_id);
    } else {
      habitsCheckedOnDate.set(checkin.checkin_date, new Set([checkin.habit_id]));
    }
  }

  // 1. Daily Wins (last 30 days)
  if (habits.length > 0) {
    for (let offset = 0; offset < DAILY_WINS_LOOKBACK_DAYS; offset += 1) {
      const dateStr = shiftLocalDate(todayString, -offset);
      const checkedHabits = habitsCheckedOnDate.get(dateStr);
      if (!checkedHabits || checkedHabits.size === 0) {
        continue;
      }

      const scheduledHabits = habits.filter((habit) => {
        const createdLocal = habit.created_at
          ? getLocalDateString(new Date(habit.created_at))
          : dateStr;
        const existed = dateStr >= createdLocal || checkedHabits.has(habit.id);
        return existed && isHabitScheduledOnDate(habit, dateStr);
      });

      if (
        scheduledHabits.length > 0 &&
        scheduledHabits.every((habit) => checkedHabits.has(habit.id))
      ) {
        cards.push(
          buildDailyWinsPayload({
            dateString: dateStr,
            completedCount: scheduledHabits.length,
            totalCount: scheduledHabits.length,
          }),
        );
      }
    }
  }

  // 2. Streak Milestones (7, 30, 100)
  for (const habit of habits) {
    const habitDates = datesByHabit.get(habit.id) ?? [];
    if (habitDates.length === 0) {
      continue;
    }

    const bestStreak = Math.max(
      calculateCurrentStreak(habit, habitDates, todayString),
      calculateLongestStreak(habit, habitDates),
    );
    const latestCheckinDate = [...habitDates].sort().pop() ?? todayString;

    for (const milestone of STREAK_MILESTONES) {
      if (bestStreak >= milestone) {
        cards.push(
          buildStreakMilestonePayload({
            habitId: habit.id,
            habitTitle: habit.title,
            streakDays: milestone,
            dateString: latestCheckinDate,
          }),
        );
      }
    }
  }

  // 3. Completed Goals
  for (const goal of completedGoals) {
    const achievedDate = goal.completed_at
      ? getLocalDateString(new Date(goal.completed_at))
      : goal.updated_at
        ? getLocalDateString(new Date(goal.updated_at))
        : todayString;

    cards.push(
      buildGoalCompletedPayload({
        goalId: goal.id,
        goalTitle: goal.title,
        achievedDate,
        createdAtIso: goal.created_at || null,
      }),
    );
  }

  // 4. Financial Achievements (Completed Savings Goals)
  for (const savings of completedSavings) {
    const achievedDate = savings.completed_at
      ? getLocalDateString(new Date(savings.completed_at))
      : savings.updated_at
        ? getLocalDateString(new Date(savings.updated_at))
        : todayString;

    cards.push(
      buildFinancialAchievementPayload({
        savingsGoalId: savings.id,
        title: savings.title,
        currentAmount: savings.current_amount,
        targetAmount: savings.target_amount,
        achievedDate,
      }),
    );
  }

  return cards.sort((a, b) => b.achievedAt.localeCompare(a.achievedAt));
}
