import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/features/auth';
import { useFinancePrivacy } from '@/features/finance';

import { getInsightsSnapshot, mapInsightError } from '../insightService';
import type { InsightPeriodType, InsightsSnapshot } from '../types';
import { generateMeaningfulInsights } from '../utils/insightUtils';

export function useInsights(initialPeriodType: InsightPeriodType = 'weekly') {
  const { user } = useAuth();
  const { hideNominal } = useFinancePrivacy();
  const userId = user?.id;

  const [periodType, setPeriodTypeState] =
    useState<InsightPeriodType>(initialPeriodType);
  const [periodOffset, setPeriodOffset] = useState(0);
  const [rawSnapshot, setRawSnapshot] = useState<InsightsSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastLoadedKeyRef = useRef<string | null>(null);

  const runFetch = useCallback(
    (
      nextPeriodType: InsightPeriodType,
      nextOffset: number,
      mode: 'initial' | 'refresh' | 'silent',
    ) => {
      if (!userId) {
        setRawSnapshot(null);
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      if (mode === 'refresh') {
        setIsRefreshing(true);
      }

      getInsightsSnapshot(userId, nextPeriodType, nextOffset, false)
        .then((result) => {
          setRawSnapshot(result);
          setError(null);
          lastLoadedKeyRef.current = `${userId}:${nextPeriodType}:${nextOffset}`;
        })
        .catch((err: unknown) => {
          setError(mapInsightError(err));
        })
        .finally(() => {
          setIsLoading(false);
          setIsRefreshing(false);
        });
    },
    [userId],
  );

  useFocusEffect(
    useCallback(() => {
      const currentKey = `${userId ?? ''}:${periodType}:${periodOffset}`;
      const mode = lastLoadedKeyRef.current === currentKey ? 'silent' : 'initial';
      runFetch(periodType, periodOffset, mode);
    }, [periodOffset, periodType, runFetch, userId]),
  );

  useEffect(() => {
    const currentKey = `${userId ?? ''}:${periodType}:${periodOffset}`;
    if (lastLoadedKeyRef.current && lastLoadedKeyRef.current !== currentKey) {
      runFetch(periodType, periodOffset, 'silent');
    }
  }, [periodOffset, periodType, runFetch, userId]);

  const setPeriodType = useCallback(
    (nextType: InsightPeriodType) => {
      if (nextType === periodType && periodOffset === 0) {
        return;
      }
      setIsLoading(true);
      setError(null);
      setPeriodTypeState(nextType);
      setPeriodOffset(0);
    },
    [periodOffset, periodType],
  );

  const goPrevPeriod = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setPeriodOffset((prev) => prev - 1);
  }, []);

  const goNextPeriod = useCallback(() => {
    if (periodOffset >= 0) {
      return;
    }
    setIsLoading(true);
    setError(null);
    setPeriodOffset((prev) => Math.min(0, prev + 1));
  }, [periodOffset]);

  const resetToCurrentPeriod = useCallback(() => {
    if (periodOffset === 0) {
      return;
    }
    setIsLoading(true);
    setError(null);
    setPeriodOffset(0);
  }, [periodOffset]);

  const refresh = useCallback(async () => {
    if (!userId) {
      return;
    }
    setIsRefreshing(true);
    setError(null);
    try {
      const result = await getInsightsSnapshot(
        userId,
        periodType,
        periodOffset,
        false,
      );
      setRawSnapshot(result);
      lastLoadedKeyRef.current = `${userId}:${periodType}:${periodOffset}`;
    } catch (err: unknown) {
      setError(mapInsightError(err));
    } finally {
      setIsRefreshing(false);
    }
  }, [periodOffset, periodType, userId]);

  const refetch = useCallback(() => {
    setIsLoading(true);
    setError(null);
    runFetch(periodType, periodOffset, 'initial');
  }, [periodOffset, periodType, runFetch]);

  // Recompute reflective insights reactively when hideNominal changes
  const snapshot = useMemo<InsightsSnapshot | null>(() => {
    if (!rawSnapshot) {
      return null;
    }
    return {
      ...rawSnapshot,
      reflectiveInsights: generateMeaningfulInsights({
        habits: rawSnapshot.habits,
        goals: rawSnapshot.goals,
        finance: rawSnapshot.finance,
        period: rawSnapshot.period,
        hideNominal,
      }),
    };
  }, [hideNominal, rawSnapshot]);

  return {
    periodType,
    periodOffset,
    canGoNext: periodOffset < 0,
    snapshot,
    isLoading,
    isRefreshing,
    error,
    setPeriodType,
    goPrevPeriod,
    goNextPeriod,
    resetToCurrentPeriod,
    refresh,
    refetch,
  };
}
