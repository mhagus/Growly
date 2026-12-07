import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/features/auth';

import {
  getEarnedCelebrations,
  mapCelebrationError,
} from '../celebrationService';
import type { CelebrationPayload } from '../types';

export function useCelebrations() {
  const { user } = useAuth();
  const userId = user?.id;

  const [cards, setCards] = useState<CelebrationPayload[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasLoadedOnceRef = useRef(false);

  const fetchCards = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!userId) {
        setCards([]);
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
        const result = await getEarnedCelebrations(userId);
        setCards(result);
        hasLoadedOnceRef.current = true;
      } catch (err: unknown) {
        setError(mapCelebrationError(err));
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
      void fetchCards(mode);
    }, [fetchCards]),
  );

  const refresh = useCallback(async () => {
    await fetchCards('refresh');
  }, [fetchCards]);

  const retry = useCallback(async () => {
    await fetchCards('initial');
  }, [fetchCards]);

  return {
    cards,
    isLoading,
    isRefreshing,
    error,
    refresh,
    retry,
  };
}
