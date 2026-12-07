import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Flame, Sparkles, Target, Wallet } from 'lucide-react-native';

import { Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

import type { ReflectiveInsightDomain, ReflectiveInsightItem } from '../types';

export interface InsightReflectiveCardProps {
  item: ReflectiveInsightItem;
}

const DOMAIN_META: Record<
  ReflectiveInsightDomain,
  { label: string; icon: typeof Sparkles }
> = {
  habit: { label: 'Habit', icon: Flame },
  goal: { label: 'Goals', icon: Target },
  finance: { label: 'Finance', icon: Wallet },
  general: { label: 'Umum', icon: Sparkles },
};

export function InsightReflectiveCard({ item }: InsightReflectiveCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const meta = DOMAIN_META[item.domain];
  const IconComponent = meta.icon;
  const isPositive = item.tone === 'positive';

  return (
    <Card
      variant={isPositive ? 'accent' : 'default'}
      style={styles.card}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.iconCircle,
            isPositive ? styles.iconCirclePositive : styles.iconCircleDefault,
          ]}
        >
          <IconComponent
            size={16}
            color={isPositive ? colors.primary : colors.onAccentSoft}
          />
        </View>

        <View style={styles.titleWrap}>
          <Text style={styles.title}>{item.title}</Text>
        </View>

        <View
          style={[
            styles.domainPill,
            isPositive ? styles.domainPillPositive : styles.domainPillDefault,
          ]}
        >
          <Text
            style={[
              styles.domainText,
              { color: isPositive ? colors.primary : colors.onAccentSoft },
            ]}
          >
            {meta.label}
          </Text>
        </View>
      </View>

      <Text style={styles.message}>{item.message}</Text>
    </Card>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      gap: spacing.sm,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    iconCircle: {
      width: 32,
      height: 32,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconCirclePositive: {
      backgroundColor: colors.surface,
    },
    iconCircleDefault: {
      backgroundColor: colors.accentSoft,
    },
    titleWrap: {
      flex: 1,
    },
    title: {
      ...typography.subheading,
      color: colors.primary,
    },
    domainPill: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    domainPillPositive: {
      backgroundColor: colors.surface,
    },
    domainPillDefault: {
      backgroundColor: colors.accentSoft,
    },
    domainText: {
      ...typography.label,
      fontSize: 11,
      fontWeight: '700',
    },
    message: {
      ...typography.body,
      color: colors.textPrimary,
      lineHeight: 21,
    },
  });
}
