import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar, Check, Flame } from 'lucide-react-native';

import { Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

import type { HabitWithStats } from '../types';
import { formatHabitSchedule } from '../utils/streak';

export interface HabitCardProps {
  habit: HabitWithStats;
  isToggling?: boolean;
  onPress: () => void;
  onToggleCheckin: () => void;
}

/**
 * Habit list item card with schedule label, active streak badge, and quick today check-in button.
 */
export function HabitCard({
  habit,
  isToggling = false,
  onPress,
  onToggleCheckin,
}: HabitCardProps) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const scheduleText = formatHabitSchedule(habit);
  const completed = habit.isCompletedToday;
  const accentBarColor =
    isDark && habit.color.toUpperCase() === '#173C30'
      ? colors.primary
      : habit.color;

  return (
    <Card style={[styles.card, completed && styles.cardCompleted]}>
      <View style={styles.row}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`Lihat detail habit ${habit.title}`}
          style={({ pressed }) => [styles.mainArea, pressed && styles.pressed]}
        >
          <View style={[styles.colorAccent, { backgroundColor: accentBarColor }]} />

          <View style={styles.info}>
            <Text
              style={[styles.title, completed && styles.titleCompleted]}
              numberOfLines={1}
            >
              {habit.title}
            </Text>

            <View style={styles.metaRow}>
              <View style={styles.scheduleRow}>
                <Calendar size={13} color={colors.textSecondary} />
                <Text style={styles.scheduleText} numberOfLines={1}>
                  {scheduleText}
                </Text>
              </View>

              <View
                style={[
                  styles.streakBadge,
                  habit.currentStreak > 0 && styles.streakBadgeActive,
                ]}
              >
                <Flame
                  size={12}
                  color={habit.currentStreak > 0 ? colors.onAccentSoft : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.streakText,
                    habit.currentStreak > 0 && styles.streakTextActive,
                  ]}
                >
                  {habit.currentStreak} hari
                </Text>
              </View>
            </View>
          </View>
        </Pressable>

        <Pressable
          onPress={onToggleCheckin}
          disabled={isToggling}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: completed, disabled: isToggling }}
          accessibilityLabel={
            completed
              ? `Batalkan check-in ${habit.title} hari ini`
              : `Tandai ${habit.title} selesai hari ini`
          }
          hitSlop={4}
          style={({ pressed }) => [
            styles.checkButton,
            completed ? styles.checkButtonDone : styles.checkButtonPending,
            pressed && !isToggling && styles.pressed,
          ]}
        >
          {isToggling ? (
            <ActivityIndicator
              size="small"
              color={completed ? colors.onPrimary : colors.primary}
            />
          ) : completed ? (
            <Check size={20} color={colors.onPrimary} strokeWidth={2.8} />
          ) : (
            <View style={styles.checkInnerRing} />
          )}
        </Pressable>
      </View>
    </Card>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    card: {
      padding: spacing.md,
    },
    cardCompleted: {
      backgroundColor: isDark ? colors.surfaceElevated : '#FAFDF8',
      borderColor: isDark ? colors.primary : 'rgba(23, 60, 48, 0.22)',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    mainArea: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 44,
    },
    pressed: {
      opacity: 0.78,
    },
    colorAccent: {
      width: 6,
      height: 40,
      borderRadius: radius.full,
    },
    info: {
      flex: 1,
      gap: spacing.xs,
    },
    title: {
      ...typography.subheading,
      color: colors.textPrimary,
    },
    titleCompleted: {
      color: colors.primary,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    scheduleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    scheduleText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    streakBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    streakBadgeActive: {
      backgroundColor: colors.accentSoft,
    },
    streakText: {
      ...typography.caption,
      fontSize: 11,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    streakTextActive: {
      color: colors.onAccentSoft,
    },
    checkButton: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkButtonPending: {
      backgroundColor: colors.background,
      borderWidth: 2,
      borderColor: colors.primary,
    },
    checkButtonDone: {
      backgroundColor: colors.primary,
    },
    checkInnerRing: {
      width: 10,
      height: 10,
      borderRadius: radius.full,
      backgroundColor: 'transparent',
    },
  });
}
