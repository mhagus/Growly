export type InsightPeriodType = 'weekly' | 'monthly';

export interface PeriodRange {
  periodType: InsightPeriodType;
  offset: number;
  startDate: string;
  endDate: string;
  effectiveEndDate: string;
  startIso: string;
  endIso: string;
  label: string;
  shortLabel: string;
  previousStartDate: string;
  previousEndDate: string;
  previousStartIso: string;
  previousEndIso: string;
  previousLabel: string;
}

export interface HabitChartBar {
  key: string;
  label: string;
  value: number;
  scheduledCount: number;
  percentage: number;
  isCurrent: boolean;
}

export interface HabitInsights {
  activeHabitsCount: number;
  totalCheckins: number;
  scheduledOpportunities: number;
  completionRate: number;
  previousCompletionRate: number;
  trendDelta: number;
  trendDirection: 'up' | 'down' | 'stable';
  bars: HabitChartBar[];
  bestDayLabel: string | null;
  bestDayCount: number;
  topHabit: {
    id: string;
    title: string;
    completedCount: number;
    rate: number;
  } | null;
}

export interface GoalHighlightItem {
  id: string;
  title: string;
  progressPercentage: number;
  targetDate: string | null;
  deadlineLabel: string;
  status: 'active' | 'completed';
}

export interface GoalInsights {
  activeCount: number;
  completedTotalCount: number;
  completedInPeriodCount: number;
  milestonesCompletedInPeriodCount: number;
  averageActiveProgress: number;
  highlights: GoalHighlightItem[];
}

export interface CategoryBreakdownItem {
  categoryId: string | null;
  name: string;
  color: string;
  amount: number;
  percentage: number;
}

export interface FinanceInsights {
  transactionCount: number;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  previousTotalExpense: number;
  expenseChangePercent: number | null;
  savingsRatePercent: number | null;
  activeSavingsGoalsCount: number;
  averageSavingsProgress: number;
  topExpenseCategories: CategoryBreakdownItem[];
}

export type ReflectiveInsightDomain = 'habit' | 'goal' | 'finance' | 'general';
export type ReflectiveInsightTone = 'positive' | 'neutral' | 'gentle';

export interface ReflectiveInsightItem {
  id: string;
  domain: ReflectiveInsightDomain;
  tone: ReflectiveInsightTone;
  title: string;
  message: string;
}

export interface InsightsSnapshot {
  period: PeriodRange;
  habits: HabitInsights;
  goals: GoalInsights;
  finance: FinanceInsights;
  reflectiveInsights: ReflectiveInsightItem[];
  hasAnyDataInPeriod: boolean;
}
