export { HabitCalendar, type HabitCalendarProps } from './components/HabitCalendar';
export { HabitCard, type HabitCardProps } from './components/HabitCard';
export { DAY_OPTIONS, HABIT_COLORS, MONTH_NAMES_ID } from './constants';
export {
  buildHabitWithStats,
  createHabit,
  deleteHabit,
  getHabitById,
  getHabitsWithCheckins,
  mapHabitError,
  toggleHabitCheckin,
  updateHabit,
} from './habitService';
export { useHabitDetail } from './hooks/use-habit-detail';
export { useHabits } from './hooks/use-habits';
export type {
  Habit,
  HabitCheckin,
  HabitFrequency,
  HabitInput,
  HabitWithStats,
  ToggleCheckinResult,
} from './types';
export {
  calculateCompletionRate,
  calculateCurrentStreak,
  calculateLongestStreak,
  formatHabitSchedule,
  getLocalDateString,
  isHabitScheduledOnDate,
  parseLocalDate,
  shiftLocalDate,
} from './utils/streak';
