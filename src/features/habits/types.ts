export type HabitFrequency = 'daily' | 'weekly';

export interface Habit {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  frequency_type: HabitFrequency;
  target_days: number[];
  color: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface HabitCheckin {
  id: string;
  habit_id: string;
  user_id: string;
  checkin_date: string;
  note: string | null;
  created_at: string;
}

export interface HabitInput {
  title: string;
  description?: string | null;
  frequency_type: HabitFrequency;
  target_days: number[];
  color: string;
}

export interface HabitWithStats extends Habit {
  checkins: HabitCheckin[];
  checkinDates: string[];
  isScheduledToday: boolean;
  isCompletedToday: boolean;
  currentStreak: number;
  longestStreak: number;
  totalCheckins: number;
  completionRate30d: number;
}

export interface ToggleCheckinResult {
  checkedIn: boolean;
  checkin: HabitCheckin | null;
  dateString: string;
}
