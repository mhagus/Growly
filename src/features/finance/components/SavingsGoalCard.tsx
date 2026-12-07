import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar, CheckCircle2, ChevronRight, PiggyBank, Plus } from 'lucide-react-native';

import { Button, Card } from '@/components/ui';
import { getDeadlineMeta } from '@/features/goals';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

import type { SavingsGoalWithProgress } from '../types';
import { formatCurrency } from '../utils/financeUtils';

export interface SavingsGoalCardProps {
  goal: SavingsGoalWithProgress;
  hideNominal: boolean;
  isContributing?: boolean;
  onPress: () => void;
  onPressContribute: () => void;
}

export function SavingsGoalCard({
  goal,
  hideNominal,
  isContributing = false,
  onPress,
  onPressContribute,
}: SavingsGoalCardProps) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const isCompleted = goal.status === 'completed';
  const deadline = getDeadlineMeta(
    goal.target_date,
    isCompleted ? 'completed' : 'active',
  );

  return (
    <Card style={[styles.card, isCompleted && styles.cardCompleted]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Edit target tabungan ${goal.title}`}
        style={({ pressed }) => [styles.headerPressable, pressed && styles.pressed]}
      >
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
                <PiggyBank size={18} color={colors.onAccentSoft} />
              )}
            </View>
            <View style={styles.titleInfo}>
              <Text style={styles.title} numberOfLines={1}>
                {goal.title}
              </Text>
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.statusBadge,
                    isCompleted ? styles.badgeCompleted : styles.badgeDeadline,
                  ]}
                >
                  {isCompleted ? (
                    <CheckCircle2 size={11} color={colors.onPrimary} />
                  ) : (
                    <Calendar size={11} color={colors.onAccentSoft} />
                  )}
                  <Text
                    style={[
                      styles.badgeText,
                      isCompleted && styles.badgeTextCompleted,
                    ]}
                  >
                    {isCompleted ? 'Tercapai' : deadline.label}
                  </Text>
                </View>
              </View>
            </View>
          </View>
          <ChevronRight size={18} color={colors.textSecondary} />
        </View>

        <View style={styles.amountsRow}>
          <Text style={styles.currentAmount}>
            {formatCurrency(goal.current_amount, hideNominal)}
          </Text>
          <Text style={styles.targetAmount}>
            / {formatCurrency(goal.target_amount, hideNominal)}
          </Text>
        </View>

        <View style={styles.progressRow}>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${goal.percentage}%` }]} />
          </View>
          <Text style={styles.percentText}>{goal.percentage}%</Text>
        </View>
      </Pressable>

      <Button
        title="Tambah Saldo"
        variant="secondary"
        loading={isContributing}
        disabled={isContributing}
        onPress={onPressContribute}
        leftIcon={<Plus size={16} color={colors.onAccentSoft} />}
        style={styles.contributeButton}
      />
    </Card>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    card: {
      gap: spacing.md,
    },
    cardCompleted: {
      backgroundColor: isDark ? colors.surfaceElevated : '#FAFDF8',
      borderColor: isDark ? colors.primary : 'rgba(23, 60, 48, 0.22)',
    },
    headerPressable: {
      gap: spacing.sm,
    },
    pressed: {
      opacity: 0.85,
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
      width: 38,
      height: 38,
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
    titleInfo: {
      flex: 1,
      gap: 4,
    },
    title: {
      ...typography.subheading,
      color: colors.textPrimary,
    },
    badgeRow: {
      flexDirection: 'row',
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    badgeDeadline: {
      backgroundColor: colors.accentSoft,
    },
    badgeCompleted: {
      backgroundColor: colors.primary,
    },
    badgeText: {
      ...typography.caption,
      fontSize: 11,
      fontWeight: '600',
      color: colors.onAccentSoft,
    },
    badgeTextCompleted: {
      color: colors.onPrimary,
    },
    amountsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      gap: spacing.xs,
    },
    currentAmount: {
      ...typography.body,
      fontWeight: '700',
      color: colors.primary,
    },
    targetAmount: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    progressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    barTrack: {
      flex: 1,
      height: 10,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: radius.full,
    },
    percentText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.primary,
      minWidth: 36,
      textAlign: 'right',
    },
    contributeButton: {
      minHeight: 44,
      paddingVertical: spacing.sm,
    },
  });
}
