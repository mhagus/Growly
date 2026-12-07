import { mapAuthError } from '@/features/auth';
import type { HabitFrequency } from '@/features/habits';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/tokens';

import type {
  Goal,
  GoalInput,
  GoalMilestone,
  GoalStatus,
  GoalStatusTransitionResult,
  GoalWithDetails,
  LinkedHabitSummary,
} from './types';
import { calculateGoalProgress } from './utils/goalUtils';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseGoalStatus(value: unknown): GoalStatus {
  if (value === 'completed' || value === 'archived') {
    return value;
  }
  return 'active';
}

function parseGoalRow(raw: unknown): Goal {
  if (!isRecord(raw)) {
    throw new Error('Data goal tidak valid.');
  }

  const progressRaw = typeof raw.progress_percentage === 'number' ? raw.progress_percentage : 0;

  return {
    id: String(raw.id ?? ''),
    user_id: String(raw.user_id ?? ''),
    title: String(raw.title ?? ''),
    description: typeof raw.description === 'string' ? raw.description : null,
    target_date: typeof raw.target_date === 'string' ? raw.target_date : null,
    status: parseGoalStatus(raw.status),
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

function parseHabitSummaryRow(raw: unknown): LinkedHabitSummary {
  if (!isRecord(raw)) {
    throw new Error('Data habit terhubung tidak valid.');
  }

  const frequency: HabitFrequency = raw.frequency_type === 'weekly' ? 'weekly' : 'daily';
  const targetDays = Array.isArray(raw.target_days)
    ? raw.target_days.filter(
        (day): day is number => typeof day === 'number' && Number.isInteger(day),
      )
    : [];

  return {
    id: String(raw.id ?? ''),
    title: String(raw.title ?? ''),
    color: typeof raw.color === 'string' && raw.color ? raw.color : colors.primary,
    frequency_type: frequency,
    target_days: targetDays,
  };
}

export function mapGoalError(error: unknown): string {
  return mapAuthError(error);
}

/**
 * Pure builder combining a goal, its milestones, and linked habits.
 */
export function buildGoalWithDetails(
  goal: Goal,
  milestones: GoalMilestone[],
  linkedHabits: LinkedHabitSummary[],
): GoalWithDetails {
  const sortedMilestones = [...milestones].sort((a, b) => {
    if (a.sort_order !== b.sort_order) {
      return a.sort_order - b.sort_order;
    }
    return a.created_at.localeCompare(b.created_at);
  });

  const completedMilestonesCount = sortedMilestones.filter((m) => m.is_completed).length;
  const totalMilestonesCount = sortedMilestones.length;
  const progressPercentage = calculateGoalProgress(sortedMilestones, goal.progress_percentage);

  return {
    ...goal,
    progress_percentage: progressPercentage,
    milestones: sortedMilestones,
    completedMilestonesCount,
    totalMilestonesCount,
    linkedHabits,
    linkedHabitIds: linkedHabits.map((h) => h.id),
  };
}

async function syncGoalProgressAndStatus(
  goalId: string,
  nextProgress: number,
  previousStatus: GoalStatus,
): Promise<GoalStatusTransitionResult> {
  const clamped = Math.max(0, Math.min(100, Math.round(nextProgress)));
  const nextStatus: GoalStatus = clamped >= 100 ? 'completed' : 'active';
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from('goals')
    .update({
      progress_percentage: clamped,
      status: nextStatus,
      completed_at: nextStatus === 'completed' ? nowIso : null,
      updated_at: nowIso,
    })
    .eq('id', goalId)
    .select('*')
    .single();

  if (error) {
    throw new Error(mapGoalError(error));
  }

  const updatedGoal = parseGoalRow(data);
  return {
    goal: updatedGoal,
    justCompleted: previousStatus !== 'completed' && updatedGoal.status === 'completed',
  };
}

async function recalculateGoalFromMilestones(
  goalId: string,
): Promise<GoalStatusTransitionResult> {
  const [goalRes, milestonesRes] = await Promise.all([
    supabase.from('goals').select('status').eq('id', goalId).single(),
    supabase
      .from('goal_milestones')
      .select('is_completed')
      .eq('goal_id', goalId),
  ]);

  if (goalRes.error) {
    throw new Error(mapGoalError(goalRes.error));
  }
  if (milestonesRes.error) {
    throw new Error(mapGoalError(milestonesRes.error));
  }

  const previousStatus = parseGoalStatus(
    isRecord(goalRes.data) ? goalRes.data.status : 'active',
  );
  const milestoneFlags = (milestonesRes.data ?? []).map((row) => ({
    is_completed: isRecord(row) ? Boolean(row.is_completed) : false,
  }));

  const nextProgress = calculateGoalProgress(milestoneFlags, 0);
  return syncGoalProgressAndStatus(goalId, nextProgress, previousStatus);
}

async function syncHabitLinksForGoal(
  userId: string,
  goalId: string,
  desiredHabitIds: string[],
): Promise<void> {
  const uniqueDesired = [...new Set(desiredHabitIds)];

  const { data: existingRows, error: fetchError } = await supabase
    .from('habit_goal_links')
    .select('habit_id')
    .eq('goal_id', goalId);

  if (fetchError) {
    throw new Error(mapGoalError(fetchError));
  }

  const existingIds = (existingRows ?? [])
    .map((row) => (isRecord(row) ? String(row.habit_id ?? '') : ''))
    .filter(Boolean);

  const toRemove = existingIds.filter((id) => !uniqueDesired.includes(id));
  const toAdd = uniqueDesired.filter((id) => !existingIds.includes(id));

  if (toRemove.length > 0) {
    const { error: deleteError } = await supabase
      .from('habit_goal_links')
      .delete()
      .eq('goal_id', goalId)
      .in('habit_id', toRemove);

    if (deleteError) {
      throw new Error(mapGoalError(deleteError));
    }
  }

  if (toAdd.length > 0) {
    const rows = toAdd.map((habitId) => ({
      user_id: userId,
      goal_id: goalId,
      habit_id: habitId,
    }));

    const { error: insertError } = await supabase
      .from('habit_goal_links')
      .insert(rows);

    if (insertError) {
      throw new Error(mapGoalError(insertError));
    }
  }
}

export async function getAvailableHabitsForLinking(
  userId: string,
): Promise<LinkedHabitSummary[]> {
  const { data, error } = await supabase
    .from('habits')
    .select('id, title, color, frequency_type, target_days')
    .eq('user_id', userId)
    .eq('is_archived', false)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(mapGoalError(error));
  }

  return (data ?? []).map(parseHabitSummaryRow);
}

export async function getGoalsWithDetails(userId: string): Promise<GoalWithDetails[]> {
  const [goalsRes, milestonesRes, linksRes, habitsRes] = await Promise.all([
    supabase
      .from('goals')
      .select('*')
      .eq('user_id', userId)
      .in('status', ['active', 'completed'])
      .order('created_at', { ascending: false }),
    supabase
      .from('goal_milestones')
      .select('*')
      .eq('user_id', userId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('habit_goal_links')
      .select('goal_id, habit_id')
      .eq('user_id', userId),
    supabase
      .from('habits')
      .select('id, title, color, frequency_type, target_days')
      .eq('user_id', userId)
      .eq('is_archived', false),
  ]);

  if (goalsRes.error) {
    throw new Error(mapGoalError(goalsRes.error));
  }
  if (milestonesRes.error) {
    throw new Error(mapGoalError(milestonesRes.error));
  }
  if (linksRes.error) {
    throw new Error(mapGoalError(linksRes.error));
  }
  if (habitsRes.error) {
    throw new Error(mapGoalError(habitsRes.error));
  }

  const goals = (goalsRes.data ?? []).map(parseGoalRow);
  const milestones = (milestonesRes.data ?? []).map(parseMilestoneRow);
  const habitsById = new Map<string, LinkedHabitSummary>();
  for (const habitRow of habitsRes.data ?? []) {
    const parsed = parseHabitSummaryRow(habitRow);
    habitsById.set(parsed.id, parsed);
  }

  const milestonesByGoal = new Map<string, GoalMilestone[]>();
  for (const milestone of milestones) {
    const list = milestonesByGoal.get(milestone.goal_id);
    if (list) {
      list.push(milestone);
    } else {
      milestonesByGoal.set(milestone.goal_id, [milestone]);
    }
  }

  const habitsByGoal = new Map<string, LinkedHabitSummary[]>();
  for (const linkRow of linksRes.data ?? []) {
    if (!isRecord(linkRow)) {
      continue;
    }
    const goalId = String(linkRow.goal_id ?? '');
    const habitId = String(linkRow.habit_id ?? '');
    const habit = habitsById.get(habitId);
    if (!goalId || !habit) {
      continue;
    }
    const list = habitsByGoal.get(goalId);
    if (list) {
      list.push(habit);
    } else {
      habitsByGoal.set(goalId, [habit]);
    }
  }

  return goals.map((goal) =>
    buildGoalWithDetails(
      goal,
      milestonesByGoal.get(goal.id) ?? [],
      habitsByGoal.get(goal.id) ?? [],
    ),
  );
}

export async function getGoalById(goalId: string): Promise<GoalWithDetails | null> {
  const [goalRes, milestonesRes, linksRes] = await Promise.all([
    supabase.from('goals').select('*').eq('id', goalId).maybeSingle(),
    supabase
      .from('goal_milestones')
      .select('*')
      .eq('goal_id', goalId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('habit_goal_links')
      .select('habit_id')
      .eq('goal_id', goalId),
  ]);

  if (goalRes.error) {
    throw new Error(mapGoalError(goalRes.error));
  }
  if (milestonesRes.error) {
    throw new Error(mapGoalError(milestonesRes.error));
  }
  if (linksRes.error) {
    throw new Error(mapGoalError(linksRes.error));
  }

  if (!goalRes.data) {
    return null;
  }

  const goal = parseGoalRow(goalRes.data);
  const milestones = (milestonesRes.data ?? []).map(parseMilestoneRow);

  const habitIds = (linksRes.data ?? [])
    .map((row) => (isRecord(row) ? String(row.habit_id ?? '') : ''))
    .filter(Boolean);

  let linkedHabits: LinkedHabitSummary[] = [];
  if (habitIds.length > 0) {
    const { data: habitsData, error: habitsError } = await supabase
      .from('habits')
      .select('id, title, color, frequency_type, target_days')
      .in('id', habitIds)
      .eq('is_archived', false);

    if (habitsError) {
      throw new Error(mapGoalError(habitsError));
    }

    linkedHabits = (habitsData ?? []).map(parseHabitSummaryRow);
  }

  return buildGoalWithDetails(goal, milestones, linkedHabits);
}

export async function createGoal(userId: string, input: GoalInput): Promise<Goal> {
  const { data, error } = await supabase
    .from('goals')
    .insert({
      user_id: userId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      target_date: input.target_date ?? null,
      status: 'active',
      progress_percentage: 0,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(mapGoalError(error));
  }

  const createdGoal = parseGoalRow(data);

  if (input.linked_habit_ids && input.linked_habit_ids.length > 0) {
    await syncHabitLinksForGoal(userId, createdGoal.id, input.linked_habit_ids);
  }

  return createdGoal;
}

export async function updateGoal(goalId: string, input: GoalInput): Promise<Goal> {
  const { data, error } = await supabase
    .from('goals')
    .update({
      title: input.title.trim(),
      description: input.description?.trim() || null,
      target_date: input.target_date ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', goalId)
    .select('*')
    .single();

  if (error) {
    throw new Error(mapGoalError(error));
  }

  const updatedGoal = parseGoalRow(data);

  if (input.linked_habit_ids !== undefined) {
    await syncHabitLinksForGoal(
      updatedGoal.user_id,
      updatedGoal.id,
      input.linked_habit_ids,
    );
  }

  return updatedGoal;
}

export async function deleteGoal(goalId: string): Promise<void> {
  const [milestonesDel, linksDel] = await Promise.all([
    supabase.from('goal_milestones').delete().eq('goal_id', goalId),
    supabase.from('habit_goal_links').delete().eq('goal_id', goalId),
  ]);

  if (milestonesDel.error) {
    throw new Error(mapGoalError(milestonesDel.error));
  }
  if (linksDel.error) {
    throw new Error(mapGoalError(linksDel.error));
  }

  const { error: goalError } = await supabase.from('goals').delete().eq('id', goalId);
  if (goalError) {
    throw new Error(mapGoalError(goalError));
  }
}

export async function updateGoalManualProgress(
  goalId: string,
  progressPercentage: number,
): Promise<GoalStatusTransitionResult> {
  const { data: currentRow, error: fetchError } = await supabase
    .from('goals')
    .select('status')
    .eq('id', goalId)
    .single();

  if (fetchError) {
    throw new Error(mapGoalError(fetchError));
  }

  const previousStatus = parseGoalStatus(
    isRecord(currentRow) ? currentRow.status : 'active',
  );

  return syncGoalProgressAndStatus(goalId, progressPercentage, previousStatus);
}

export async function addMilestone(
  userId: string,
  goalId: string,
  title: string,
): Promise<{ milestone: GoalMilestone; goalTransition: GoalStatusTransitionResult }> {
  const { data: lastRow, error: orderError } = await supabase
    .from('goal_milestones')
    .select('sort_order')
    .eq('goal_id', goalId)
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (orderError) {
    throw new Error(mapGoalError(orderError));
  }

  const nextOrder =
    isRecord(lastRow) && typeof lastRow.sort_order === 'number'
      ? lastRow.sort_order + 1
      : 0;

  const { data, error } = await supabase
    .from('goal_milestones')
    .insert({
      goal_id: goalId,
      user_id: userId,
      title: title.trim(),
      is_completed: false,
      sort_order: nextOrder,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(mapGoalError(error));
  }

  const milestone = parseMilestoneRow(data);
  const goalTransition = await recalculateGoalFromMilestones(goalId);

  return { milestone, goalTransition };
}

export async function toggleMilestone(
  goalId: string,
  milestoneId: string,
  isCompleted: boolean,
): Promise<{ milestone: GoalMilestone; goalTransition: GoalStatusTransitionResult }> {
  const { data, error } = await supabase
    .from('goal_milestones')
    .update({
      is_completed: isCompleted,
      completed_at: isCompleted ? new Date().toISOString() : null,
    })
    .eq('id', milestoneId)
    .eq('goal_id', goalId)
    .select('*')
    .single();

  if (error) {
    throw new Error(mapGoalError(error));
  }

  const milestone = parseMilestoneRow(data);
  const goalTransition = await recalculateGoalFromMilestones(goalId);

  return { milestone, goalTransition };
}

export async function deleteMilestone(
  goalId: string,
  milestoneId: string,
): Promise<GoalStatusTransitionResult> {
  const { error } = await supabase
    .from('goal_milestones')
    .delete()
    .eq('id', milestoneId)
    .eq('goal_id', goalId);

  if (error) {
    throw new Error(mapGoalError(error));
  }

  return recalculateGoalFromMilestones(goalId);
}

export async function linkHabitToGoal(
  userId: string,
  goalId: string,
  habitId: string,
): Promise<void> {
  const { error } = await supabase.from('habit_goal_links').insert({
    user_id: userId,
    goal_id: goalId,
    habit_id: habitId,
  });

  if (error && error.code !== '23505') {
    throw new Error(mapGoalError(error));
  }
}

export async function unlinkHabitFromGoal(
  goalId: string,
  habitId: string,
): Promise<void> {
  const { error } = await supabase
    .from('habit_goal_links')
    .delete()
    .eq('goal_id', goalId)
    .eq('habit_id', habitId);

  if (error) {
    throw new Error(mapGoalError(error));
  }
}
