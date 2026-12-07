import { getLocalDateString, parseLocalDate } from '@/features/habits';

import type { GoalMilestone, GoalStatus } from '../types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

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

export type DeadlineTone = 'success' | 'primary' | 'warning' | 'muted';

export interface DeadlineMeta {
  label: string;
  tone: DeadlineTone;
  formattedDate: string | null;
  daysRemaining: number | null;
}

/**
 * Formats YYYY-MM-DD local date into short Indonesian date (e.g. "15 Des 2026").
 */
export function formatLocalDateId(dateString: string | null): string | null {
  if (!dateString) {
    return null;
  }

  const parsed = parseLocalDate(dateString);
  const day = parsed.getDate();
  const month = MONTH_SHORT_ID[parsed.getMonth()] ?? '';
  const year = parsed.getFullYear();

  return `${day} ${month} ${year}`;
}

/**
 * Computes goal progress (0-100).
 * Uses milestone completion percentage when milestones exist; otherwise clamps fallbackProgress.
 */
export function calculateGoalProgress(
  milestones: Pick<GoalMilestone, 'is_completed'>[],
  fallbackProgress: number,
): number {
  if (milestones.length > 0) {
    const completedCount = milestones.filter((item) => item.is_completed).length;
    return Math.round((completedCount / milestones.length) * 100);
  }

  if (!Number.isFinite(fallbackProgress)) {
    return 0;
  }

  return Math.max(0, Math.min(100, Math.round(fallbackProgress)));
}

/**
 * Returns encouraging, non-judgmental deadline label & tone using local calendar dates.
 */
export function getDeadlineMeta(
  targetDateString: string | null,
  status: GoalStatus,
  todayString: string = getLocalDateString(),
): DeadlineMeta {
  const formattedDate = formatLocalDateId(targetDateString);

  if (status === 'completed') {
    return {
      label: 'Selesai',
      tone: 'success',
      formattedDate,
      daysRemaining: 0,
    };
  }

  if (!targetDateString) {
    return {
      label: 'Tanpa tenggat',
      tone: 'muted',
      formattedDate: null,
      daysRemaining: null,
    };
  }

  const targetMs = parseLocalDate(targetDateString).getTime();
  const todayMs = parseLocalDate(todayString).getTime();
  const daysRemaining = Math.round((targetMs - todayMs) / MS_PER_DAY);

  if (daysRemaining === 0) {
    return {
      label: 'Hari ini',
      tone: 'warning',
      formattedDate,
      daysRemaining: 0,
    };
  }

  if (daysRemaining === 1) {
    return {
      label: 'Besok',
      tone: 'primary',
      formattedDate,
      daysRemaining: 1,
    };
  }

  if (daysRemaining > 1) {
    return {
      label: `Sisa ${daysRemaining} hari`,
      tone: 'primary',
      formattedDate,
      daysRemaining,
    };
  }

  return {
    label: `Lewat ${Math.abs(daysRemaining)} hari`,
    tone: 'warning',
    formattedDate,
    daysRemaining,
  };
}
