import { useCallback, useMemo, useRef, useState } from 'react';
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
  getHabitsWithCheckins,
  mapHabitError,
  toggleHabitCheckin,
} from '../habitService';
import type { HabitCheckin, HabitWithStats } from '../types';
import { getLocalDateString } from '../utils/streak';

function applyOptimisticCheckin(
  habit: HabitWithStats,
  userId: string,
  dateString: string,
  todayString: string,
): HabitWithStats {
  const exists = habit.checkinDates.includes(dateString);
  let nextCheckins: HabitCheckin[];

  if (exists) {
    nextCheckins = habit.checkins.filter((item) => item.checkin_date !== dateString);
  } else {
    const optimisticRow: HabitCheckin = {
      id: `optimistic-${habit.id}-${dateString}`,
      habit_id: habit.id,
      user_id: userId,
      checkin_date: dateString,
      note: null,
      created_at: new Date().toISOString(),
    };
    nextCheckins = [optimisticRow, ...habit.checkins];
  }

  return buildHabitWithStats(habit, nextCheckins, todayString);
}

export function useHabits() {
  const { user, applyLocalRewardsUpdate } = useAuth();
  const { notifyRewardFeedback } = useGamificationToast();
  const { triggerCelebration } = useCelebration();
  const userId = user?.id;

  const [habits, setHabits] = useState<HabitWithStats[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>({});

  const hasLoadedOnceRef = useRef(false);
  const togglingRef = useRef<Set<string>>(new Set());

  const fetchHabits = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!userId) {
        setHabits([]);
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      if (mode === 'initial') {
        setIsLoading(true);
      } else if (mode === 'refresh') {
        setIsRefreshing(true);
      }

      setError(null);

      try {
        const result = await getHabitsWithCheckins(userId);
        setHabits(result);
        hasLoadedOnceRef.current = true;
      } catch (err: unknown) {
        setError(mapHabitError(err));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [userId],
  );

  useFocusEffect(
    useCallback(() => {
      const mode = hasLoadedOnceRef.current ? 'silent' : 'initial';
      void fetchHabits(mode);
    }, [fetchHabits]),
  );

  const refresh = useCallback(async () => {
    await fetchHabits('refresh');
  }, [fetchHabits]);

  const retry = useCallback(async () => {
    await fetchHabits('initial');
  }, [fetchHabits]);

  const toggleCheckin = useCallback(
    async (habitId: string, dateString: string = getLocalDateString()) => {
      if (!userId || togglingRef.current.has(habitId)) {
        return null;
      }

      const targetIndex = habits.findIndex((item) => item.id === habitId);
      if (targetIndex === -1) {
        return null;
      }

      const previousHabit = habits[targetIndex];
      const todayString = getLocalDateString();

      togglingRef.current.add(habitId);
      setTogglingIds((prev) => ({ ...prev, [habitId]: true }));
      setActionError(null);

      // Optimistic UI update
      setHabits((prev) =>
        prev.map((item) =>
          item.id === habitId
            ? applyOptimisticCheckin(item, userId, dateString, todayString)
            : item,
        ),
      );

      try {
        const result = await toggleHabitCheckin(userId, habitId, dateString);

        // Compute next habits state synchronously for accurate streak & daily sweep check
        const nextHabitsSnapshot = habits.map((item) => {
          if (item.id !== habitId) {
            return item;
          }
          const withoutDate = previousHabit.checkins.filter(
            (c) => c.checkin_date !== dateString,
          );
          const updatedCheckins =
            result.checkedIn && result.checkin
              ? [result.checkin, ...withoutDate]
              : withoutDate;

          return buildHabitWithStats(item, updatedCheckins, todayString);
        });

        setHabits(nextHabitsSnapshot);

        const bestStreak = nextHabitsSnapshot.reduce(
          (max, item) => Math.max(max, item.currentStreak),
          0,
        );
        const scheduledToday = nextHabitsSnapshot.filter(
          (item) => item.isScheduledToday,
        );
        const allScheduledDoneToday =
          scheduledToday.length > 0 &&
          scheduledToday.every((item) => item.isCompletedToday);

        if (result.checkedIn) {
          void rewardHabitCheckin(userId, {
            habitId,
            habitTitle: previousHabit.title,
            dateString,
            allScheduledDoneToday,
            bestStreak,
          }).then((feedback) => notifyRewardFeedback(feedback));

          // Non-blocking Celebration triggers
          const updatedTargetHabit = nextHabitsSnapshot.find(
            (item) => item.id === habitId,
          );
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
            updatedTargetHabit &&
            updatedTargetHabit.currentStreak > previousHabit.currentStreak &&
            (STREAK_MILESTONES as readonly number[]).includes(
              updatedTargetHabit.currentStreak,
            )
          ) {
            void triggerCelebration(
              buildStreakMilestonePayload({
                habitId: updatedTargetHabit.id,
                habitTitle: updatedTargetHabit.title,
                streakDays: updatedTargetHabit.currentStreak,
                dateString,
              }),
            );
          }
        } else {
          void syncBestStreak(userId, bestStreak)
            .then(() => applyLocalRewardsUpdate({ current_streak: bestStreak }))
            .catch(() => {});
        }

        return result;
      } catch (err: unknown) {
        // Rollback optimistic update on failure
        setHabits((prev) =>
          prev.map((item) => (item.id === habitId ? previousHabit : item)),
        );
        setActionError(mapHabitError(err));
        return null;
      } finally {
        togglingRef.current.delete(habitId);
        setTogglingIds((prev) => {
          const next = { ...prev };
          delete next[habitId];
          return next;
        });
      }
    },
    [
      applyLocalRewardsUpdate,
      habits,
      notifyRewardFeedback,
      triggerCelebration,
      userId,
    ],
  );

  const summary = useMemo(() => {
    const scheduledTodayHabits = habits.filter((habit) => habit.isScheduledToday);
    const scheduledTodayCount = scheduledTodayHabits.length;
    const completedTodayCount = scheduledTodayHabits.filter(
      (habit) => habit.isCompletedToday,
    ).length;
    const todayProgressPercent =
      scheduledTodayCount > 0
        ? Math.round((completedTodayCount / scheduledTodayCount) * 100)
        : 0;

    return {
      scheduledTodayHabits,
      scheduledTodayCount,
      completedTodayCount,
      todayProgressPercent,
    };
  }, [habits]);

  return {
    habits,
    ...summary,
    isLoading,
    isRefreshing,
    error,
    actionError,
    togglingIds,
    refresh,
    retry,
    toggleCheckin,
    clearActionError: () => setActionError(null),
  };
}
