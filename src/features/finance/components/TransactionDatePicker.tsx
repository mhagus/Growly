import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react-native';

import { Button } from '@/components/ui';
import { formatLocalDateId } from '@/features/goals';
import {
  DAY_OPTIONS,
  getLocalDateString,
  MONTH_NAMES_ID,
  parseLocalDate,
  shiftLocalDate,
} from '@/features/habits';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

export interface TransactionDatePickerProps {
  value: string;
  onChange: (nextDate: string) => void;
  disabled?: boolean;
}

interface DayCell {
  key: string;
  dayNumber: number | null;
  dateString: string | null;
}

function buildMonthGrid(year: number, monthIndex: number): DayCell[] {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();
  const cells: DayCell[] = [];

  for (let i = 0; i < firstDay; i += 1) {
    cells.push({ key: `lead-${i}`, dayNumber: null, dateString: null });
  }

  for (let day = 1; day <= totalDays; day += 1) {
    const dateString = getLocalDateString(new Date(year, monthIndex, day));
    cells.push({ key: dateString, dayNumber: day, dateString });
  }

  const remainder = cells.length % 7;
  if (remainder !== 0) {
    for (let i = 0; i < 7 - remainder; i += 1) {
      cells.push({ key: `trail-${i}`, dayNumber: null, dateString: null });
    }
  }

  return cells;
}

/**
 * Pure React Native date picker with "Hari Ini" / "Kemarin" quick chips and calendar modal.
 */
export function TransactionDatePicker({
  value,
  onChange,
  disabled = false,
}: TransactionDatePickerProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const todayString = getLocalDateString();
  const yesterdayString = shiftLocalDate(todayString, -1);
  const initialBase = parseLocalDate(value || todayString);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState({
    year: initialBase.getFullYear(),
    monthIndex: initialBase.getMonth(),
  });

  const cells = useMemo(
    () => buildMonthGrid(viewMonth.year, viewMonth.monthIndex),
    [viewMonth.year, viewMonth.monthIndex],
  );

  const openCalendar = () => {
    const base = parseLocalDate(value || todayString);
    setViewMonth({ year: base.getFullYear(), monthIndex: base.getMonth() });
    setIsModalOpen(true);
  };

  const handlePrevMonth = () => {
    setViewMonth((prev) =>
      prev.monthIndex === 0
        ? { year: prev.year - 1, monthIndex: 11 }
        : { year: prev.year, monthIndex: prev.monthIndex - 1 },
    );
  };

  const handleNextMonth = () => {
    setViewMonth((prev) =>
      prev.monthIndex === 11
        ? { year: prev.year + 1, monthIndex: 0 }
        : { year: prev.year, monthIndex: prev.monthIndex + 1 },
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Tanggal Transaksi</Text>

      <Pressable
        onPress={openCalendar}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel="Pilih tanggal transaksi"
        style={({ pressed }) => [
          styles.dateTrigger,
          pressed && !disabled && styles.pressed,
        ]}
      >
        <Calendar size={18} color={colors.primary} />
        <Text style={styles.dateTriggerText}>
          {formatLocalDateId(value) ?? value}
        </Text>
      </Pressable>

      <View style={styles.presetsRow}>
        <Pressable
          onPress={() => onChange(todayString)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityState={{ selected: value === todayString }}
          style={[
            styles.presetChip,
            value === todayString && styles.presetChipActive,
          ]}
        >
          <Text
            style={[
              styles.presetChipText,
              value === todayString && styles.presetChipTextActive,
            ]}
          >
            Hari Ini
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onChange(yesterdayString)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityState={{ selected: value === yesterdayString }}
          style={[
            styles.presetChip,
            value === yesterdayString && styles.presetChipActive,
          ]}
        >
          <Text
            style={[
              styles.presetChipText,
              value === yesterdayString && styles.presetChipTextActive,
            ]}
          >
            Kemarin
          </Text>
        </Pressable>

        <Pressable
          onPress={openCalendar}
          disabled={disabled}
          accessibilityRole="button"
          style={styles.presetChip}
        >
          <Text style={styles.presetChipText}>Kalender</Text>
        </Pressable>
      </View>

      <Modal
        visible={isModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Pilih Tanggal</Text>
              <Pressable
                onPress={() => setIsModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Tutup kalender"
                style={styles.modalClose}
              >
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.monthNav}>
              <Pressable
                onPress={handlePrevMonth}
                accessibilityRole="button"
                accessibilityLabel="Bulan sebelumnya"
                style={styles.navButton}
              >
                <ChevronLeft size={20} color={colors.primary} />
              </Pressable>
              <Text style={styles.monthLabel}>
                {MONTH_NAMES_ID[viewMonth.monthIndex]} {viewMonth.year}
              </Text>
              <Pressable
                onPress={handleNextMonth}
                accessibilityRole="button"
                accessibilityLabel="Bulan berikutnya"
                style={styles.navButton}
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

                const cellDate = cell.dateString;
                const isSelected = value === cellDate;
                const isToday = cellDate === todayString;

                return (
                  <Pressable
                    key={cell.key}
                    onPress={() => {
                      onChange(cellDate);
                      setIsModalOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Pilih tanggal ${cell.dayNumber}`}
                    style={styles.dayCell}
                  >
                    <View
                      style={[
                        styles.dayCircle,
                        isToday && !isSelected && styles.dayToday,
                        isSelected && styles.daySelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          isToday && !isSelected && styles.dayTodayText,
                          isSelected && styles.daySelectedText,
                        ]}
                      >
                        {cell.dayNumber}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <Button
              title="Tutup"
              variant="secondary"
              onPress={() => setIsModalOpen(false)}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      gap: spacing.sm,
    },
    label: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    dateTrigger: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
    },
    pressed: {
      opacity: 0.8,
    },
    dateTriggerText: {
      ...typography.body,
      fontSize: 15,
      color: colors.textPrimary,
    },
    presetsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    presetChip: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    presetChipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.accentSoft,
    },
    presetChipText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    presetChipTextActive: {
      color: colors.onAccentSoft,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
    },
    modalCard: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
      gap: spacing.md,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    modalTitle: {
      ...typography.heading,
      color: colors.primary,
    },
    modalClose: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthNav: {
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
    monthLabel: {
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
    },
    dayCircle: {
      width: 36,
      height: 36,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayToday: {
      borderWidth: 2,
      borderColor: colors.primary,
    },
    daySelected: {
      backgroundColor: colors.primary,
    },
    dayText: {
      ...typography.body,
      color: colors.textPrimary,
    },
    dayTodayText: {
      color: colors.primary,
      fontWeight: '700',
    },
    daySelectedText: {
      color: colors.onPrimary,
      fontWeight: '700',
    },
  });
}
