export { DeadlinePicker, type DeadlinePickerProps } from './components/DeadlinePicker';
export { GoalCard, type GoalCardProps } from './components/GoalCard';
export {
  addMilestone,
  buildGoalWithDetails,
  createGoal,
  deleteGoal,
  deleteMilestone,
  getAvailableHabitsForLinking,
  getGoalById,
  getGoalsWithDetails,
  linkHabitToGoal,
  mapGoalError,
  toggleMilestone,
  unlinkHabitFromGoal,
  updateGoal,
  updateGoalManualProgress,
} from './goalService';
export { useGoalDetail } from './hooks/use-goal-detail';
export { useGoals } from './hooks/use-goals';
export type {
  Goal,
  GoalInput,
  GoalMilestone,
  GoalStatus,
  GoalStatusTransitionResult,
  GoalWithDetails,
  LinkedHabitSummary,
} from './types';
export {
  calculateGoalProgress,
  formatLocalDateId,
  getDeadlineMeta,
  type DeadlineMeta,
  type DeadlineTone,
} from './utils/goalUtils';
