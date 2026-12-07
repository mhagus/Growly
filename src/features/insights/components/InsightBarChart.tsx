import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

import type { HabitChartBar } from '../types';

export interface InsightBarChartProps {
  bars: HabitChartBar[];
}

const CHART_HEIGHT = 112;

/**
 * Lightweight bar chart component.
 */
export function InsightBarChart({ bars }: InsightBarChartProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const maxValue = Math.max(
    1,
    ...bars.map((bar) => Math.max(bar.value, bar.scheduledCount)),
  );

  return (
    <View style={styles.container}>
      <View style={styles.barsRow}>
        {bars.map((bar) => {
          const ratio = Math.min(1, Math.max(0, bar.value / maxValue));
          const fillHeight =
            bar.value > 0 ? Math.max(10, Math.round(ratio * CHART_HEIGHT)) : 0;

          return (
            <View key={bar.key} style={styles.column}>
              <Text
                style={[
                  styles.valueLabel,
                  bar.value === 0 && styles.valueLabelMuted,
                ]}
              >
                {bar.value}
              </Text>

              <View
                style={[
                  styles.track,
                  bar.isCurrent && styles.trackCurrent,
                ]}
              >
                <View
                  style={[
                    styles.fill,
                    { height: fillHeight },
                    bar.isCurrent && styles.fillCurrent,
                  ]}
                />
              </View>

              <Text
                style={[
                  styles.axisLabel,
                  bar.isCurrent && styles.axisLabelCurrent,
                ]}
              >
                {bar.label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      paddingTop: spacing.xs,
    },
    barsRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: spacing.xs,
    },
    column: {
      flex: 1,
      alignItems: 'center',
      gap: spacing.xs,
    },
    valueLabel: {
      ...typography.caption,
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
    },
    valueLabelMuted: {
      color: colors.textSecondary,
      fontWeight: '500',
    },
    track: {
      width: '78%',
      maxWidth: 30,
      height: CHART_HEIGHT,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.md,
      justifyContent: 'flex-end',
      overflow: 'hidden',
    },
    trackCurrent: {
      borderWidth: 1.5,
      borderColor: colors.primary,
    },
    fill: {
      width: '100%',
      backgroundColor: colors.primary,
      borderRadius: radius.sm,
    },
    fillCurrent: {
      backgroundColor: colors.primary,
    },
    axisLabel: {
      ...typography.caption,
      fontSize: 11,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    axisLabelCurrent: {
      color: colors.primary,
      fontWeight: '700',
    },
  });
}
