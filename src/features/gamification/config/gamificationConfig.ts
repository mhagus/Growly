import { getLocalDateString } from '@/features/habits/utils/streak';

import type {
  BadgeDefinition,
  LevelProgress,
  WeeklyChallengeDefinition,
} from '../types';

export const XP_PER_LEVEL = 100;

export const XP_AMOUNTS = {
  HABIT_CHECKIN: 10,
  DAILY_ALL_HABITS: 25,
  MILESTONE_COMPLETED: 15,
  GOAL_COMPLETED: 50,
  SAVINGS_COMPLETED: 50,
  FINANCE_LOGGED: 10,
} as const;

export const EVENT_KEYS = {
  habitCheckin: (habitId: string, dateString: string) =>
    `habit_checkin:${habitId}:${dateString}`,
  dailyAllHabits: (dateString: string) => `daily_all_habits:${dateString}`,
  milestoneCompleted: (milestoneId: string) =>
    `milestone_completed:${milestoneId}`,
  goalCompleted: (goalId: string) => `goal_completed:${goalId}`,
  savingsCompleted: (savingsGoalId: string) =>
    `savings_completed:${savingsGoalId}`,
  financeLogged: (dateString: string) => `finance_logged:${dateString}`,
  badge: (badgeCode: string) => `badge:${badgeCode}`,
  weeklyChallenge: (challengeCode: string, weekKey: string) =>
    `challenge:${challengeCode}:${weekKey}`,
} as const;

export function getLevelTitle(level: number): string {
  if (level >= 8) {
    return 'Master Growly';
  }
  if (level >= 5) {
    return 'Pembelajar';
  }
  if (level >= 3) {
    return 'Konsisten';
  }
  if (level >= 2) {
    return 'Penjelajah';
  }
  return 'Pemula';
}

/**
 * Synced with Supabase SQL RPC: 100 XP per level (level = Math.floor(xp / 100) + 1).
 */
export function getLevelProgress(xp: number): LevelProgress {
  const safeXp = Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0;
  const level = Math.floor(safeXp / XP_PER_LEVEL) + 1;
  const currentLevelXp = safeXp % XP_PER_LEVEL;
  const xpToNextLevel = XP_PER_LEVEL - currentLevelXp;
  const progressPercentage = Math.round((currentLevelXp / XP_PER_LEVEL) * 100);

  return {
    level,
    currentLevelXp,
    nextLevelXp: XP_PER_LEVEL,
    xpToNextLevel,
    progressPercentage,
    levelTitle: getLevelTitle(level),
  };
}

export const BADGE_CATALOG: readonly BadgeDefinition[] = [
  {
    code: 'first_habit_checkin',
    title: 'Langkah Pertama',
    description: 'Selesaikan check-in habit pertama',
    xpReward: 20,
    icon: 'Sprout',
  },
  {
    code: 'streak_3_days',
    title: 'Mulai Konsisten',
    description: 'Capai streak 3 hari pada habit mana saja',
    xpReward: 25,
    icon: 'Flame',
  },
  {
    code: 'streak_7_days',
    title: 'Seminggu Tangguh',
    description: 'Capai streak 7 hari pada habit mana saja',
    xpReward: 50,
    icon: 'Zap',
  },
  {
    code: 'daily_sweep',
    title: 'Hari Sempurna',
    description: 'Selesaikan semua habit terjadwal dalam 1 hari',
    xpReward: 25,
    icon: 'CheckCircle2',
  },
  {
    code: 'first_goal_completed',
    title: 'Penakluk Target',
    description: 'Selesaikan goal pertamamu',
    xpReward: 30,
    icon: 'Target',
  },
  {
    code: 'first_budget_set',
    title: 'Sadar Finansial',
    description: 'Atur budget bulanan pertamamu',
    xpReward: 20,
    icon: 'Wallet',
  },
  {
    code: 'first_savings_completed',
    title: 'Penabung Andal',
    description: 'Capai 1 target tabungan hingga penuh',
    xpReward: 40,
    icon: 'PiggyBank',
  },
  {
    code: 'level_3_reached',
    title: 'Terus Bertumbuh',
    description: 'Capai Level 3 di Growly',
    xpReward: 30,
    icon: 'Award',
  },
] as const;

export const WEEKLY_CHALLENGES: readonly WeeklyChallengeDefinition[] = [
  {
    code: 'weekly_checkins_5',
    title: '5 Check-in Habit',
    description: 'Selesaikan 5 check-in habit minggu ini',
    target: 5,
    xpReward: 30,
  },
  {
    code: 'weekly_finance_3_days',
    title: 'Catat Keuangan 3 Hari',
    description: 'Catat transaksi di 3 hari berbeda minggu ini',
    target: 3,
    xpReward: 25,
  },
  {
    code: 'weekly_milestone_1',
    title: '1 Langkah Target',
    description: 'Selesaikan minimal 1 milestone atau goal minggu ini',
    target: 1,
    xpReward: 30,
  },
] as const;

/**
 * Computes local Monday–Sunday week key ('YYYY-Www') and date boundaries without UTC drift.
 */
export function getLocalWeekInfo(date: Date = new Date()): {
  weekKey: string;
  startDate: string;
  endDate: string;
  startIso: string;
  endIso: string;
} {
  const localMidnight = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  const dayOfWeek = localMidnight.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(
    localMidnight.getFullYear(),
    localMidnight.getMonth(),
    localMidnight.getDate() + diffToMonday,
  );
  const sunday = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 6,
    23,
    59,
    59,
    999,
  );
  const thursday = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 3,
  );

  const isoYear = thursday.getFullYear();
  const jan4 = new Date(isoYear, 0, 4);
  const jan4IsoDay = jan4.getDay() === 0 ? 7 : jan4.getDay();
  const week1Monday = new Date(isoYear, 0, 4 - (jan4IsoDay - 1));

  const weekNum =
    Math.round((monday.getTime() - week1Monday.getTime()) / (7 * 86_400_000)) + 1;

  return {
    weekKey: `${isoYear}-W${String(weekNum).padStart(2, '0')}`,
    startDate: getLocalDateString(monday),
    endDate: getLocalDateString(sunday),
    startIso: monday.toISOString(),
    endIso: sunday.toISOString(),
  };
}
