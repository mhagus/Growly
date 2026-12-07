/**
 * Shared TypeScript type definitions for Growly.
 * Add database types, feature-specific interfaces, and common utility types here.
 */

/** Generic async state used by all features */
export type AsyncState<T> = {
  data: T | null;
  isLoading: boolean;
  error: string | null;
};

/** User profile stored in public.profiles */
export interface Profile {
  id: string;
  full_name: string | null;
  avatar_url?: string | null;
  created_at?: string;
  updated_at?: string;
}

/** Gamification rewards stored in public.user_rewards */
export interface UserRewards {
  id?: string;
  user_id: string;
  xp: number;
  level: number;
  current_streak: number;
  updated_at?: string;
}
