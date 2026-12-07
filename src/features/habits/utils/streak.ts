import { DAY_OPTIONS } from '../constants';
import type { Habit } from '../types';

type ScheduleShape = Pick<Habit, 'frequency_type' | 'target_days'>;

const MAX_HISTORY_SPAN_DAYS = 3650;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Formats a Date into local YYYY-MM-DD without UTC timezone drift.
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD string into a local midnight Date.
 */
export function parseLocalDate(dateString: string): Date {
  const [yearStr, monthStr, dayStr] = dateString.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return new Date();
  }

  return new Date(year, month - 1, day);
}

/**
 * Returns a new YYYY-MM-DD shifted by deltaDays in local calendar time.
 */
export function shiftLocalDate(dateString: string, deltaDays: number): string {
  const base = parseLocalDate(dateString);
  base.setDate(base.getDate() + deltaDays);
  return getLocalDateString(base);
}

/**
 * Checks whether a habit is scheduled on the given YYYY-MM-DD local date.
 */
export function isHabitScheduledOnDate(habit: ScheduleShape, dateString: string): boolean {
  if (habit.frequency_type === 'daily') {
    return true;
  }

  if (habit.target_days.length === 0) {
    return false;
  }

  const dayOfWeek = parseLocalDate(dateString).getDay();
  return habit.target_days.includes(dayOfWeek);
}

/**
 * Formats a habit schedule into human-readable Indonesian text.
 */
export function formatHabitSchedule(habit: ScheduleShape): string {
  if (habit.frequency_type === 'daily') {
    return 'Setiap hari';
  }

  const uniqueSorted = [...new Set(habit.target_days)]
    .filter((day) => day >= 0 && day <= 6)
    .sort((a, b) => a - b);

  if (uniqueSorted.length === 0) {
    return 'Belum dijadwalkan';
  }

  if (uniqueSorted.length === 7) {
    return 'Setiap hari';
  }

  return uniqueSorted
    .map((day) => DAY_OPTIONS.find((option) => option.value === day)?.short ?? '')
    .filter(Boolean)
    .join(', ');
}

/**
 * Calculates the current active streak up to todayString.
 * - Unscheduled days do not break the streak.
 * - If today is scheduled but not checked in yet, streak stays active from the previous scheduled day.
 */
export function calculateCurrentStreak(
  habit: ScheduleShape,
  checkinDates: string[],
  todayString: string = getLocalDateString(),
): number {
  if (checkinDates.length === 0) {
    return 0;
  }

  if (habit.frequency_type === 'weekly' && habit.target_days.length === 0) {
    return 0;
  }

  const checkinSet = new Set(checkinDates);
  const pastOrTodayDates = checkinDates.filter((date) => date <= todayString).sort();
  if (pastOrTodayDates.length === 0) {
    return 0;
  }

  const earliestDate = pastOrTodayDates[0];
  let streak = 0;
  let cursor = todayString;
  let iterations = 0;

  while (cursor >= earliestDate && iterations < MAX_HISTORY_SPAN_DAYS) {
    const isCheckedIn = checkinSet.has(cursor);
    const isScheduled = isHabitScheduledOnDate(habit, cursor);

    if (cursor === todayString) {
      if (isCheckedIn) {
        streak += 1;
      }
      // Today not checked in yet: keep active streak from previous scheduled day
    } else if (isCheckedIn) {
      streak += 1;
    } else if (isScheduled) {
      break;
    }

    cursor = shiftLocalDate(cursor, -1);
    iterations += 1;
  }

  return streak;
}

/**
 * Calculates the longest streak ever achieved across recorded check-in dates.
 */
export function calculateLongestStreak(
  habit: ScheduleShape,
  checkinDates: string[],
): number {
  if (checkinDates.length === 0) {
    return 0;
  }

  if (habit.frequency_type === 'weekly' && habit.target_days.length === 0) {
    return 0;
  }

  const sortedUnique = [...new Set(checkinDates)].sort();
  const checkinSet = new Set(sortedUnique);
  const earliest = sortedUnique[0];
  const latest = sortedUnique[sortedUnique.length - 1];

  let longest = 0;
  let running = 0;
  let cursor = earliest;
  let iterations = 0;

  while (cursor <= latest && iterations < MAX_HISTORY_SPAN_DAYS) {
    const isCheckedIn = checkinSet.has(cursor);
    const isScheduled = isHabitScheduledOnDate(habit, cursor);

    if (isCheckedIn) {
      running += 1;
      if (running > longest) {
        longest = running;
      }
    } else if (isScheduled) {
      running = 0;
    }

    cursor = shiftLocalDate(cursor, 1);
    iterations += 1;
  }

  return longest;
}

/**
 * Calculates completion rate percentage (0-100) over the last `days` calendar days.
 */
export function calculateCompletionRate(
  habit: ScheduleShape,
  checkinDates: string[],
  days = 30,
  todayString: string = getLocalDateString(),
): number {
  if (days <= 0) {
    return 0;
  }

  const checkinSet = new Set(checkinDates);
  let scheduledCount = 0;
  let completedCount = 0;

  for (let offset = 0; offset < days; offset += 1) {
    const dateString = shiftLocalDate(todayString, -offset);
    if (isHabitScheduledOnDate(habit, dateString)) {
      scheduledCount += 1;
      if (checkinSet.has(dateString)) {
        completedCount += 1;
      }
    }
  }

  if (scheduledCount === 0) {
    return 0;
  }

  return Math.round((completedCount / scheduledCount) * 100);
}
