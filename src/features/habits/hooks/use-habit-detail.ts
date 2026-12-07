import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/features/auth';
import {
  buildDailyWinsPayload,
  buildStreakMilestonePayload,
  STREAK_MILESTONES,
  useCelebration,
} from '@/features/celebration';
import {
  rewardHabitCheckin,
  syncBestStreak,
  useGamificationToast,
} from '@/features/gamification';

import {
  buildHabitWithStats,
  deleteHabit,
  getHabitById,
  getHabitsWithCheckins,
  mapHabitError,
  toggleHabitCheckin,
} from '../habitService';
import type { HabitCheckin, HabitWithStats } from '../types';
import { getLocalDateString } from '../utils/streak';

export function useHabitDetail(habitId: string | undefined) {
  const { user, applyLocalRewardsUpdate } = useAuth();
  const { notifyRewardFeedback } = useGamificationToast();
  const { triggerCelebration } = useCelebration();
  const userId = user?.id;

  const [habit, setHabit] = useState<HabitWithStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const hasLoadedOnceRef = useRef(false);

  const fetchDetail = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!habitId) {
        setHabit(null);
        setIsLoading(false);
        setError('ID habit tidak ditemukan.');
        return;
      }

      if (mode === 'initial') {
        setIsLoading(true);
      } else if (mode === 'refresh') {
        setIsRefreshing(true);
      }

      setError(null);

      try {
        const result = await getHabitById(habitId);
        setHabit(result);
        hasLoadedOnceRef.current = true;
      } catch (err: unknown) {
        setError(mapHabitError(err));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [habitId],
  );

  useFocusEffect(
    useCallback(() => {
      const mode = hasLoadedOnceRef.current ? 'silent' : 'initial';
      void fetchDetail(mode);
    }, [fetchDetail]),
  );

  const refresh = useCallback(async () => {
    await fetchDetail('refresh');
  }, [fetchDetail]);

  const retry = useCallback(async () => {
    await fetchDetail('initial');
  }, [fetchDetail]);

  const toggleCheckin = useCallback(
    async (dateString: string = getLocalDateString()) => {
      if (!userId || !habit || isToggling) {
        return null;
      }

      const previousHabit = habit;
      const todayString = getLocalDateString();
      const exists = previousHabit.checkinDates.includes(dateString);

      setIsToggling(true);
      setActionError(null);

      // Optimistic update
      const optimisticCheckins: HabitCheckin[] = exists
        ? previousHabit.checkins.filter((item) => item.checkin_date !== dateString)
        : [
            {
              id: `optimistic-${previousHabit.id}-${dateString}`,
              habit_id: previousHabit.id,
              user_id: userId,
              checkin_date: dateString,
              note: null,
              created_at: new Date().toISOString(),
            },
            ...previousHabit.checkins,
          ];

      setHabit(buildHabitWithStats(previousHabit, optimisticCheckins, todayString));

      try {
        const result = await toggleHabitCheckin(userId, previousHabit.id, dateString);
        const withoutDate = previousHabit.checkins.filter(
          (item) => item.checkin_date !== dateString,
        );
        const finalCheckins =
          result.checkedIn && result.checkin
            ? [result.checkin, ...withoutDate]
            : withoutDate;

        const updatedDetail = buildHabitWithStats(
          previousHabit,
          finalCheckins,
          todayString,
        );
        setHabit(updatedDetail);

        // Non-blocking gamification sync across all user habits
        void (async () => {
          try {
            const allHabits = await getHabitsWithCheckins(userId);
            const bestStreak = allHabits.reduce(
              (max, item) => Math.max(max, item.currentStreak),
              updatedDetail.currentStreak,
            );
            const scheduledToday = allHabits.filter((item) => item.isScheduledToday);
            const allScheduledDoneToday =
              scheduledToday.length > 0 &&
              scheduledToday.every((item) => item.isCompletedToday);

            if (result.checkedIn) {
              const feedback = await rewardHabitCheckin(userId, {
                habitId: previousHabit.id,
                habitTitle: previousHabit.title,
                dateString,
                allScheduledDoneToday,
                bestStreak,
              });
              notifyRewardFeedback(feedback);

              if (allScheduledDoneToday) {
                void triggerCelebration(
                  buildDailyWinsPayload({
                    dateString,
                    completedCount: scheduledToday.length,
                    totalCount: scheduledToday.length,
                  }),
                );
              }
              if (
                updatedDetail.currentStreak > previousHabit.currentStreak &&
                (STREAK_MILESTONES as readonly number[]).includes(
                  updatedDetail.currentStreak,
                )
              ) {
                void triggerCelebration(
                  buildStreakMilestonePayload({
                    habitId: previousHabit.id,
                    habitTitle: previousHabit.title,
                    streakDays: updatedDetail.currentStreak,
                    dateString,
                  }),
                );
              }
            } else {
              await syncBestStreak(userId, bestStreak);
              applyLocalRewardsUpdate({ current_streak: bestStreak });
            }
          } catch {
            // Never fail primary check-in if gamification sync fails
          }
        })();

        return result;
      } catch (err: unknown) {
        setHabit(previousHabit);
        setActionError(mapHabitError(err));
        return null;
      } finally {
        setIsToggling(false);
      }
    },
    [
      applyLocalRewardsUpdate,
      habit,
      isToggling,
      notifyRewardFeedback,
      triggerCelebration,
      userId,
    ],
  );

  const removeHabit = useCallback(async (): Promise<boolean> => {
    if (!habitId || isDeleting) {
      return false;
    }

    setIsDeleting(true);
    setActionError(null);

    try {
      await deleteHabit(habitId);
      return true;
    } catch (err: unknown) {
      setActionError(mapHabitError(err));
      return false;
    } finally {
      setIsDeleting(false);
    }
  }, [habitId, isDeleting]);

  return {
    habit,
    isLoading,
    isRefreshing,
    isToggling,
    isDeleting,
    error,
    actionError,
    refresh,
    retry,
    toggleCheckin,
    removeHabit,
  };
}
