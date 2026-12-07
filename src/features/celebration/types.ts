export type CelebrationType =
  | 'daily_wins'
  | 'streak_milestone'
  | 'goal_completed'
  | 'financial_achievement';

export type CelebrationTemplateId = 'minimal' | 'premium_dark' | 'soft';

export type FinancialPrivacyMode =
  | 'percentage_only'
  | 'hidden'
  | 'show_amount';

export interface CelebrationPayload {
  celebrationKey: string;
  type: CelebrationType;
  title: string;
  subtitle?: string;
  metricValue: string;
  metricLabel?: string;
  achievedAt: string; // YYYY-MM-DD local date
  financialCurrentAmount?: number;
  financialTargetAmount?: number;
  financialPercentage?: number;
  durationDays?: number | null;
  completedCount?: number;
  totalCount?: number;
  streakDays?: number;
}

export interface CelebrationCardOptions {
  templateId: CelebrationTemplateId;
  showUserName: boolean;
  customUserName: string;
  showDate: boolean;
  reflectionNote: string;
  financialPrivacyMode: FinancialPrivacyMode;
}

export const STREAK_MILESTONES = [7, 30, 100] as const;

export const CELEBRATION_TEMPLATES: readonly {
  id: CelebrationTemplateId;
  label: string;
}[] = [
  { id: 'minimal', label: 'Minimal' },
  { id: 'premium_dark', label: 'Premium Dark' },
  { id: 'soft', label: 'Soft' },
] as const;

export const REFLECTION_PRESETS: readonly string[] = [
  'Langkah kecil setiap hari membawa perubahan besar.',
  'Konsisten hari ini, bangga di masa depan.',
  'Bertumbuh dengan ritme yang tenang dan terarah.',
] as const;
