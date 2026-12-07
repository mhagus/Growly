import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/features/auth';

import { getGoalsWithDetails, mapGoalError } from '../goalService';
import type { GoalWithDetails } from '../types';

export function useGoals() {
  const { user } = useAuth();
  const userId = user?.id;

  const [goals, setGoals] = useState<GoalWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasLoadedOnceRef = useRef(false);

  const fetchGoals = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!userId) {
        setGoals([]);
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
        const result = await getGoalsWithDetails(userId);
        setGoals(result);
        hasLoadedOnceRef.current = true;
      } catch (err: unknown) {
        setError(mapGoalError(err));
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
      void fetchGoals(mode);
    }, [fetchGoals]),
  );

  const refresh = useCallback(async () => {
    await fetchGoals('refresh');
  }, [fetchGoals]);

  const retry = useCallback(async () => {
    await fetchGoals('initial');
  }, [fetchGoals]);

  const summary = useMemo(() => {
    const activeGoals = goals.filter((goal) => goal.status === 'active');
    const completedGoals = goals.filter((goal) => goal.status === 'completed');
    const activeCount = activeGoals.length;
    const completedCount = completedGoals.length;
    const averageProgress =
      goals.length > 0
        ? Math.round(
            goals.reduce((sum, goal) => sum + goal.progress_percentage, 0) / goals.length,
          )
        : 0;

    return {
      activeGoals,
      completedGoals,
      activeCount,
      completedCount,
      averageProgress,
    };
  }, [goals]);

  return {
    goals,
    ...summary,
    isLoading,
    isRefreshing,
    error,
    refresh,
    retry,
  };
}
