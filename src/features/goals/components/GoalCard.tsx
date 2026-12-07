import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar, CheckCircle2, ChevronRight, Flag, Link2 } from 'lucide-react-native';

import { Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

import type { GoalWithDetails } from '../types';
import { getDeadlineMeta, type DeadlineTone } from '../utils/goalUtils';

export interface GoalCardProps {
  goal: GoalWithDetails;
  onPress: () => void;
}

/**
 * Summary card for a goal showing deadline/status badge, milestone count,
 * linked habit count, and reactive progress bar.
 */
export function GoalCard({ goal, onPress }: GoalCardProps) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const deadlineToneStyles: Record<DeadlineTone, { bg: string; text: string }> = {
    success: { bg: colors.accentSoft, text: colors.onAccentSoft },
    primary: { bg: colors.accentSoft, text: colors.onAccentSoft },
    warning: {
      bg: isDark ? 'rgba(229, 169, 76, 0.18)' : '#FEF3C7',
      text: isDark ? colors.warning : '#92400E',
    },
    muted: { bg: colors.background, text: colors.textSecondary },
  };

  const deadline = getDeadlineMeta(goal.target_date, goal.status);
  const toneStyle = deadlineToneStyles[deadline.tone];
  const isCompleted = goal.status === 'completed';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Lihat detail goal ${goal.title}`}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <Card style={[styles.card, isCompleted && styles.cardCompleted]}>
        <View style={styles.topRow}>
          <View style={styles.titleRow}>
            <View
              style={[
                styles.iconBadge,
                isCompleted ? styles.iconBadgeDone : styles.iconBadgeActive,
              ]}
            >
              {isCompleted ? (
                <CheckCircle2 size={18} color={colors.onPrimary} />
              ) : (
                <Flag size={18} color={colors.onAccentSoft} />
              )}
            </View>
            <Text style={styles.title} numberOfLines={2}>
              {goal.title}
            </Text>
          </View>
          <ChevronRight size={18} color={colors.textSecondary} />
        </View>

        <View style={styles.badgesRow}>
          <View style={[styles.badge, { backgroundColor: toneStyle.bg }]}>
            <Calendar size={12} color={toneStyle.text} />
            <Text style={[styles.badgeText, { color: toneStyle.text }]}>
              {deadline.label}
            </Text>
          </View>

          <View style={styles.neutralBadge}>
            <Text style={styles.neutralBadgeText}>
              {goal.totalMilestonesCount > 0
                ? `${goal.completedMilestonesCount}/${goal.totalMilestonesCount} milestone`
                : 'Progres manual'}
            </Text>
          </View>

          {goal.linkedHabits.length > 0 ? (
            <View style={styles.neutralBadge}>
              <Link2 size={12} color={colors.primary} />
              <Text style={styles.habitBadgeText}>
                {goal.linkedHabits.length} habit
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.progressSection}>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${goal.progress_percentage}%` },
              ]}
            />
          </View>
          <Text style={styles.progressPercent}>{goal.progress_percentage}%</Text>
        </View>
      </Card>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    pressed: {
      opacity: 0.88,
    },
    card: {
      gap: spacing.md,
    },
    cardCompleted: {
      backgroundColor: isDark ? colors.surfaceElevated : '#FAFDF8',
      borderColor: isDark ? colors.primary : 'rgba(23, 60, 48, 0.22)',
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    titleRow: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    iconBadge: {
      width: 36,
      height: 36,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconBadgeActive: {
      backgroundColor: colors.accentSoft,
    },
    iconBadgeDone: {
      backgroundColor: colors.primary,
    },
    title: {
      flex: 1,
      ...typography.subheading,
      color: colors.textPrimary,
    },
    badgesRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: radius.full,
    },
    badgeText: {
      ...typography.caption,
      fontSize: 11,
      fontWeight: '600',
    },
    neutralBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: radius.full,
    },
    neutralBadgeText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    habitBadgeText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.primary,
      fontWeight: '600',
    },
    progressSection: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    progressTrack: {
      flex: 1,
      height: 8,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: radius.full,
    },
    progressPercent: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.primary,
      minWidth: 36,
      textAlign: 'right',
    },
  });
}
