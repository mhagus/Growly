import type { HabitFrequency } from '@/features/habits';

export type GoalStatus = 'active' | 'completed' | 'archived';

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  status: GoalStatus;
  progress_percentage: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GoalMilestone {
  id: string;
  goal_id: string;
  user_id: string;
  title: string;
  is_completed: boolean;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
}

export interface LinkedHabitSummary {
  id: string;
  title: string;
  color: string;
  frequency_type: HabitFrequency;
  target_days: number[];
}

export interface GoalWithDetails extends Goal {
  milestones: GoalMilestone[];
  completedMilestonesCount: number;
  totalMilestonesCount: number;
  linkedHabits: LinkedHabitSummary[];
  linkedHabitIds: string[];
}

export interface GoalInput {
  title: string;
  description?: string | null;
  target_date?: string | null;
  linked_habit_ids?: string[];
}

export interface GoalStatusTransitionResult {
  goal: Goal;
  justCompleted: boolean;
}
