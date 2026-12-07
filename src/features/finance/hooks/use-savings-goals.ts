import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/features/auth';
import {
  buildFinancialAchievementPayload,
  useCelebration,
} from '@/features/celebration';
import {
  rewardSavingsCompleted,
  useGamificationToast,
} from '@/features/gamification';

import {
  addSavingsContribution,
  buildSavingsGoalWithProgress,
  getSavingsGoals,
  mapFinanceError,
} from '../financeService';
import type {
  SavingsGoalTransitionResult,
  SavingsGoalWithProgress,
} from '../types';

export function useSavingsGoals() {
  const { user } = useAuth();
  const { notifyRewardFeedback } = useGamificationToast();
  const { triggerCelebration } = useCelebration();
  const userId = user?.id;

  const [savingsGoals, setSavingsGoals] = useState<SavingsGoalWithProgress[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [contributingIds, setContributingIds] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const hasLoadedOnceRef = useRef(false);

  const fetchSavings = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!userId) {
        setSavingsGoals([]);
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
        const result = await getSavingsGoals(userId);
        setSavingsGoals(result);
        hasLoadedOnceRef.current = true;
      } catch (err: unknown) {
        setError(mapFinanceError(err));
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
      void fetchSavings(mode);
    }, [fetchSavings]),
  );

  const refresh = useCallback(async () => {
    await fetchSavings('refresh');
  }, [fetchSavings]);

  const retry = useCallback(async () => {
    await fetchSavings('initial');
  }, [fetchSavings]);

  const contribute = useCallback(
    async (
      goalId: string,
      deltaAmount: number,
    ): Promise<SavingsGoalTransitionResult | null> => {
      if (contributingIds[goalId]) {
        return null;
      }

      setContributingIds((prev) => ({ ...prev, [goalId]: true }));
      setActionError(null);

      try {
        const transition = await addSavingsContribution(goalId, deltaAmount);
        setSavingsGoals((prev) =>
          prev.map((item) =>
            item.id === goalId
              ? buildSavingsGoalWithProgress(transition.goal)
              : item,
          ),
        );

        if (transition.justCompleted && userId) {
          void rewardSavingsCompleted(userId, {
            savingsGoalId: transition.goal.id,
            title: transition.goal.title,
          }).then((feedback) => notifyRewardFeedback(feedback));

          void triggerCelebration(
            buildFinancialAchievementPayload({
              savingsGoalId: transition.goal.id,
              title: transition.goal.title,
              currentAmount: transition.goal.current_amount,
              targetAmount: transition.goal.target_amount,
            }),
          );
        }

        return transition;
      } catch (err: unknown) {
        setActionError(mapFinanceError(err));
        return null;
      } finally {
        setContributingIds((prev) => {
          const next = { ...prev };
          delete next[goalId];
          return next;
        });
      }
    },
    [contributingIds, notifyRewardFeedback, triggerCelebration, userId],
  );

  const summary = useMemo(() => {
    const activeCount = savingsGoals.filter((g) => g.status === 'active').length;
    const completedCount = savingsGoals.filter((g) => g.status === 'completed').length;
    const totalSaved = savingsGoals.reduce((sum, g) => sum + g.current_amount, 0);

    return {
      activeCount,
      completedCount,
      totalSaved,
    };
  }, [savingsGoals]);

  return {
    savingsGoals,
    ...summary,
    isLoading,
    isRefreshing,
    contributingIds,
    error,
    actionError,
    refresh,
    retry,
    contribute,
    clearActionError: () => setActionError(null),
  };
}
