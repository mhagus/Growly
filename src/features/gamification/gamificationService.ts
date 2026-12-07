import { mapAuthError, parseUserRewardsRow } from '@/features/auth/auth-helpers';
import { supabase } from '@/lib/supabase';
import type { UserRewards } from '@/types';

import {
  BADGE_CATALOG,
  EVENT_KEYS,
  getLevelProgress,
  getLocalWeekInfo,
  WEEKLY_CHALLENGES,
  XP_AMOUNTS,
} from './config/gamificationConfig';
import type {
  BadgeCode,
  BadgeDefinition,
  BadgeWithStatus,
  GamificationOverview,
  GrantRewardResult,
  RewardEvent,
  RewardFeedbackPayload,
  RewardSourceType,
  UserBadge,
  WeeklyChallengeProgress,
} from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readNum(raw: Record<string, unknown>, key: string, fallback = 0): number {
  const val = raw[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function parseGrantRewardResult(raw: unknown): GrantRewardResult {
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (!isRecord(row)) {
    return {
      awarded: false,
      xp_awarded: 0,
      total_xp: 0,
      level: 1,
      leveled_up: false,
    };
  }

  return {
    awarded: Boolean(row.awarded),
    xp_awarded: readNum(row, 'xp_awarded', 0),
    total_xp: readNum(row, 'total_xp', 0),
    level: readNum(row, 'level', 1),
    leveled_up: Boolean(row.leveled_up),
  };
}

function parseRewardEventRow(raw: unknown): RewardEvent {
  if (!isRecord(raw)) {
    throw new Error('Data reward event tidak valid.');
  }

  return {
    id: String(raw.id ?? ''),
    user_id: String(raw.user_id ?? ''),
    event_key: String(raw.event_key ?? ''),
    source_type: String(raw.source_type ?? ''),
    xp_amount: readNum(raw, 'xp_amount', 0),
    title: String(raw.title ?? ''),
    metadata: isRecord(raw.metadata) ? raw.metadata : null,
    created_at: String(raw.created_at ?? ''),
  };
}

function parseUserBadgeRow(raw: unknown): UserBadge {
  if (!isRecord(raw)) {
    throw new Error('Data badge tidak valid.');
  }

  return {
    id: String(raw.id ?? ''),
    user_id: String(raw.user_id ?? ''),
    badge_code: String(raw.badge_code ?? ''),
    unlocked_at: String(raw.unlocked_at ?? ''),
  };
}

export function mapGamificationError(error: unknown): string {
  return mapAuthError(error);
}

export interface GrantXpEventParams {
  eventKey: string;
  sourceType: RewardSourceType;
  xpAmount: number;
  title: string;
  metadata?: Record<string, unknown>;
}

/**
 * Calls idempotent Supabase RPC `grant_reward_event`.
 */
export async function grantXpEvent({
  eventKey,
  sourceType,
  xpAmount,
  title,
  metadata = {},
}: GrantXpEventParams): Promise<GrantRewardResult> {
  const { data, error } = await supabase.rpc('grant_reward_event', {
    p_event_key: eventKey,
    p_source_type: sourceType,
    p_xp_amount: xpAmount,
    p_title: title,
    p_metadata: metadata,
  });

  if (error) {
    throw new Error(mapGamificationError(error));
  }

  return parseGrantRewardResult(data);
}

/**
 * Updates `user_rewards.current_streak` safely so Dashboard and Profile show current active streak.
 */
export async function syncBestStreak(
  userId: string,
  streakValue: number,
): Promise<number> {
  const safeStreak = Math.max(0, Math.floor(streakValue));
  const nowIso = new Date().toISOString();

  const { data: updated, error: updateError } = await supabase
    .from('user_rewards')
    .update({
      current_streak: safeStreak,
      updated_at: nowIso,
    })
    .eq('user_id', userId)
    .select('current_streak')
    .maybeSingle();

  if (updateError) {
    throw new Error(mapGamificationError(updateError));
  }

  if (updated) {
    return safeStreak;
  }

  const { error: upsertError } = await supabase.from('user_rewards').upsert(
    {
      user_id: userId,
      xp: 0,
      level: 1,
      current_streak: safeStreak,
      updated_at: nowIso,
    },
    { onConflict: 'user_id' },
  );

  if (upsertError) {
    throw new Error(mapGamificationError(upsertError));
  }

  return safeStreak;
}

async function hasAnyRow(
  table: string,
  userId: string,
  extraFilter?: { column: string; value: string; operator?: 'eq' | 'like' },
): Promise<boolean> {
  let query = supabase.from(table).select('id').eq('user_id', userId).limit(1);

  if (extraFilter) {
    if (extraFilter.operator === 'like') {
      query = query.like(extraFilter.column, extraFilter.value);
    } else {
      query = query.eq(extraFilter.column, extraFilter.value);
    }
  }

  const { data, error } = await query;
  if (error) {
    return false;
  }
  return Array.isArray(data) && data.length > 0;
}

async function unlockBadgeAndGrantXp(
  userId: string,
  badge: BadgeDefinition,
): Promise<GrantRewardResult | null> {
  const { error: insertError } = await supabase.from('user_badges').upsert(
    {
      user_id: userId,
      badge_code: badge.code,
    },
    { onConflict: 'user_id,badge_code', ignoreDuplicates: true },
  );

  if (insertError && insertError.code !== '23505') {
    throw new Error(mapGamificationError(insertError));
  }

  return grantXpEvent({
    eventKey: EVENT_KEYS.badge(badge.code),
    sourceType: 'badge',
    xpAmount: badge.xpReward,
    title: `Badge: ${badge.title}`,
    metadata: { badge_code: badge.code },
  });
}

export interface BadgeEvaluationResult {
  unlockedBadges: BadgeDefinition[];
  xpAwarded: number;
  latestTotalXp?: number;
  latestLevel?: number;
  leveledUp: boolean;
}

/**
 * Evaluates user's real progress against locked badges and unlocks qualified ones idempotently.
 */
export async function evaluateAndUnlockBadges(
  userId: string,
  context?: {
    bestStreak?: number;
    allHabitsCompletedToday?: boolean;
  },
): Promise<BadgeEvaluationResult> {
  const [badgesRes, rewardsRes] = await Promise.all([
    supabase.from('user_badges').select('badge_code').eq('user_id', userId),
    supabase.from('user_rewards').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  if (badgesRes.error) {
    throw new Error(mapGamificationError(badgesRes.error));
  }

  const unlockedSet = new Set<string>(
    (badgesRes.data ?? [])
      .map((row) => (isRecord(row) ? String(row.badge_code ?? '') : ''))
      .filter(Boolean),
  );

  const currentRewards = parseUserRewardsRow(rewardsRes.data, userId);
  const bestStreak = Math.max(
    currentRewards.current_streak,
    context?.bestStreak ?? 0,
  );

  const needsCheck = (code: BadgeCode) => !unlockedSet.has(code);

  const [
    hasCheckin,
    hasDailySweepEvent,
    hasCompletedGoal,
    hasBudget,
    hasCompletedSavings,
  ] = await Promise.all([
    needsCheck('first_habit_checkin')
      ? hasAnyRow('habit_checkins', userId)
      : Promise.resolve(false),
    needsCheck('daily_sweep') && !context?.allHabitsCompletedToday
      ? hasAnyRow('reward_events', userId, {
          column: 'event_key',
          value: 'daily_all_habits:%',
          operator: 'like',
        })
      : Promise.resolve(Boolean(context?.allHabitsCompletedToday)),
    needsCheck('first_goal_completed')
      ? hasAnyRow('goals', userId, { column: 'status', value: 'completed' })
      : Promise.resolve(false),
    needsCheck('first_budget_set')
      ? hasAnyRow('budgets', userId)
      : Promise.resolve(false),
    needsCheck('first_savings_completed')
      ? hasAnyRow('savings_goals', userId, {
          column: 'status',
          value: 'completed',
        })
      : Promise.resolve(false),
  ]);

  const qualifiedMap: Record<BadgeCode, boolean> = {
    first_habit_checkin: hasCheckin,
    streak_3_days: bestStreak >= 3,
    streak_7_days: bestStreak >= 7,
    daily_sweep: Boolean(context?.allHabitsCompletedToday) || hasDailySweepEvent,
    first_goal_completed: hasCompletedGoal,
    first_budget_set: hasBudget,
    first_savings_completed: hasCompletedSavings,
    level_3_reached: currentRewards.level >= 3,
  };

  const newlyUnlocked: BadgeDefinition[] = [];
  let xpAwarded = 0;
  let latestTotalXp: number | undefined;
  let latestLevel = currentRewards.level;
  let leveledUp = false;

  for (const badge of BADGE_CATALOG) {
    if (!needsCheck(badge.code) || !qualifiedMap[badge.code]) {
      continue;
    }

    const grant = await unlockBadgeAndGrantXp(userId, badge);
    if (grant?.awarded) {
      newlyUnlocked.push(badge);
      unlockedSet.add(badge.code);
      xpAwarded += grant.xp_awarded;
      latestTotalXp = grant.total_xp;
      latestLevel = grant.level;
      if (grant.leveled_up) {
        leveledUp = true;
      }
    }
  }

  // Re-check level_3_reached if newly granted badge XP bumped user to Level 3+
  const level3Badge = BADGE_CATALOG.find((b) => b.code === 'level_3_reached');
  if (level3Badge && !unlockedSet.has('level_3_reached') && latestLevel >= 3) {
    const grant = await unlockBadgeAndGrantXp(userId, level3Badge);
    if (grant?.awarded) {
      newlyUnlocked.push(level3Badge);
      xpAwarded += grant.xp_awarded;
      latestTotalXp = grant.total_xp;
      latestLevel = grant.level;
      if (grant.leveled_up) {
        leveledUp = true;
      }
    }
  }

  return {
    unlockedBadges: newlyUnlocked,
    xpAwarded,
    latestTotalXp,
    latestLevel: latestTotalXp !== undefined ? latestLevel : undefined,
    leveledUp,
  };
}

/**
 * Computes live progress for all 3 weekly challenges during the current local week.
 */
export async function computeWeeklyChallengesProgress(userId: string): Promise<{
  weekKey: string;
  startDate: string;
  endDate: string;
  challenges: WeeklyChallengeProgress[];
}> {
  const { weekKey, startDate, endDate, startIso, endIso } = getLocalWeekInfo();
  const expectedEventKeys = WEEKLY_CHALLENGES.map((ch) =>
    EVENT_KEYS.weeklyChallenge(ch.code, weekKey),
  );

  const [checkinsRes, txRes, milestonesRes, goalsRes, eventsRes] =
    await Promise.all([
      supabase
        .from('habit_checkins')
        .select('id')
        .eq('user_id', userId)
        .gte('checkin_date', startDate)
        .lte('checkin_date', endDate),
      supabase
        .from('transactions')
        .select('transaction_date')
        .eq('user_id', userId)
        .gte('transaction_date', startDate)
        .lte('transaction_date', endDate),
      supabase
        .from('goal_milestones')
        .select('id')
        .eq('user_id', userId)
        .eq('is_completed', true)
        .gte('completed_at', startIso)
        .lte('completed_at', endIso),
      supabase
        .from('goals')
        .select('id')
        .eq('user_id', userId)
        .eq('status', 'completed')
        .gte('completed_at', startIso)
        .lte('completed_at', endIso),
      supabase
        .from('reward_events')
        .select('event_key')
        .eq('user_id', userId)
        .in('event_key', expectedEventKeys),
    ]);

  const checkinsCount = (checkinsRes.data ?? []).length;

  const uniqueFinanceDays = new Set<string>();
  for (const row of txRes.data ?? []) {
    if (isRecord(row) && typeof row.transaction_date === 'string') {
      uniqueFinanceDays.add(row.transaction_date);
    }
  }

  const milestonesAndGoalsCount =
    (milestonesRes.data ?? []).length + (goalsRes.data ?? []).length;

  const claimedKeys = new Set<string>(
    (eventsRes.data ?? [])
      .map((row) => (isRecord(row) ? String(row.event_key ?? '') : ''))
      .filter(Boolean),
  );

  const progressMap: Record<
    (typeof WEEKLY_CHALLENGES)[number]['code'],
    number
  > = {
    weekly_checkins_5: checkinsCount,
    weekly_finance_3_days: uniqueFinanceDays.size,
    weekly_milestone_1: milestonesAndGoalsCount,
  };

  const challenges: WeeklyChallengeProgress[] = WEEKLY_CHALLENGES.map((def) => {
    const current = Math.min(def.target, progressMap[def.code]);
    const key = EVENT_KEYS.weeklyChallenge(def.code, weekKey);
    const rewardClaimed = claimedKeys.has(key);

    return {
      ...def,
      weekKey,
      current,
      completed: current >= def.target || rewardClaimed,
      rewardClaimed,
    };
  });

  return {
    weekKey,
    startDate,
    endDate,
    challenges,
  };
}

export interface ChallengeEvaluationResult {
  challenges: WeeklyChallengeProgress[];
  weekKey: string;
  startDate: string;
  endDate: string;
  xpAwarded: number;
  latestTotalXp?: number;
  latestLevel?: number;
  leveledUp: boolean;
  newlyCompletedTitles: string[];
}

/**
 * Evaluates weekly challenges and automatically grants idempotent XP for newly completed ones.
 */
export async function evaluateWeeklyChallenges(
  userId: string,
): Promise<ChallengeEvaluationResult> {
  const progressData = await computeWeeklyChallengesProgress(userId);
  let xpAwarded = 0;
  let latestTotalXp: number | undefined;
  let latestLevel: number | undefined;
  let leveledUp = false;
  const newlyCompletedTitles: string[] = [];

  const updatedChallenges = await Promise.all(
    progressData.challenges.map(async (challenge) => {
      if (challenge.current >= challenge.target && !challenge.rewardClaimed) {
        const grant = await grantXpEvent({
          eventKey: EVENT_KEYS.weeklyChallenge(
            challenge.code,
            progressData.weekKey,
          ),
          sourceType: 'challenge',
          xpAmount: challenge.xpReward,
          title: `Challenge: ${challenge.title}`,
          metadata: {
            challenge_code: challenge.code,
            week_key: progressData.weekKey,
          },
        });

        if (grant.awarded) {
          xpAwarded += grant.xp_awarded;
          latestTotalXp = grant.total_xp;
          latestLevel = grant.level;
          if (grant.leveled_up) {
            leveledUp = true;
          }
          newlyCompletedTitles.push(challenge.title);
        }

        return {
          ...challenge,
          completed: true,
          rewardClaimed: true,
        };
      }

      return challenge;
    }),
  );

  return {
    challenges: updatedChallenges,
    weekKey: progressData.weekKey,
    startDate: progressData.startDate,
    endDate: progressData.endDate,
    xpAwarded,
    latestTotalXp,
    latestLevel,
    leveledUp,
    newlyCompletedTitles,
  };
}

/**
 * Fetches full Gamification Overview for `/rewards`.
 */
export async function getGamificationOverview(
  userId: string,
): Promise<GamificationOverview> {
  // Reconcile any newly completed challenges/badges cleanly (idempotent)
  await evaluateWeeklyChallenges(userId);
  await evaluateAndUnlockBadges(userId);

  const [rewardsRes, badgesRes, eventsRes, challengeData] = await Promise.all([
    supabase
      .from('user_rewards')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('user_badges')
      .select('*')
      .eq('user_id', userId)
      .order('unlocked_at', { ascending: false }),
    supabase
      .from('reward_events')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20),
    computeWeeklyChallengesProgress(userId),
  ]);

  if (rewardsRes.error) {
    throw new Error(mapGamificationError(rewardsRes.error));
  }
  if (badgesRes.error) {
    throw new Error(mapGamificationError(badgesRes.error));
  }
  if (eventsRes.error) {
    throw new Error(mapGamificationError(eventsRes.error));
  }

  const rewards: UserRewards = parseUserRewardsRow(rewardsRes.data, userId);
  const levelProgress = getLevelProgress(rewards.xp);

  const unlockedMap = new Map<string, string>();
  for (const row of (badgesRes.data ?? []).map(parseUserBadgeRow)) {
    unlockedMap.set(row.badge_code, row.unlocked_at);
  }

  const badges: BadgeWithStatus[] = BADGE_CATALOG.map((def) => {
    const unlockedAt = unlockedMap.get(def.code) ?? null;
    return {
      ...def,
      unlocked: unlockedAt !== null,
      unlockedAt,
    };
  });

  return {
    rewards,
    levelProgress,
    badges,
    unlockedBadgesCount: badges.filter((b) => b.unlocked).length,
    challenges: challengeData.challenges,
    weekKey: challengeData.weekKey,
    weekStartDate: challengeData.startDate,
    weekEndDate: challengeData.endDate,
    recentEvents: (eventsRes.data ?? []).map(parseRewardEventRow),
  };
}

// ---------------------------------------------------------------------------
// Non-Blocking Feature Reward Orchestrators
// ---------------------------------------------------------------------------

async function finalizeRewardPipeline(
  userId: string,
  primaryGrants: { grant: GrantRewardResult; label: string }[],
  context?: {
    bestStreak?: number;
    allHabitsCompletedToday?: boolean;
  },
): Promise<RewardFeedbackPayload | null> {
  let totalXpAwarded = 0;
  let latestTotalXp: number | undefined;
  let latestLevel: number | undefined;
  let leveledUp = false;
  const awardedLabels: string[] = [];

  for (const item of primaryGrants) {
    if (item.grant.awarded) {
      totalXpAwarded += item.grant.xp_awarded;
      latestTotalXp = item.grant.total_xp;
      latestLevel = item.grant.level;
      if (item.grant.leveled_up) {
        leveledUp = true;
      }
      awardedLabels.push(item.label);
    }
  }

  const [challengeResult, badgeResult] = await Promise.all([
    evaluateWeeklyChallenges(userId),
    evaluateAndUnlockBadges(userId, context),
  ]);

  if (challengeResult.xpAwarded > 0) {
    totalXpAwarded += challengeResult.xpAwarded;
    latestTotalXp = challengeResult.latestTotalXp ?? latestTotalXp;
    latestLevel = challengeResult.latestLevel ?? latestLevel;
    if (challengeResult.leveledUp) {
      leveledUp = true;
    }
    if (challengeResult.newlyCompletedTitles.length > 0) {
      awardedLabels.push(`Challenge: ${challengeResult.newlyCompletedTitles[0]}`);
    }
  }

  if (badgeResult.xpAwarded > 0) {
    totalXpAwarded += badgeResult.xpAwarded;
    latestTotalXp = badgeResult.latestTotalXp ?? latestTotalXp;
    latestLevel = badgeResult.latestLevel ?? latestLevel;
    if (badgeResult.leveledUp) {
      leveledUp = true;
    }
  }

  if (totalXpAwarded <= 0 && badgeResult.unlockedBadges.length === 0) {
    return null;
  }

  const latestRewardsPatch: Partial<UserRewards> | undefined =
    latestTotalXp !== undefined || context?.bestStreak !== undefined
      ? {
          ...(latestTotalXp !== undefined ? { xp: latestTotalXp } : {}),
          ...(latestLevel !== undefined ? { level: latestLevel } : {}),
          ...(context?.bestStreak !== undefined
            ? { current_streak: context.bestStreak }
            : {}),
        }
      : undefined;

  return {
    xpAwarded: totalXpAwarded,
    title: awardedLabels[0] ?? 'Progres tercatat!',
    newLevel: latestLevel,
    leveledUp,
    unlockedBadges: badgeResult.unlockedBadges,
    latestRewards: latestRewardsPatch,
    unlockedBadgeCountDelta: badgeResult.unlockedBadges.length,
  };
}

export function mergeRewardFeedback(
  first: RewardFeedbackPayload | null,
  second: RewardFeedbackPayload | null,
): RewardFeedbackPayload | null {
  if (!first) {
    return second;
  }
  if (!second) {
    return first;
  }

  return {
    xpAwarded: first.xpAwarded + second.xpAwarded,
    title: second.title || first.title,
    newLevel: second.newLevel ?? first.newLevel,
    leveledUp: Boolean(first.leveledUp || second.leveledUp),
    unlockedBadges: [
      ...(first.unlockedBadges ?? []),
      ...(second.unlockedBadges ?? []),
    ],
    latestRewards: {
      ...(first.latestRewards ?? {}),
      ...(second.latestRewards ?? {}),
    },
    unlockedBadgeCountDelta:
      (first.unlockedBadgeCountDelta ?? 0) + (second.unlockedBadgeCountDelta ?? 0),
  };
}

export async function rewardHabitCheckin(
  userId: string,
  params: {
    habitId: string;
    habitTitle: string;
    dateString: string;
    allScheduledDoneToday: boolean;
    bestStreak: number;
  },
): Promise<RewardFeedbackPayload | null> {
  try {
    await syncBestStreak(userId, params.bestStreak);

    const primaryGrants: { grant: GrantRewardResult; label: string }[] = [];

    const checkinGrant = await grantXpEvent({
      eventKey: EVENT_KEYS.habitCheckin(params.habitId, params.dateString),
      sourceType: 'habit',
      xpAmount: XP_AMOUNTS.HABIT_CHECKIN,
      title: `Check-in: ${params.habitTitle}`,
      metadata: {
        habit_id: params.habitId,
        date: params.dateString,
      },
    });
    primaryGrants.push({ grant: checkinGrant, label: 'Habit selesai' });

    if (params.allScheduledDoneToday) {
      const sweepGrant = await grantXpEvent({
        eventKey: EVENT_KEYS.dailyAllHabits(params.dateString),
        sourceType: 'habit',
        xpAmount: XP_AMOUNTS.DAILY_ALL_HABITS,
        title: 'Semua habit hari ini selesai',
        metadata: { date: params.dateString },
      });
      primaryGrants.push({
        grant: sweepGrant,
        label: 'Semua habit hari ini selesai!',
      });
    }

    return await finalizeRewardPipeline(userId, primaryGrants, {
      bestStreak: params.bestStreak,
      allHabitsCompletedToday: params.allScheduledDoneToday,
    });
  } catch (err: unknown) {
    if (__DEV__) {
      console.warn('[Gamification] rewardHabitCheckin skipped:', err);
    }
    return null;
  }
}

export async function rewardMilestoneCompleted(
  userId: string,
  params: {
    milestoneId: string;
    milestoneTitle: string;
  },
): Promise<RewardFeedbackPayload | null> {
  try {
    const grant = await grantXpEvent({
      eventKey: EVENT_KEYS.milestoneCompleted(params.milestoneId),
      sourceType: 'goal',
      xpAmount: XP_AMOUNTS.MILESTONE_COMPLETED,
      title: `Milestone: ${params.milestoneTitle}`,
      metadata: { milestone_id: params.milestoneId },
    });

    return await finalizeRewardPipeline(userId, [
      { grant, label: 'Milestone selesai' },
    ]);
  } catch (err: unknown) {
    if (__DEV__) {
      console.warn('[Gamification] rewardMilestoneCompleted skipped:', err);
    }
    return null;
  }
}

export async function rewardGoalCompleted(
  userId: string,
  params: {
    goalId: string;
    goalTitle: string;
  },
): Promise<RewardFeedbackPayload | null> {
  try {
    const grant = await grantXpEvent({
      eventKey: EVENT_KEYS.goalCompleted(params.goalId),
      sourceType: 'goal',
      xpAmount: XP_AMOUNTS.GOAL_COMPLETED,
      title: `Goal Tercapai: ${params.goalTitle}`,
      metadata: { goal_id: params.goalId },
    });

    return await finalizeRewardPipeline(userId, [
      { grant, label: 'Goal tercapai!' },
    ]);
  } catch (err: unknown) {
    if (__DEV__) {
      console.warn('[Gamification] rewardGoalCompleted skipped:', err);
    }
    return null;
  }
}

export async function rewardTransactionLogged(
  userId: string,
  params: {
    dateString: string;
  },
): Promise<RewardFeedbackPayload | null> {
  try {
    const grant = await grantXpEvent({
      eventKey: EVENT_KEYS.financeLogged(params.dateString),
      sourceType: 'finance',
      xpAmount: XP_AMOUNTS.FINANCE_LOGGED,
      title: 'Catat transaksi keuangan harian',
      metadata: { date: params.dateString },
    });

    return await finalizeRewardPipeline(userId, [
      { grant, label: 'Catatan keuangan harian' },
    ]);
  } catch (err: unknown) {
    if (__DEV__) {
      console.warn('[Gamification] rewardTransactionLogged skipped:', err);
    }
    return null;
  }
}

export async function rewardBudgetCreated(
  userId: string,
): Promise<RewardFeedbackPayload | null> {
  try {
    return await finalizeRewardPipeline(userId, []);
  } catch (err: unknown) {
    if (__DEV__) {
      console.warn('[Gamification] rewardBudgetCreated skipped:', err);
    }
    return null;
  }
}

export async function rewardSavingsCompleted(
  userId: string,
  params: {
    savingsGoalId: string;
    title: string;
  },
): Promise<RewardFeedbackPayload | null> {
  try {
    const grant = await grantXpEvent({
      eventKey: EVENT_KEYS.savingsCompleted(params.savingsGoalId),
      sourceType: 'finance',
      xpAmount: XP_AMOUNTS.SAVINGS_COMPLETED,
      title: `Tabungan Tercapai: ${params.title}`,
      metadata: { savings_goal_id: params.savingsGoalId },
    });

    return await finalizeRewardPipeline(userId, [
      { grant, label: 'Target tabungan tercapai!' },
    ]);
  } catch (err: unknown) {
    if (__DEV__) {
      console.warn('[Gamification] rewardSavingsCompleted skipped:', err);
    }
    return null;
  }
}
