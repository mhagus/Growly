import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react-native';

import { Button } from '@/components/ui';
import {
  DAY_OPTIONS,
  getLocalDateString,
  MONTH_NAMES_ID,
  parseLocalDate,
  shiftLocalDate,
} from '@/features/habits';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

import { formatLocalDateId } from '../utils/goalUtils';

export interface DeadlinePickerProps {
  value: string | null;
  onChange: (nextDate: string | null) => void;
  disabled?: boolean;
}

const PRESETS = [
  { label: '+7 Hari', days: 7 },
  { label: '+30 Hari', days: 30 },
  { label: '+90 Hari', days: 90 },
] as const;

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
 * Pure React Native deadline selector with preset chips and a lightweight calendar modal.
 */
export function DeadlinePicker({
  value,
  onChange,
  disabled = false,
}: DeadlinePickerProps) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const todayString = getLocalDateString();
  const initialBase = value ? parseLocalDate(value) : new Date();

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
    const base = value ? parseLocalDate(value) : new Date();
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

  const formattedValue = formatLocalDateId(value);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Tenggat Waktu (Opsional)</Text>

      <View style={styles.selectedRow}>
        <Pressable
          onPress={openCalendar}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Pilih tanggal deadline"
          style={({ pressed }) => [
            styles.dateTrigger,
            pressed && !disabled && styles.pressed,
          ]}
        >
          <Calendar size={18} color={colors.primary} />
          <Text
            style={[
              styles.dateTriggerText,
              !formattedValue && styles.placeholderText,
            ]}
          >
            {formattedValue ?? 'Pilih tanggal dari kalender'}
          </Text>
        </Pressable>

        {value ? (
          <Pressable
            onPress={() => onChange(null)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel="Hapus deadline"
            style={styles.clearButton}
          >
            <X size={18} color={colors.danger} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.presetsRow}>
        {PRESETS.map((preset) => {
          const presetDate = shiftLocalDate(todayString, preset.days);
          const isSelected = value === presetDate;
          return (
            <Pressable
              key={preset.days}
              onPress={() => onChange(presetDate)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              style={[
                styles.presetChip,
                isSelected && styles.presetChipActive,
              ]}
            >
              <Text
                style={[
                  styles.presetChipText,
                  isSelected && styles.presetChipTextActive,
                ]}
              >
                {preset.label}
              </Text>
            </Pressable>
          );
        })}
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
              <Text style={styles.modalTitle}>Pilih Tanggal Deadline</Text>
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

                const isSelected = value === cell.dateString;
                const isToday = cell.dateString === todayString;

                return (
                  <Pressable
                    key={cell.key}
                    onPress={() => {
                      onChange(cell.dateString);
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

            <View style={styles.modalFooter}>
              {value ? (
                <Button
                  title="Hapus Deadline"
                  variant="outline"
                  onPress={() => {
                    onChange(null);
                    setIsModalOpen(false);
                  }}
                />
              ) : null}
              <Button
                title="Tutup"
                variant="secondary"
                onPress={() => setIsModalOpen(false)}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    container: {
      gap: spacing.sm,
    },
    label: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    selectedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    dateTrigger: {
      flex: 1,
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
    placeholderText: {
      color: colors.textSecondary,
    },
    clearButton: {
      width: 48,
      height: 48,
      borderRadius: radius.lg,
      backgroundColor: isDark ? 'rgba(224, 108, 96, 0.16)' : '#FDECEC',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(224, 108, 96, 0.35)' : 'rgba(231, 76, 60, 0.25)',
      alignItems: 'center',
      justifyContent: 'center',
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
    modalFooter: {
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
  });
}
