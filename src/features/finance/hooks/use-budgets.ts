import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/features/auth';

import {
  getBudgetsByMonth,
  getCategories,
  getTransactionsByMonth,
  mapFinanceError,
} from '../financeService';
import type {
  Budget,
  BudgetWithUsage,
  FinanceCategory,
  TransactionWithCategory,
} from '../types';
import { calculateBudgetUsage } from '../utils/financeUtils';

export function useBudgets(periodMonth: string) {
  const { user } = useAuth();
  const userId = user?.id;

  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [transactions, setTransactions] = useState<TransactionWithCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastLoadedKeyRef = useRef<string | null>(null);

  const fetchBudgetsData = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!userId) {
        setBudgets([]);
        setCategories([]);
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
        const [budgetsRes, categoriesRes, txRes] = await Promise.all([
          getBudgetsByMonth(userId, periodMonth),
          getCategories(userId),
          getTransactionsByMonth(userId, periodMonth),
        ]);

        setBudgets(budgetsRes);
        setCategories(categoriesRes);
        setTransactions(txRes);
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
      void fetchBudgetsData(mode);
    }, [fetchBudgetsData, periodMonth, userId]),
  );

  useEffect(() => {
    const currentKey = `${userId ?? ''}:${periodMonth}`;
    if (lastLoadedKeyRef.current && lastLoadedKeyRef.current !== currentKey) {
      void fetchBudgetsData('initial');
    }
  }, [fetchBudgetsData, periodMonth, userId]);

  const refresh = useCallback(async () => {
    await fetchBudgetsData('refresh');
  }, [fetchBudgetsData]);

  const retry = useCallback(async () => {
    await fetchBudgetsData('initial');
  }, [fetchBudgetsData]);

  const computed = useMemo(() => {
    let totalExpense = 0;
    const spentByCategory = new Map<string, number>();

    for (const tx of transactions) {
      if (tx.type !== 'expense') {
        continue;
      }
      totalExpense += tx.amount;
      if (tx.category_id) {
        spentByCategory.set(
          tx.category_id,
          (spentByCategory.get(tx.category_id) ?? 0) + tx.amount,
        );
      }
    }

    const categoryMap = new Map<string, FinanceCategory>();
    for (const cat of categories) {
      categoryMap.set(cat.id, cat);
    }

    let overallBudget: BudgetWithUsage | null = null;
    const categoryBudgets: BudgetWithUsage[] = [];

    for (const budget of budgets) {
      if (budget.category_id === null) {
        overallBudget = {
          ...budget,
          category: null,
          usage: calculateBudgetUsage(budget.amount, totalExpense),
        };
      } else {
        const spent = spentByCategory.get(budget.category_id) ?? 0;
        categoryBudgets.push({
          ...budget,
          category: categoryMap.get(budget.category_id) ?? null,
          usage: calculateBudgetUsage(budget.amount, spent),
        });
      }
    }

    return {
      overallBudget,
      categoryBudgets,
      totalExpense,
    };
  }, [budgets, categories, transactions]);

  return {
    budgets,
    ...computed,
    isLoading,
    isRefreshing,
    error,
    refresh,
    retry,
  };
}
