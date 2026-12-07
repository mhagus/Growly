import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/features/auth';

import {
  getGamificationOverview,
  mapGamificationError,
} from '../gamificationService';
import type { GamificationOverview } from '../types';

export function useGamificationOverview() {
  const { user, refreshUserData } = useAuth();
  const userId = user?.id;

  const [overview, setOverview] = useState<GamificationOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasLoadedOnceRef = useRef(false);

  const fetchOverview = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!userId) {
        setOverview(null);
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
        const result = await getGamificationOverview(userId);
        setOverview(result);
        hasLoadedOnceRef.current = true;
        void refreshUserData();
      } catch (err: unknown) {
        setError(mapGamificationError(err));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [refreshUserData, userId],
  );

  useFocusEffect(
    useCallback(() => {
      const mode = hasLoadedOnceRef.current ? 'silent' : 'initial';
      void fetchOverview(mode);
    }, [fetchOverview]),
  );

  const refresh = useCallback(async () => {
    await fetchOverview('refresh');
  }, [fetchOverview]);

  const retry = useCallback(async () => {
    await fetchOverview('initial');
  }, [fetchOverview]);

  return {
    overview,
    isLoading,
    isRefreshing,
    error,
    refresh,
    retry,
  };
}
