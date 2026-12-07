import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatCurrency } from '@/features/finance';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

import type { CategoryBreakdownItem } from '../types';

export interface CategoryBreakdownListProps {
  items: CategoryBreakdownItem[];
  hideNominal: boolean;
}

export function CategoryBreakdownList({
  items,
  hideNominal,
}: CategoryBreakdownListProps) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.list}>
      {items.map((item) => {
        const clampedPct = Math.min(100, Math.max(0, item.percentage));
        const itemColor =
          isDark && item.color.toUpperCase() === '#173C30'
            ? colors.primary
            : item.color;

        return (
          <View
            key={item.categoryId ?? item.name}
            style={styles.row}
          >
            <View style={styles.topLine}>
              <View style={styles.nameWrap}>
                <View style={[styles.dot, { backgroundColor: itemColor }]} />
                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>
              </View>

              <View style={styles.valuesWrap}>
                <Text style={styles.amount}>
                  {formatCurrency(item.amount, hideNominal)}
                </Text>
                <View style={styles.pctBadge}>
                  <Text style={styles.pctText}>{item.percentage}%</Text>
                </View>
              </View>
            </View>

            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  {
                    width: `${clampedPct}%`,
                    backgroundColor: itemColor,
                  },
                ]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    list: {
      gap: spacing.md,
    },
    row: {
      gap: spacing.xs,
    },
    topLine: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    nameWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: radius.full,
    },
    name: {
      flex: 1,
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    valuesWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    amount: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    pctBadge: {
      backgroundColor: colors.accentSoft,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    pctText: {
      ...typography.label,
      fontSize: 11,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
    track: {
      height: 8,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    fill: {
      height: '100%',
      borderRadius: radius.full,
    },
  });
}
