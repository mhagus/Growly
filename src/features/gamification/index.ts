export {
  BADGE_CATALOG,
  EVENT_KEYS,
  getLevelProgress,
  getLevelTitle,
  getLocalWeekInfo,
  WEEKLY_CHALLENGES,
  XP_AMOUNTS,
  XP_PER_LEVEL,
} from './config/gamificationConfig';
export {
  GamificationToastProvider,
  useGamificationToast,
} from './gamification-toast-context';
export {
  computeWeeklyChallengesProgress,
  evaluateAndUnlockBadges,
  evaluateWeeklyChallenges,
  getGamificationOverview,
  grantXpEvent,
  mapGamificationError,
  mergeRewardFeedback,
  rewardBudgetCreated,
  rewardGoalCompleted,
  rewardHabitCheckin,
  rewardMilestoneCompleted,
  rewardSavingsCompleted,
  rewardTransactionLogged,
  syncBestStreak,
} from './gamificationService';
export { useGamificationOverview } from './hooks/use-gamification-overview';
export type {
  BadgeCode,
  BadgeDefinition,
  BadgeIconName,
  BadgeWithStatus,
  GamificationOverview,
  GrantRewardResult,
  LevelProgress,
  RewardEvent,
  RewardFeedbackPayload,
  RewardSourceType,
  UserBadge,
  WeeklyChallengeCode,
  WeeklyChallengeDefinition,
  WeeklyChallengeProgress,
} from './types';
