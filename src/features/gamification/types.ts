import type { UserRewards } from '@/types';

export type RewardSourceType =
  | 'habit'
  | 'goal'
  | 'finance'
  | 'badge'
  | 'challenge';

export type BadgeCode =
  | 'first_habit_checkin'
  | 'streak_3_days'
  | 'streak_7_days'
  | 'daily_sweep'
  | 'first_goal_completed'
  | 'first_budget_set'
  | 'first_savings_completed'
  | 'level_3_reached';

export type BadgeIconName =
  | 'Sprout'
  | 'Flame'
  | 'Zap'
  | 'CheckCircle2'
  | 'Target'
  | 'Wallet'
  | 'PiggyBank'
  | 'Award';

export interface BadgeDefinition {
  code: BadgeCode;
  title: string;
  description: string;
  xpReward: number;
  icon: BadgeIconName;
}

export interface BadgeWithStatus extends BadgeDefinition {
  unlocked: boolean;
  unlockedAt: string | null;
}

export type WeeklyChallengeCode =
  | 'weekly_checkins_5'
  | 'weekly_finance_3_days'
  | 'weekly_milestone_1';

export interface WeeklyChallengeDefinition {
  code: WeeklyChallengeCode;
  title: string;
  description: string;
  target: number;
  xpReward: number;
}

export interface WeeklyChallengeProgress extends WeeklyChallengeDefinition {
  weekKey: string;
  current: number;
  completed: boolean;
  rewardClaimed: boolean;
}

export interface LevelProgress {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  xpToNextLevel: number;
  progressPercentage: number;
  levelTitle: string;
}

export interface GrantRewardResult {
  awarded: boolean;
  xp_awarded: number;
  total_xp: number;
  level: number;
  leveled_up: boolean;
}

export interface RewardEvent {
  id: string;
  user_id: string;
  event_key: string;
  source_type: string;
  xp_amount: number;
  title: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface UserBadge {
  id: string;
  user_id: string;
  badge_code: string;
  unlocked_at: string;
}

export interface GamificationOverview {
  rewards: UserRewards;
  levelProgress: LevelProgress;
  badges: BadgeWithStatus[];
  unlockedBadgesCount: number;
  challenges: WeeklyChallengeProgress[];
  weekKey: string;
  weekStartDate: string;
  weekEndDate: string;
  recentEvents: RewardEvent[];
}

export interface RewardFeedbackPayload {
  xpAwarded: number;
  title: string;
  newLevel?: number;
  leveledUp?: boolean;
  unlockedBadges?: BadgeDefinition[];
  latestRewards?: Partial<UserRewards>;
  unlockedBadgeCountDelta?: number;
}
