import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/features/auth';

import { getTransactionsByMonth, mapFinanceError } from '../financeService';
import type { TransactionGroup, TransactionWithCategory } from '../types';
import { calculateMonthlySummary } from '../utils/financeUtils';

export function useFinanceOverview(periodMonth: string) {
  const { user } = useAuth();
  const userId = user?.id;

  const [transactions, setTransactions] = useState<TransactionWithCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastLoadedKeyRef = useRef<string | null>(null);

  const fetchOverview = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!userId) {
        setTransactions([]);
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
        const result = await getTransactionsByMonth(userId, periodMonth);
        setTransactions(result);
        lastLoadedKeyRef.current = `${userId}:${periodMonth}`;
      } catch (err: unknown) {
        setError(mapFinanceError(err));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [periodMonth, userId],
  );

  useFocusEffect(
    useCallback(() => {
      const currentKey = `${userId ?? ''}:${periodMonth}`;
      const mode = lastLoadedKeyRef.current === currentKey ? 'silent' : 'initial';
      void fetchOverview(mode);
    }, [fetchOverview, periodMonth, userId]),
  );

  // Trigger initial fetch immediately when periodMonth changes while already focused
  useEffect(() => {
    const currentKey = `${userId ?? ''}:${periodMonth}`;
    if (lastLoadedKeyRef.current && lastLoadedKeyRef.current !== currentKey) {
      void fetchOverview('initial');
    }
  }, [fetchOverview, periodMonth, userId]);

  const refresh = useCallback(async () => {
    await fetchOverview('refresh');
  }, [fetchOverview]);

  const retry = useCallback(async () => {
    await fetchOverview('initial');
  }, [fetchOverview]);

  const summary = useMemo(
    () => calculateMonthlySummary(transactions),
    [transactions],
  );

  const groupTransactionsByDate = useCallback(
    (items: TransactionWithCategory[]): TransactionGroup[] => {
      const map = new Map<string, TransactionWithCategory[]>();
      for (const tx of items) {
        const list = map.get(tx.transaction_date);
        if (list) {
          list.push(tx);
        } else {
          map.set(tx.transaction_date, [tx]);
        }
      }

      const groups: TransactionGroup[] = [];
      for (const [date, dateItems] of map.entries()) {
        const daily = calculateMonthlySummary(dateItems);
        groups.push({
          date,
          items: dateItems,
          dailyNet: daily.netBalance,
        });
      }

      return groups.sort((a, b) => b.date.localeCompare(a.date));
    },
    [],
  );

  return {
    transactions,
    summary,
    groupTransactionsByDate,
    isLoading,
    isRefreshing,
    error,
    refresh,
    retry,
  };
}
