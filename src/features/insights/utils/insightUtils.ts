import {
  calculateMonthlySummary,
  calculateSavingsProgress,
  formatCurrency,
  formatPeriodMonthLabel,
  getCurrentPeriodMonth,
  getMonthDateRange,
  shiftPeriodMonth,
  type FinanceCategory,
  type SavingsGoal,
  type Transaction,
} from '@/features/finance';
import {
  calculateGoalProgress,
  getDeadlineMeta,
  type Goal,
  type GoalMilestone,
} from '@/features/goals';
import {
  DAY_OPTIONS,
  getLocalDateString,
  isHabitScheduledOnDate,
  parseLocalDate,
  shiftLocalDate,
  type Habit,
  type HabitCheckin,
} from '@/features/habits';
import { colors } from '@/theme/tokens';

import type {
  CategoryBreakdownItem,
  FinanceInsights,
  GoalHighlightItem,
  GoalInsights,
  HabitChartBar,
  HabitInsights,
  InsightPeriodType,
  PeriodRange,
  ReflectiveInsightItem,
} from '../types';

const MONTH_SHORT_ID: readonly string[] = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const WEEKDAY_SHORT_MON_FIRST: readonly { dayIndex: number; label: string }[] = [
  { dayIndex: 1, label: 'Sen' },
  { dayIndex: 2, label: 'Sel' },
  { dayIndex: 3, label: 'Rab' },
  { dayIndex: 4, label: 'Kam' },
  { dayIndex: 5, label: 'Jum' },
  { dayIndex: 6, label: 'Sab' },
  { dayIndex: 0, label: 'Min' },
];

function toLocalEndOfDayIso(dateString: string): string {
  const d = parseLocalDate(dateString);
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate(),
    23,
    59,
    59,
    999,
  ).toISOString();
}

function toLocalStartOfDayIso(dateString: string): string {
  return parseLocalDate(dateString).toISOString();
}

function formatRangeShort(startDate: string, endDate: string): string {
  const start = parseLocalDate(startDate);
  const end = parseLocalDate(endDate);

  const sDay = start.getDate();
  const sMonth = MONTH_SHORT_ID[start.getMonth()] ?? '';
  const sYear = start.getFullYear();

  const eDay = end.getDate();
  const eMonth = MONTH_SHORT_ID[end.getMonth()] ?? '';
  const eYear = end.getFullYear();

  if (sYear === eYear && sMonth === eMonth) {
    return `${sDay}–${eDay} ${eMonth} ${eYear}`;
  }
  if (sYear === eYear) {
    return `${sDay} ${sMonth}–${eDay} ${eMonth} ${eYear}`;
  }
  return `${sDay} ${sMonth} ${sYear}–${eDay} ${eMonth} ${eYear}`;
}

/**
 * Computes active and comparison period boundaries in local time (no UTC drift).
 */
export function getInsightPeriodRange(
  periodType: InsightPeriodType,
  offset = 0,
  referenceDate: Date = new Date(),
): PeriodRange {
  const safeOffset = Math.min(0, Math.trunc(offset));
  const todayString = getLocalDateString(referenceDate);

  if (periodType === 'weekly') {
    const localMidnight = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate(),
    );
    const dayOfWeek = localMidnight.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

    const currentMonday = new Date(
      localMidnight.getFullYear(),
      localMidnight.getMonth(),
      localMidnight.getDate() + diffToMonday + safeOffset * 7,
    );

    const startDate = getLocalDateString(currentMonday);
    const endDate = shiftLocalDate(startDate, 6);
    const previousStartDate = shiftLocalDate(startDate, -7);
    const previousEndDate = shiftLocalDate(startDate, -1);
    const effectiveEndDate = endDate > todayString ? todayString : endDate;

    const label = formatRangeShort(startDate, endDate);
    const previousLabel = formatRangeShort(previousStartDate, previousEndDate);

    return {
      periodType,
      offset: safeOffset,
      startDate,
      endDate,
      effectiveEndDate,
      startIso: toLocalStartOfDayIso(startDate),
      endIso: toLocalEndOfDayIso(endDate),
      label,
      shortLabel: label,
      previousStartDate,
      previousEndDate,
      previousStartIso: toLocalStartOfDayIso(previousStartDate),
      previousEndIso: toLocalEndOfDayIso(previousEndDate),
      previousLabel,
    };
  }

  const targetMonthDate = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() + safeOffset,
    1,
  );
  const periodMonth = getCurrentPeriodMonth(targetMonthDate);
  const prevPeriodMonth = shiftPeriodMonth(periodMonth, -1);

  const { startDate, endDate } = getMonthDateRange(periodMonth);
  const { startDate: previousStartDate, endDate: previousEndDate } =
    getMonthDateRange(prevPeriodMonth);

  const effectiveEndDate = endDate > todayString ? todayString : endDate;

  return {
    periodType,
    offset: safeOffset,
    startDate,
    endDate,
    effectiveEndDate,
    startIso: toLocalStartOfDayIso(startDate),
    endIso: toLocalEndOfDayIso(endDate),
    label: formatPeriodMonthLabel(periodMonth, true),
    shortLabel: formatPeriodMonthLabel(periodMonth, false),
    previousStartDate,
    previousEndDate,
    previousStartIso: toLocalStartOfDayIso(previousStartDate),
    previousEndIso: toLocalEndOfDayIso(previousEndDate),
    previousLabel: formatPeriodMonthLabel(prevPeriodMonth, true),
  };
}

function enumerateDates(startDate: string, endDate: string): string[] {
  if (startDate > endDate) {
    return [];
  }

  const dates: string[] = [];
  let cursor = startDate;
  let guard = 0;

  while (cursor <= endDate && guard < 400) {
    dates.push(cursor);
    cursor = shiftLocalDate(cursor, 1);
    guard += 1;
  }

  return dates;
}

function countScheduledAndCompletedForDates(
  habits: Habit[],
  checkinKeys: Set<string>,
  dates: string[],
): { scheduled: number; completed: number } {
  let scheduled = 0;
  let completed = 0;

  for (const habit of habits) {
    const habitCreatedDate = habit.created_at
      ? getLocalDateString(new Date(habit.created_at))
      : null;

    for (const dateStr of dates) {
      const checked = checkinKeys.has(`${habit.id}:${dateStr}`);
      if (checked) {
        completed += 1;
      }

      const existedOnDay = !habitCreatedDate || dateStr >= habitCreatedDate || checked;
      if (existedOnDay && isHabitScheduledOnDate(habit, dateStr)) {
        scheduled += 1;
      }
    }
  }

  return { scheduled, completed };
}

/**
 * Calculates habit consistency, period comparison trend, chart bars, best weekday, and top habit.
 */
export function calculateHabitInsights(
  habits: Habit[],
  checkins: HabitCheckin[],
  period: PeriodRange,
  todayString: string = getLocalDateString(),
): HabitInsights {
  const checkinKeys = new Set<string>();
  const checkinsInPeriodByDate = new Map<string, number>();

  for (const checkin of checkins) {
    checkinKeys.add(`${checkin.habit_id}:${checkin.checkin_date}`);
    if (
      checkin.checkin_date >= period.startDate &&
      checkin.checkin_date <= period.endDate
    ) {
      checkinsInPeriodByDate.set(
        checkin.checkin_date,
        (checkinsInPeriodByDate.get(checkin.checkin_date) ?? 0) + 1,
      );
    }
  }

  const effectiveDates = enumerateDates(period.startDate, period.effectiveEndDate);
  const previousDates = enumerateDates(
    period.previousStartDate,
    period.previousEndDate,
  );

  const currentTotals = countScheduledAndCompletedForDates(
    habits,
    checkinKeys,
    effectiveDates,
  );
  const previousTotals = countScheduledAndCompletedForDates(
    habits,
    checkinKeys,
    previousDates,
  );

  const completionRate =
    currentTotals.scheduled > 0
      ? Math.min(
          100,
          Math.round((currentTotals.completed / currentTotals.scheduled) * 100),
        )
      : 0;
  const previousCompletionRate =
    previousTotals.scheduled > 0
      ? Math.min(
          100,
          Math.round((previousTotals.completed / previousTotals.scheduled) * 100),
        )
      : 0;

  const trendDelta = completionRate - previousCompletionRate;
  let trendDirection: 'up' | 'down' | 'stable' = 'stable';
  if (trendDelta >= 3) {
    trendDirection = 'up';
  } else if (trendDelta <= -3) {
    trendDirection = 'down';
  }

  // Build chart bars
  const allPeriodDates = enumerateDates(period.startDate, period.endDate);
  let bars: HabitChartBar[];

  if (period.periodType === 'weekly') {
    bars = WEEKDAY_SHORT_MON_FIRST.map((dayInfo, idx) => {
      const dateStr = allPeriodDates[idx] ?? shiftLocalDate(period.startDate, idx);
      const count = checkinsInPeriodByDate.get(dateStr) ?? 0;
      const scheduledCount = habits.filter((h) =>
        isHabitScheduledOnDate(h, dateStr),
      ).length;
      const percentage =
        scheduledCount > 0
          ? Math.min(100, Math.round((count / scheduledCount) * 100))
          : count > 0
            ? 100
            : 0;

      return {
        key: dateStr,
        label: dayInfo.label,
        value: count,
        scheduledCount,
        percentage,
        isCurrent: dateStr === todayString,
      };
    });
  } else {
    // Monthly: bucket into weeks M1..M4/M5
    const buckets: string[][] = [];
    for (let i = 0; i < allPeriodDates.length; i += 7) {
      buckets.push(allPeriodDates.slice(i, i + 7));
    }

    bars = buckets.map((bucketDates, idx) => {
      const bucketTotals = countScheduledAndCompletedForDates(
        habits,
        checkinKeys,
        bucketDates.filter((d) => d <= period.effectiveEndDate),
      );
      const totalCheckinsBucket = bucketDates.reduce(
        (sum, d) => sum + (checkinsInPeriodByDate.get(d) ?? 0),
        0,
      );
      const percentage =
        bucketTotals.scheduled > 0
          ? Math.min(
              100,
              Math.round((totalCheckinsBucket / bucketTotals.scheduled) * 100),
            )
          : totalCheckinsBucket > 0
            ? 100
            : 0;

      return {
        key: `week-${idx + 1}`,
        label: `M${idx + 1}`,
        value: totalCheckinsBucket,
        scheduledCount: bucketTotals.scheduled,
        percentage,
        isCurrent: bucketDates.includes(todayString),
      };
    });
  }

  // Best weekday across the period
  const weekdayCounts = new Map<number, number>();
  for (const dateStr of allPeriodDates) {
    const count = checkinsInPeriodByDate.get(dateStr) ?? 0;
    if (count > 0) {
      const dayIdx = parseLocalDate(dateStr).getDay();
      weekdayCounts.set(dayIdx, (weekdayCounts.get(dayIdx) ?? 0) + count);
    }
  }

  let bestDayLabel: string | null = null;
  let bestDayCount = 0;
  for (const [dayIdx, count] of weekdayCounts.entries()) {
    if (count > bestDayCount) {
      bestDayCount = count;
      bestDayLabel =
        DAY_OPTIONS.find((opt) => opt.value === dayIdx)?.full ?? null;
    }
  }

  // Top habit in the period
  let topHabit: HabitInsights['topHabit'] = null;
  for (const habit of habits) {
    const stats = countScheduledAndCompletedForDates(
      [habit],
      checkinKeys,
      effectiveDates,
    );
    if (stats.completed === 0) {
      continue;
    }
    const rate =
      stats.scheduled > 0
        ? Math.min(100, Math.round((stats.completed / stats.scheduled) * 100))
        : 100;

    if (
      !topHabit ||
      rate > topHabit.rate ||
      (rate === topHabit.rate && stats.completed > topHabit.completedCount)
    ) {
      topHabit = {
        id: habit.id,
        title: habit.title,
        completedCount: stats.completed,
        rate,
      };
    }
  }

  return {
    activeHabitsCount: habits.length,
    totalCheckins: currentTotals.completed,
    scheduledOpportunities: currentTotals.scheduled,
    completionRate,
    previousCompletionRate,
    trendDelta,
    trendDirection,
    bars,
    bestDayLabel,
    bestDayCount,
    topHabit,
  };
}

/**
 * Calculates goal progress and milestones/goals completed within the selected period.
 */
export function calculateGoalInsights(
  goals: Goal[],
  milestones: GoalMilestone[],
  period: PeriodRange,
): GoalInsights {
  const milestonesByGoal = new Map<string, GoalMilestone[]>();
  let milestonesCompletedInPeriodCount = 0;

  for (const milestone of milestones) {
    const list = milestonesByGoal.get(milestone.goal_id);
    if (list) {
      list.push(milestone);
    } else {
      milestonesByGoal.set(milestone.goal_id, [milestone]);
    }

    if (
      milestone.is_completed &&
      milestone.completed_at &&
      milestone.completed_at >= period.startIso &&
      milestone.completed_at <= period.endIso
    ) {
      milestonesCompletedInPeriodCount += 1;
    }
  }

  const activeGoals = goals.filter((g) => g.status === 'active');
  const completedGoals = goals.filter((g) => g.status === 'completed');

  const completedInPeriodCount = completedGoals.filter(
    (g) =>
      Boolean(g.completed_at) &&
      (g.completed_at ?? '') >= period.startIso &&
      (g.completed_at ?? '') <= period.endIso,
  ).length;

  let totalActiveProgress = 0;
  const activeWithProgress: GoalHighlightItem[] = activeGoals.map((goal) => {
    const goalMilestones = milestonesByGoal.get(goal.id) ?? [];
    const progress = calculateGoalProgress(
      goalMilestones,
      goal.progress_percentage,
    );
    totalActiveProgress += progress;

    return {
      id: goal.id,
      title: goal.title,
      progressPercentage: progress,
      targetDate: goal.target_date,
      deadlineLabel: getDeadlineMeta(goal.target_date, goal.status).label,
      status: 'active',
    };
  });

  const averageActiveProgress =
    activeGoals.length > 0
      ? Math.round(totalActiveProgress / activeGoals.length)
      : 0;

  const highlights = [...activeWithProgress]
    .sort((a, b) => {
      if (b.progressPercentage !== a.progressPercentage) {
        return b.progressPercentage - a.progressPercentage;
      }
      if (a.targetDate && b.targetDate) {
        return a.targetDate.localeCompare(b.targetDate);
      }
      if (a.targetDate) {
        return -1;
      }
      return 1;
    })
    .slice(0, 2);

  return {
    activeCount: activeGoals.length,
    completedTotalCount: completedGoals.length,
    completedInPeriodCount,
    milestonesCompletedInPeriodCount,
    averageActiveProgress,
    highlights,
  };
}

/**
 * Calculates income/expense totals, expense trend vs previous period, savings rate,
 * and Top 5 expense categories.
 */
export function calculateFinanceInsights(
  currentTransactions: Transaction[],
  previousTransactions: Transaction[],
  categories: FinanceCategory[],
  savingsGoals: SavingsGoal[],
): FinanceInsights {
  const currentSummary = calculateMonthlySummary(currentTransactions);
  const previousSummary = calculateMonthlySummary(previousTransactions);

  const expenseChangePercent =
    previousSummary.totalExpense > 0
      ? Math.round(
          ((currentSummary.totalExpense - previousSummary.totalExpense) /
            previousSummary.totalExpense) *
            100,
        )
      : null;

  const savingsRatePercent =
    currentSummary.totalIncome > 0
      ? Math.round(
          (currentSummary.netBalance / currentSummary.totalIncome) * 100,
        )
      : null;

  const categoryMap = new Map<string, FinanceCategory>();
  for (const cat of categories) {
    categoryMap.set(cat.id, cat);
  }

  const expenseByCategory = new Map<string, number>();
  for (const tx of currentTransactions) {
    if (tx.type !== 'expense') {
      continue;
    }
    const key = tx.category_id ?? '__uncategorized__';
    expenseByCategory.set(key, (expenseByCategory.get(key) ?? 0) + tx.amount);
  }

  const topExpenseCategories: CategoryBreakdownItem[] = [];
  for (const [key, amount] of expenseByCategory.entries()) {
    const isUncategorized = key === '__uncategorized__';
    const cat = isUncategorized ? undefined : categoryMap.get(key);
    const percentage =
      currentSummary.totalExpense > 0
        ? Math.round((amount / currentSummary.totalExpense) * 100)
        : 0;

    topExpenseCategories.push({
      categoryId: isUncategorized ? null : key,
      name: cat?.name ?? 'Lainnya',
      color: cat?.color ?? colors.textSecondary,
      amount,
      percentage,
    });
  }

  topExpenseCategories.sort((a, b) => b.amount - a.amount);

  const activeSavings = savingsGoals.filter((g) => g.status === 'active');
  const averageSavingsProgress =
    activeSavings.length > 0
      ? Math.round(
          activeSavings.reduce(
            (sum, goal) =>
              sum +
              calculateSavingsProgress(goal.current_amount, goal.target_amount)
                .percentage,
            0,
          ) / activeSavings.length,
        )
      : 0;

  return {
    transactionCount: currentTransactions.length,
    totalIncome: currentSummary.totalIncome,
    totalExpense: currentSummary.totalExpense,
    netBalance: currentSummary.netBalance,
    previousTotalExpense: previousSummary.totalExpense,
    expenseChangePercent,
    savingsRatePercent,
    activeSavingsGoalsCount: activeSavings.length,
    averageSavingsProgress,
    topExpenseCategories: topExpenseCategories.slice(0, 5),
  };
}

/**
 * Pure reflective insight generator producing 2–4 concrete, encouraging Indonesian cards
 * based on real period data while respecting hideNominal privacy mode.
 */
export function generateMeaningfulInsights(params: {
  habits: HabitInsights;
  goals: GoalInsights;
  finance: FinanceInsights;
  period: PeriodRange;
  hideNominal: boolean;
}): ReflectiveInsightItem[] {
  const { habits, goals, finance, period, hideNominal } = params;
  const items: ReflectiveInsightItem[] = [];
  const periodWord = period.periodType === 'weekly' ? 'minggu ini' : 'bulan ini';

  // 1. Habit reflection
  if (habits.activeHabitsCount === 0) {
    items.push({
      id: 'habit-start',
      domain: 'habit',
      tone: 'gentle',
      title: 'Mulai Ritme Kecil',
      message:
        'Tambahkan 1–2 kebiasaan sederhana terlebih dahulu agar ritme harianmu mulai terbentuk.',
    });
  } else if (habits.completionRate >= 75 || (habits.trendDelta >= 10 && habits.totalCheckins > 0)) {
    const dayNote = habits.bestDayLabel
      ? ` Hari paling produktifmu adalah ${habits.bestDayLabel}.`
      : '';
    items.push({
      id: 'habit-strong',
      domain: 'habit',
      tone: 'positive',
      title: 'Ritme Habit Terjaga Baik',
      message: `Konsistensimu mencapai ${habits.completionRate}% ${periodWord}.${dayNote}`,
    });
  } else if (habits.totalCheckins > 0) {
    const focusHabit = habits.topHabit
      ? ` Pertahankan "${habits.topHabit.title}" sebagai jangkar harianmu.`
      : '';
    items.push({
      id: 'habit-building',
      domain: 'habit',
      tone: 'neutral',
      title: 'Langkah Demi Langkah',
      message: `Kamu sudah mencatat ${habits.totalCheckins} check-in ${periodWord} (${habits.completionRate}%).${focusHabit}`,
    });
  } else {
    items.push({
      id: 'habit-gentle',
      domain: 'habit',
      tone: 'gentle',
      title: 'Satu Check-in untuk Mulai',
      message: `Belum ada check-in tercatat pada periode ${period.shortLabel}. Mulai dari habit paling ringan hari ini.`,
    });
  }

  // 2. Goals reflection
  if (goals.completedInPeriodCount > 0) {
    items.push({
      id: 'goal-completed',
      domain: 'goal',
      tone: 'positive',
      title: 'Pencapaian Target Nyata',
      message: `Hebat! ${goals.completedInPeriodCount} goal berhasil kamu tuntaskan pada periode ini.`,
    });
  } else if (goals.milestonesCompletedInPeriodCount > 0) {
    items.push({
      id: 'goal-milestones',
      domain: 'goal',
      tone: 'positive',
      title: 'Progres Milestone Bergerak',
      message: `${goals.milestonesCompletedInPeriodCount} milestone selesai ${periodWord} — langkah kecil yang konsisten terus mendekatkanmu ke target.`,
    });
  } else if (goals.activeCount > 0 && goals.highlights.length > 0) {
    const topGoal = goals.highlights[0];
    items.push({
      id: 'goal-active',
      domain: 'goal',
      tone: 'neutral',
      title: 'Fokus Target Terdekat',
      message: `"${topGoal.title}" kini berada di ${topGoal.progressPercentage}% (${topGoal.deadlineLabel}).`,
    });
  }

  // 3. Finance reflection (respecting hideNominal)
  const topCategory = finance.topExpenseCategories[0];
  if (finance.totalExpense > 0 && topCategory && topCategory.percentage >= 35) {
    items.push({
      id: 'finance-dominant',
      domain: 'finance',
      tone: 'neutral',
      title: 'Pos Pengeluaran Terbesar',
      message: `Kategori "${topCategory.name}" menyumbang ${topCategory.percentage}% dari pengeluaran ${periodWord} (${formatCurrency(topCategory.amount, hideNominal)}).`,
    });
  } else if (
    finance.expenseChangePercent !== null &&
    finance.expenseChangePercent <= -10 &&
    finance.totalExpense > 0
  ) {
    items.push({
      id: 'finance-leaner',
      domain: 'finance',
      tone: 'positive',
      title: 'Pengeluaran Lebih Terkendali',
      message: `Pengeluaran ${periodWord} ${Math.abs(finance.expenseChangePercent)}% lebih hemat dibanding ${period.previousLabel}.`,
    });
  } else if (
    finance.savingsRatePercent !== null &&
    finance.savingsRatePercent >= 20
  ) {
    items.push({
      id: 'finance-cushion',
      domain: 'finance',
      tone: 'positive',
      title: 'Arus Kas Sehat',
      message: `Sekitar ${finance.savingsRatePercent}% dari pemasukan ${periodWord} masih tersisa sebagai ruang aman.`,
    });
  } else if (finance.transactionCount === 0) {
    items.push({
      id: 'finance-empty',
      domain: 'finance',
      tone: 'gentle',
      title: 'Catatan Keuangan Masih Kosong',
      message: `Belum ada transaksi pada ${period.shortLabel}. Mencatat pengeluaran harian membantumu melihat pola dengan lebih tenang.`,
    });
  }

  // Ensure at least 2 cards when user has minimal data
  if (items.length < 2) {
    items.push({
      id: 'general-balance',
      domain: 'general',
      tone: 'neutral',
      title: 'Refleksi Terpadu',
      message:
        'Pertumbuhan terjadi dari kebiasaan kecil, target terukur, dan kesadaran finansial yang berjalan beriringan.',
    });
  }

  return items.slice(0, 4);
}
