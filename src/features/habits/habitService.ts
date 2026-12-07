import { mapAuthError } from '@/features/auth';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/tokens';

import type {
  Habit,
  HabitCheckin,
  HabitFrequency,
  HabitInput,
  HabitWithStats,
  ToggleCheckinResult,
} from './types';
import {
  calculateCompletionRate,
  calculateCurrentStreak,
  calculateLongestStreak,
  getLocalDateString,
  isHabitScheduledOnDate,
} from './utils/streak';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseFrequency(value: unknown): HabitFrequency {
  return value === 'weekly' ? 'weekly' : 'daily';
}

function parseTargetDays(value: unknown): number[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((item): item is number => typeof item === 'number' && Number.isInteger(item))
    .filter((day) => day >= 0 && day <= 6)
    .sort((a, b) => a - b);
}

function parseHabitRow(raw: unknown): Habit {
  if (!isRecord(raw)) {
    throw new Error('Data habit tidak valid.');
  }

  return {
    id: String(raw.id ?? ''),
    user_id: String(raw.user_id ?? ''),
    title: String(raw.title ?? ''),
    description: typeof raw.description === 'string' ? raw.description : null,
    frequency_type: parseFrequency(raw.frequency_type),
    target_days: parseTargetDays(raw.target_days),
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

function normalizeHabitPayload(input: HabitInput) {
  const cleanTitle = input.title.trim();
  const cleanDescription = input.description?.trim() || null;
  const cleanTargetDays =
    input.frequency_type === 'weekly'
      ? [...new Set(input.target_days)]
          .filter((day) => day >= 0 && day <= 6)
          .sort((a, b) => a - b)
      : [0, 1, 2, 3, 4, 5, 6];

  return {
    title: cleanTitle,
    description: cleanDescription,
    frequency_type: input.frequency_type,
    target_days: cleanTargetDays,
    color: input.color || colors.primary,
  };
}

/**
 * Pure helper to compute streak & completion stats for a habit and its check-ins.
 */
export function buildHabitWithStats(
  habit: Habit,
  checkins: HabitCheckin[],
  todayString: string = getLocalDateString(),
): HabitWithStats {
  const checkinDates = [...new Set(checkins.map((item) => item.checkin_date))].sort();
  const isScheduledToday = isHabitScheduledOnDate(habit, todayString);
  const isCompletedToday = checkinDates.includes(todayString);

  return {
    ...habit,
    checkins,
    checkinDates,
    isScheduledToday,
    isCompletedToday,
    currentStreak: calculateCurrentStreak(habit, checkinDates, todayString),
    longestStreak: calculateLongestStreak(habit, checkinDates),
    totalCheckins: checkinDates.length,
    completionRate30d: calculateCompletionRate(habit, checkinDates, 30, todayString),
  };
}

export function mapHabitError(error: unknown): string {
  return mapAuthError(error);
}

export async function getHabitsWithCheckins(userId: string): Promise<HabitWithStats[]> {
  const [habitsResponse, checkinsResponse] = await Promise.all([
    supabase
      .from('habits')
      .select('*')
      .eq('user_id', userId)
      .eq('is_archived', false)
      .order('created_at', { ascending: true }),
    supabase
      .from('habit_checkins')
      .select('*')
      .eq('user_id', userId)
      .order('checkin_date', { ascending: false }),
  ]);

  if (habitsResponse.error) {
    throw new Error(mapHabitError(habitsResponse.error));
  }

  if (checkinsResponse.error) {
    throw new Error(mapHabitError(checkinsResponse.error));
  }

  const habits = (habitsResponse.data ?? []).map(parseHabitRow);
  const checkins = (checkinsResponse.data ?? []).map(parseCheckinRow);

  const checkinsByHabit = new Map<string, HabitCheckin[]>();
  for (const checkin of checkins) {
    const existing = checkinsByHabit.get(checkin.habit_id);
    if (existing) {
      existing.push(checkin);
    } else {
      checkinsByHabit.set(checkin.habit_id, [checkin]);
    }
  }

  const todayString = getLocalDateString();
  return habits.map((habit) =>
    buildHabitWithStats(habit, checkinsByHabit.get(habit.id) ?? [], todayString),
  );
}

export async function getHabitById(habitId: string): Promise<HabitWithStats | null> {
  const [habitResponse, checkinsResponse] = await Promise.all([
    supabase.from('habits').select('*').eq('id', habitId).maybeSingle(),
    supabase
      .from('habit_checkins')
      .select('*')
      .eq('habit_id', habitId)
      .order('checkin_date', { ascending: false }),
  ]);

  if (habitResponse.error) {
    throw new Error(mapHabitError(habitResponse.error));
  }

  if (checkinsResponse.error) {
    throw new Error(mapHabitError(checkinsResponse.error));
  }

  if (!habitResponse.data) {
    return null;
  }

  const habit = parseHabitRow(habitResponse.data);
  const checkins = (checkinsResponse.data ?? []).map(parseCheckinRow);

  return buildHabitWithStats(habit, checkins, getLocalDateString());
}

export async function createHabit(userId: string, input: HabitInput): Promise<Habit> {
  const payload = normalizeHabitPayload(input);

  const { data, error } = await supabase
    .from('habits')
    .insert({
      user_id: userId,
      ...payload,
      is_archived: false,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(mapHabitError(error));
  }

  return parseHabitRow(data);
}

export async function updateHabit(habitId: string, input: HabitInput): Promise<Habit> {
  const payload = normalizeHabitPayload(input);

  const { data, error } = await supabase
    .from('habits')
    .update({
      ...payload,
      updated_at: new Date().toISOString(),
    })
    .eq('id', habitId)
    .select('*')
    .single();

  if (error) {
    throw new Error(mapHabitError(error));
  }

  return parseHabitRow(data);
}

export async function deleteHabit(habitId: string): Promise<void> {
  const { error: checkinsError } = await supabase
    .from('habit_checkins')
    .delete()
    .eq('habit_id', habitId);

  if (checkinsError) {
    throw new Error(mapHabitError(checkinsError));
  }

  const { error: habitError } = await supabase.from('habits').delete().eq('id', habitId);

  if (habitError) {
    throw new Error(mapHabitError(habitError));
  }
}

/**
 * Toggles a habit check-in for a local YYYY-MM-DD date.
 */
export async function toggleHabitCheckin(
  userId: string,
  habitId: string,
  dateString: string,
): Promise<ToggleCheckinResult> {
  const { data: existing, error: lookupError } = await supabase
    .from('habit_checkins')
    .select('*')
    .eq('habit_id', habitId)
    .eq('checkin_date', dateString)
    .maybeSingle();

  if (lookupError) {
    throw new Error(mapHabitError(lookupError));
  }

  if (existing) {
    const existingRow = parseCheckinRow(existing);
    const { error: deleteError } = await supabase
      .from('habit_checkins')
      .delete()
      .eq('id', existingRow.id);

    if (deleteError) {
      throw new Error(mapHabitError(deleteError));
    }

    return {
      checkedIn: false,
      checkin: null,
      dateString,
    };
  }

  const { data: inserted, error: insertError } = await supabase
    .from('habit_checkins')
    .insert({
      habit_id: habitId,
      user_id: userId,
      checkin_date: dateString,
    })
    .select('*')
    .single();

  if (insertError) {
    // Handle concurrent insert race condition (unique(habit_id, checkin_date))
    if (insertError.code === '23505') {
      const { data: conflictRow, error: refetchError } = await supabase
        .from('habit_checkins')
        .select('*')
        .eq('habit_id', habitId)
        .eq('checkin_date', dateString)
        .single();

      if (refetchError) {
        throw new Error(mapHabitError(refetchError));
      }

      return {
        checkedIn: true,
        checkin: parseCheckinRow(conflictRow),
        dateString,
      };
    }

    throw new Error(mapHabitError(insertError));
  }

  return {
    checkedIn: true,
    checkin: parseCheckinRow(inserted),
    dateString,
  };
}
