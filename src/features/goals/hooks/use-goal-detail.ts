import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/features/auth';
import {
  buildGoalCompletedPayload,
  useCelebration,
} from '@/features/celebration';
import {
  mergeRewardFeedback,
  rewardGoalCompleted,
  rewardMilestoneCompleted,
  useGamificationToast,
} from '@/features/gamification';

import {
  addMilestone,
  buildGoalWithDetails,
  deleteGoal,
  deleteMilestone,
  getAvailableHabitsForLinking,
  getGoalById,
  linkHabitToGoal,
  mapGoalError,
  toggleMilestone,
  unlinkHabitFromGoal,
  updateGoalManualProgress,
} from '../goalService';
import type { GoalWithDetails, LinkedHabitSummary } from '../types';

export function useGoalDetail(goalId: string | undefined) {
  const { user } = useAuth();
  const { notifyRewardFeedback } = useGamificationToast();
  const { triggerCelebration } = useCelebration();
  const userId = user?.id;

  const [goal, setGoal] = useState<GoalWithDetails | null>(null);
  const [availableHabits, setAvailableHabits] = useState<LinkedHabitSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isUpdatingProgress, setIsUpdatingProgress] = useState(false);
  const [isAddingMilestone, setIsAddingMilestone] = useState(false);
  const [togglingMilestoneIds, setTogglingMilestoneIds] = useState<Record<string, boolean>>({});
  const [deletingMilestoneIds, setDeletingMilestoneIds] = useState<Record<string, boolean>>({});
  const [togglingHabitIds, setTogglingHabitIds] = useState<Record<string, boolean>>({});
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const hasLoadedOnceRef = useRef(false);

  const fetchDetail = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!goalId) {
        setGoal(null);
        setIsLoading(false);
        setError('ID goal tidak ditemukan.');
        return;
      }

      if (mode === 'initial') {
        setIsLoading(true);
      } else if (mode === 'refresh') {
        setIsRefreshing(true);
      }

      setError(null);

      try {
        const [goalResult, habitsResult] = await Promise.all([
          getGoalById(goalId),
          userId ? getAvailableHabitsForLinking(userId) : Promise.resolve([]),
        ]);
        setGoal(goalResult);
        setAvailableHabits(habitsResult);
        hasLoadedOnceRef.current = true;
      } catch (err: unknown) {
        setError(mapGoalError(err));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [goalId, userId],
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

  const setManualProgress = useCallback(
    async (nextProgress: number) => {
      if (!goal || isUpdatingProgress || goal.totalMilestonesCount > 0) {
        return null;
      }

      const previousGoal = goal;
      setIsUpdatingProgress(true);
      setActionError(null);

      // Optimistic update
      const clamped = Math.max(0, Math.min(100, Math.round(nextProgress)));
      const optimisticStatus = clamped >= 100 ? 'completed' : 'active';
      setGoal({
        ...previousGoal,
        progress_percentage: clamped,
        status: optimisticStatus,
      });

      try {
        const transition = await updateGoalManualProgress(previousGoal.id, clamped);
        setGoal((curr) =>
          curr
            ? buildGoalWithDetails(transition.goal, curr.milestones, curr.linkedHabits)
            : null,
        );

        if (transition.justCompleted && userId) {
          void rewardGoalCompleted(userId, {
            goalId: previousGoal.id,
            goalTitle: previousGoal.title,
          }).then((feedback) => notifyRewardFeedback(feedback));

          void triggerCelebration(
            buildGoalCompletedPayload({
              goalId: previousGoal.id,
              goalTitle: previousGoal.title,
              createdAtIso: previousGoal.created_at,
            }),
          );
        }

        return transition;
      } catch (err: unknown) {
        setGoal(previousGoal);
        setActionError(mapGoalError(err));
        return null;
      } finally {
        setIsUpdatingProgress(false);
      }
    },
    [goal, isUpdatingProgress, notifyRewardFeedback, triggerCelebration, userId],
  );

  const createMilestone = useCallback(
    async (title: string): Promise<boolean> => {
      const trimmed = title.trim();
      if (!userId || !goal || !trimmed || isAddingMilestone) {
        return false;
      }

      setIsAddingMilestone(true);
      setActionError(null);

      try {
        const { milestone, goalTransition } = await addMilestone(
          userId,
          goal.id,
          trimmed,
        );
        setGoal((curr) => {
          if (!curr) {
            return null;
          }
          return buildGoalWithDetails(
            goalTransition.goal,
            [...curr.milestones, milestone],
            curr.linkedHabits,
          );
        });
        return true;
      } catch (err: unknown) {
        setActionError(mapGoalError(err));
        return false;
      } finally {
        setIsAddingMilestone(false);
      }
    },
    [goal, isAddingMilestone, userId],
  );

  const toggleMilestoneItem = useCallback(
    async (milestoneId: string, nextCompleted: boolean) => {
      if (!goal || togglingMilestoneIds[milestoneId]) {
        return null;
      }

      const previousGoal = goal;
      setTogglingMilestoneIds((prev) => ({ ...prev, [milestoneId]: true }));
      setActionError(null);

      // Optimistic update
      const optimisticMilestones = previousGoal.milestones.map((m) =>
        m.id === milestoneId ? { ...m, is_completed: nextCompleted } : m,
      );
      setGoal(
        buildGoalWithDetails(
          previousGoal,
          optimisticMilestones,
          previousGoal.linkedHabits,
        ),
      );

      try {
        const { milestone, goalTransition } = await toggleMilestone(
          previousGoal.id,
          milestoneId,
          nextCompleted,
        );
        setGoal((curr) => {
          if (!curr) {
            return null;
          }
          const updatedMilestones = curr.milestones.map((m) =>
            m.id === milestoneId ? milestone : m,
          );
          return buildGoalWithDetails(
            goalTransition.goal,
            updatedMilestones,
            curr.linkedHabits,
          );
        });

        if (userId) {
          void (async () => {
            const milestoneFeedback = nextCompleted
              ? await rewardMilestoneCompleted(userId, {
                  milestoneId,
                  milestoneTitle: milestone.title,
                })
              : null;

            const goalFeedback = goalTransition.justCompleted
              ? await rewardGoalCompleted(userId, {
                  goalId: previousGoal.id,
                  goalTitle: previousGoal.title,
                })
              : null;

            notifyRewardFeedback(
              mergeRewardFeedback(milestoneFeedback, goalFeedback),
            );

            if (goalTransition.justCompleted) {
              void triggerCelebration(
                buildGoalCompletedPayload({
                  goalId: previousGoal.id,
                  goalTitle: previousGoal.title,
                  createdAtIso: previousGoal.created_at,
                }),
              );
            }
          })();
        }

        return goalTransition;
      } catch (err: unknown) {
        setGoal(previousGoal);
        setActionError(mapGoalError(err));
        return null;
      } finally {
        setTogglingMilestoneIds((prev) => {
          const next = { ...prev };
          delete next[milestoneId];
          return next;
        });
      }
    },
    [goal, notifyRewardFeedback, togglingMilestoneIds, triggerCelebration, userId],
  );

  const removeMilestone = useCallback(
    async (milestoneId: string): Promise<boolean> => {
      if (!goal || deletingMilestoneIds[milestoneId]) {
        return false;
      }

      const previousGoal = goal;
      setDeletingMilestoneIds((prev) => ({ ...prev, [milestoneId]: true }));
      setActionError(null);

      const remainingMilestones = previousGoal.milestones.filter(
        (m) => m.id !== milestoneId,
      );
      setGoal(
        buildGoalWithDetails(
          {
            ...previousGoal,
            progress_percentage: remainingMilestones.length === 0 ? 0 : previousGoal.progress_percentage,
          },
          remainingMilestones,
          previousGoal.linkedHabits,
        ),
      );

      try {
        const goalTransition = await deleteMilestone(previousGoal.id, milestoneId);
        setGoal((curr) => {
          if (!curr) {
            return null;
          }
          return buildGoalWithDetails(
            goalTransition.goal,
            curr.milestones,
            curr.linkedHabits,
          );
        });
        return true;
      } catch (err: unknown) {
        setGoal(previousGoal);
        setActionError(mapGoalError(err));
        return false;
      } finally {
        setDeletingMilestoneIds((prev) => {
          const next = { ...prev };
          delete next[milestoneId];
          return next;
        });
      }
    },
    [deletingMilestoneIds, goal],
  );

  const toggleHabitLink = useCallback(
    async (habit: LinkedHabitSummary) => {
      if (!userId || !goal || togglingHabitIds[habit.id]) {
        return;
      }

      const previousGoal = goal;
      const isCurrentlyLinked = previousGoal.linkedHabitIds.includes(habit.id);

      setTogglingHabitIds((prev) => ({ ...prev, [habit.id]: true }));
      setActionError(null);

      const nextLinkedHabits = isCurrentlyLinked
        ? previousGoal.linkedHabits.filter((h) => h.id !== habit.id)
        : [...previousGoal.linkedHabits, habit];

      setGoal(
        buildGoalWithDetails(previousGoal, previousGoal.milestones, nextLinkedHabits),
      );

      try {
        if (isCurrentlyLinked) {
          await unlinkHabitFromGoal(previousGoal.id, habit.id);
        } else {
          await linkHabitToGoal(userId, previousGoal.id, habit.id);
        }
      } catch (err: unknown) {
        setGoal(previousGoal);
        setActionError(mapGoalError(err));
      } finally {
        setTogglingHabitIds((prev) => {
          const next = { ...prev };
          delete next[habit.id];
          return next;
        });
      }
    },
    [goal, togglingHabitIds, userId],
  );

  const removeGoal = useCallback(async (): Promise<boolean> => {
    if (!goalId || isDeleting) {
      return false;
    }

    setIsDeleting(true);
    setActionError(null);

    try {
      await deleteGoal(goalId);
      return true;
    } catch (err: unknown) {
      setActionError(mapGoalError(err));
      return false;
    } finally {
      setIsDeleting(false);
    }
  }, [goalId, isDeleting]);

  return {
    goal,
    availableHabits,
    isLoading,
    isRefreshing,
    isUpdatingProgress,
    isAddingMilestone,
    togglingMilestoneIds,
    deletingMilestoneIds,
    togglingHabitIds,
    isDeleting,
    error,
    actionError,
    refresh,
    retry,
    setManualProgress,
    createMilestone,
    toggleMilestoneItem,
    removeMilestone,
    toggleHabitLink,
    removeGoal,
    clearActionError: () => setActionError(null),
  };
}
