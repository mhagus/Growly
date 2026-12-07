import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';

import { Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

import { DAY_OPTIONS, MONTH_NAMES_ID } from '../constants';
import type { Habit } from '../types';
import { getLocalDateString, isHabitScheduledOnDate } from '../utils/streak';

export interface HabitCalendarProps {
  habit: Pick<Habit, 'frequency_type' | 'target_days' | 'color'>;
  checkinDates: string[];
  todayString?: string;
}

interface CalendarCell {
  key: string;
  dayNumber: number | null;
  dateString: string | null;
}

function buildMonthCells(year: number, monthIndex: number): CalendarCell[] {
  const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells: CalendarCell[] = [];

  for (let i = 0; i < firstDayOfWeek; i += 1) {
    cells.push({
      key: `empty-start-${i}`,
      dayNumber: null,
      dateString: null,
    });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateString = getLocalDateString(new Date(year, monthIndex, day));
    cells.push({
      key: dateString,
      dayNumber: day,
      dateString,
    });
  }

  const trailingRemainder = cells.length % 7;
  if (trailingRemainder !== 0) {
    const needed = 7 - trailingRemainder;
    for (let i = 0; i < needed; i += 1) {
      cells.push({
        key: `empty-end-${i}`,
        dayNumber: null,
        dateString: null,
      });
    }
  }

  return cells;
}

/**
 * Monthly habit history calendar.
 */
export function HabitCalendar({
  habit,
  checkinDates,
  todayString = getLocalDateString(),
}: HabitCalendarProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const now = new Date();
  const [viewDate, setViewDate] = useState({
    year: now.getFullYear(),
    monthIndex: now.getMonth(),
  });

  const checkinSet = useMemo(() => new Set(checkinDates), [checkinDates]);
  const cells = useMemo(
    () => buildMonthCells(viewDate.year, viewDate.monthIndex),
    [viewDate.year, viewDate.monthIndex],
  );

  const monthLabel = `${MONTH_NAMES_ID[viewDate.monthIndex]} ${viewDate.year}`;

  const goToPrevMonth = () => {
    setViewDate((prev) => {
      if (prev.monthIndex === 0) {
        return { year: prev.year - 1, monthIndex: 11 };
      }
      return { year: prev.year, monthIndex: prev.monthIndex - 1 };
    });
  };

  const goToNextMonth = () => {
    setViewDate((prev) => {
      if (prev.monthIndex === 11) {
        return { year: prev.year + 1, monthIndex: 0 };
      }
      return { year: prev.year, monthIndex: prev.monthIndex + 1 };
    });
  };

  return (
    <Card style={styles.card}>
      <View style={styles.monthHeader}>
        <Pressable
          onPress={goToPrevMonth}
          accessibilityRole="button"
          accessibilityLabel="Bulan sebelumnya"
          style={({ pressed }) => [styles.navButton, pressed && styles.navButtonPressed]}
        >
          <ChevronLeft size={20} color={colors.primary} />
        </Pressable>

        <Text style={styles.monthTitle}>{monthLabel}</Text>

        <Pressable
          onPress={goToNextMonth}
          accessibilityRole="button"
          accessibilityLabel="Bulan berikutnya"
          style={({ pressed }) => [styles.navButton, pressed && styles.navButtonPressed]}
        >
          <ChevronRight size={20} color={colors.primary} />
        </Pressable>
      </View>

      <View style={styles.weekdayRow}>
        {DAY_OPTIONS.map((day) => (
          <View key={day.value} style={styles.weekdayCell}>
            <Text style={styles.weekdayText}>{day.short}</Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((cell) => {
          if (!cell.dateString || cell.dayNumber === null) {
            return <View key={cell.key} style={styles.dayCell} />;
          }

          const isCheckedIn = checkinSet.has(cell.dateString);
          const isToday = cell.dateString === todayString;
          const isScheduled = isHabitScheduledOnDate(habit, cell.dateString);

          return (
            <View key={cell.key} style={styles.dayCell}>
              <View
                style={[
                  styles.dayBadge,
                  isScheduled && !isCheckedIn && styles.dayScheduled,
                  isToday && !isCheckedIn && styles.dayTodayOutline,
                  isCheckedIn && styles.dayCheckedIn,
                  isToday && isCheckedIn && styles.dayTodayCheckedRing,
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    isScheduled && !isCheckedIn && styles.dayScheduledText,
                    isToday && !isCheckedIn && styles.dayTodayText,
                    isCheckedIn && styles.dayCheckedInText,
                  ]}
                >
                  {cell.dayNumber}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, styles.legendDotChecked]} />
          <Text style={styles.legendText}>Selesai</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, styles.legendDotToday]} />
          <Text style={styles.legendText}>Hari Ini</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, styles.legendDotScheduled]} />
          <Text style={styles.legendText}>Terjadwal</Text>
        </View>
      </View>
    </Card>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      gap: spacing.md,
    },
    monthHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    navButton: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navButtonPressed: {
      opacity: 0.75,
    },
    monthTitle: {
      ...typography.subheading,
      color: colors.primary,
      fontWeight: '700',
    },
    weekdayRow: {
      flexDirection: 'row',
    },
    weekdayCell: {
      width: '14.2857%',
      alignItems: 'center',
      paddingVertical: spacing.xs,
    },
    weekdayText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    dayCell: {
      width: '14.2857%',
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 2,
    },
    dayBadge: {
      width: 36,
      height: 36,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayScheduled: {
      backgroundColor: colors.accentSoft,
    },
    dayTodayOutline: {
      borderWidth: 2,
      borderColor: colors.primary,
    },
    dayCheckedIn: {
      backgroundColor: colors.primary,
    },
    dayTodayCheckedRing: {
      borderWidth: 2,
      borderColor: colors.onAccentSoft,
    },
    dayText: {
      ...typography.body,
      fontSize: 13,
      color: colors.textSecondary,
    },
    dayScheduledText: {
      color: colors.onAccentSoft,
      fontWeight: '500',
    },
    dayTodayText: {
      color: colors.primary,
      fontWeight: '700',
    },
    dayCheckedInText: {
      color: colors.onPrimary,
      fontWeight: '700',
    },
    legend: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.lg,
      paddingTop: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    legendDot: {
      width: 12,
      height: 12,
      borderRadius: radius.full,
    },
    legendDotChecked: {
      backgroundColor: colors.primary,
    },
    legendDotToday: {
      backgroundColor: colors.surface,
      borderWidth: 2,
      borderColor: colors.primary,
    },
    legendDotScheduled: {
      backgroundColor: colors.accentSoft,
    },
    legendText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
  });
}
