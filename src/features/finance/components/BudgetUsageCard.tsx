import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';

import { Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

import type { BudgetStatus, BudgetWithUsage } from '../types';
import { formatCurrency } from '../utils/financeUtils';

export interface BudgetUsageCardProps {
  budget: BudgetWithUsage;
  hideNominal: boolean;
  onPress: () => void;
}

export function BudgetUsageCard({
  budget,
  hideNominal,
  onPress,
}: BudgetUsageCardProps) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const statusMeta: Record<
    BudgetStatus,
    { label: string; bg: string; text: string; bar: string }
  > = {
    aman: {
      label: 'Aman',
      bg: colors.accentSoft,
      text: colors.onAccentSoft,
      bar: colors.primary,
    },
    mendekati: {
      label: 'Mendekati Batas',
      bg: isDark ? 'rgba(229, 169, 76, 0.18)' : '#FEF3C7',
      text: isDark ? colors.warning : '#92400E',
      bar: colors.warning,
    },
    melebihi: {
      label: 'Melebihi Budget',
      bg: isDark ? 'rgba(224, 108, 96, 0.18)' : '#FDECEC',
      text: colors.danger,
      bar: colors.danger,
    },
  };

  const { usage, category } = budget;
  const meta = statusMeta[usage.status];
  const barWidth = Math.min(100, Math.max(0, usage.percentage));
  const title = category ? category.name : 'Budget Bulanan Keseluruhan';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${title}`}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <Card style={styles.card}>
        <View style={styles.topRow}>
          <View style={styles.titleRow}>
            {category ? (
              <View style={[styles.colorDot, { backgroundColor: category.color }]} />
            ) : null}
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
          </View>

          <View style={styles.rightMeta}>
            <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
              <Text style={[styles.statusText, { color: meta.text }]}>
                {meta.label}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textSecondary} />
          </View>
        </View>

        <View style={styles.amountsRow}>
          <Text style={styles.spentText}>
            Terpakai {formatCurrency(usage.spent, hideNominal)}
          </Text>
          <Text style={styles.limitText}>
            dari {formatCurrency(budget.amount, hideNominal)}
          </Text>
        </View>

        <View style={styles.barTrack}>
          <View
            style={[
              styles.barFill,
              { width: `${barWidth}%`, backgroundColor: meta.bar },
            ]}
          />
        </View>

        <View style={styles.bottomRow}>
          <Text
            style={[
              styles.remainingText,
              usage.remaining < 0 && styles.overText,
            ]}
          >
            {usage.remaining >= 0
              ? `Sisa ${formatCurrency(usage.remaining, hideNominal)}`
              : `Lebih ${formatCurrency(Math.abs(usage.remaining), hideNominal)}`}
          </Text>
          <Text style={styles.percentText}>{usage.percentage}%</Text>
        </View>
      </Card>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    pressed: {
      opacity: 0.88,
    },
    card: {
      gap: spacing.sm,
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
      gap: spacing.sm,
    },
    colorDot: {
      width: 10,
      height: 10,
      borderRadius: radius.full,
    },
    title: {
      flex: 1,
      ...typography.subheading,
      color: colors.textPrimary,
    },
    rightMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    statusBadge: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
      borderRadius: radius.full,
    },
    statusText: {
      ...typography.caption,
      fontSize: 11,
      fontWeight: '700',
    },
    amountsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      gap: spacing.xs,
    },
    spentText: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    limitText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    barTrack: {
      height: 10,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      borderRadius: radius.full,
    },
    bottomRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    remainingText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.primary,
    },
    overText: {
      color: colors.danger,
    },
    percentText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
    },
  });
}
