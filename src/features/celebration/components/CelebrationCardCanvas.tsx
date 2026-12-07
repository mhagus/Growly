import { type ComponentRef, forwardRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  CheckCircle2,
  Flame,
  PiggyBank,
  Sprout,
  Target,
} from 'lucide-react-native';

import { formatCurrency } from '@/features/finance/utils/financeUtils';
import { formatLocalDateId } from '@/features/goals/utils/goalUtils';
import { colors, radius, spacing, typography } from '@/theme/tokens';

import type {
  CelebrationCardOptions,
  CelebrationPayload,
  CelebrationTemplateId,
  CelebrationType,
} from '../types';

export interface CelebrationCardCanvasProps {
  payload: CelebrationPayload;
  options: CelebrationCardOptions;
}

const TYPE_META: Record<
  CelebrationType,
  { badge: string; icon: typeof Sprout }
> = {
  daily_wins: { badge: 'DAILY WINS', icon: CheckCircle2 },
  streak_milestone: { badge: 'STREAK MILESTONE', icon: Flame },
  goal_completed: { badge: 'GOAL COMPLETED', icon: Target },
  financial_achievement: { badge: 'FINANCIAL ACHIEVEMENT', icon: PiggyBank },
};

interface TemplateTheme {
  outerBg: string;
  outerBorder: string;
  panelBg: string;
  panelBorder: string;
  brandText: string;
  typePillBg: string;
  typePillText: string;
  iconBg: string;
  iconColor: string;
  metricText: string;
  titleText: string;
  subtitleText: string;
  noteBg: string;
  noteText: string;
  footerText: string;
  divider: string;
}

const TEMPLATE_THEMES: Record<CelebrationTemplateId, TemplateTheme> = {
  minimal: {
    outerBg: colors.surface,
    outerBorder: colors.accent,
    panelBg: colors.background,
    panelBorder: 'rgba(23, 60, 48, 0.08)',
    brandText: colors.primary,
    typePillBg: colors.accent,
    typePillText: colors.primary,
    iconBg: colors.surface,
    iconColor: colors.primary,
    metricText: colors.primary,
    titleText: colors.textPrimary,
    subtitleText: colors.textSecondary,
    noteBg: colors.surface,
    noteText: colors.primary,
    footerText: colors.textSecondary,
    divider: colors.border,
  },
  premium_dark: {
    outerBg: '#10261F',
    outerBorder: 'rgba(221, 233, 213, 0.25)',
    panelBg: '#173C30',
    panelBorder: 'rgba(221, 233, 213, 0.22)',
    brandText: colors.accent,
    typePillBg: 'rgba(221, 233, 213, 0.16)',
    typePillText: colors.accent,
    iconBg: colors.accent,
    iconColor: colors.primary,
    metricText: colors.accent,
    titleText: colors.surface,
    subtitleText: 'rgba(255, 255, 255, 0.78)',
    noteBg: 'rgba(16, 38, 31, 0.55)',
    noteText: colors.accent,
    footerText: 'rgba(221, 233, 213, 0.78)',
    divider: 'rgba(221, 233, 213, 0.2)',
  },
  soft: {
    outerBg: colors.accent,
    outerBorder: 'rgba(23, 60, 48, 0.14)',
    panelBg: colors.background,
    panelBorder: 'rgba(23, 60, 48, 0.1)',
    brandText: colors.primary,
    typePillBg: colors.primary,
    typePillText: colors.surface,
    iconBg: colors.accent,
    iconColor: colors.primary,
    metricText: colors.primary,
    titleText: colors.primary,
    subtitleText: colors.textSecondary,
    noteBg: colors.surface,
    noteText: colors.primary,
    footerText: colors.primary,
    divider: 'rgba(23, 60, 48, 0.12)',
  },
};

function resolveFinancialDisplay(
  payload: CelebrationPayload,
  options: CelebrationCardOptions,
): { metric: string; title: string; subtitle: string } {
  const pct = payload.financialPercentage ?? 100;

  if (options.financialPrivacyMode === 'hidden') {
    return {
      metric: 'Target Tercapai',
      title: 'Pencapaian Tabungan',
      subtitle: 'Nominal & detail disembunyikan',
    };
  }

  if (options.financialPrivacyMode === 'show_amount') {
    const current = payload.financialCurrentAmount ?? 0;
    const target = payload.financialTargetAmount ?? 0;
    return {
      metric: formatCurrency(current, false),
      title: payload.title,
      subtitle: `Target ${formatCurrency(target, false)} (${pct}%)`,
    };
  }

  // Default: percentage_only
  return {
    metric: `${pct}% Tercapai`,
    title: payload.title,
    subtitle: payload.subtitle ?? 'Target Tabungan Terpenuhi',
  };
}

/**
 * 4:5 shareable celebration card canvas supporting 3 Growly templates and financial privacy.
 * Always rendered inside a View with collapsable={false} for reliable view-shot capture.
 */
export const CelebrationCardCanvas = forwardRef<
  ComponentRef<typeof View>,
  CelebrationCardCanvasProps
>(function CelebrationCardCanvas({ payload, options }, ref) {
  const theme = TEMPLATE_THEMES[options.templateId];
  const meta = TYPE_META[payload.type];
  const AchievementIcon = meta.icon;

  const isFinancial = payload.type === 'financial_achievement';
  const resolved = isFinancial
    ? resolveFinancialDisplay(payload, options)
    : {
        metric: payload.metricValue,
        title: payload.title,
        subtitle: payload.subtitle ?? payload.metricLabel ?? '',
      };

  const formattedDate = formatLocalDateId(payload.achievedAt);
  const displayName = options.customUserName.trim();
  const showName = options.showUserName && Boolean(displayName);
  const showDate = options.showDate && Boolean(formattedDate);

  return (
    <View
      ref={ref}
      collapsable={false}
      style={[
        styles.outerCard,
        {
          backgroundColor: theme.outerBg,
          borderColor: theme.outerBorder,
        },
      ]}
    >
      {/* Subtle organic decorative circles for Soft & Premium Dark */}
      {options.templateId === 'soft' ? (
        <>
          <View style={styles.softDecorTopRight} />
          <View style={styles.softDecorBottomLeft} />
        </>
      ) : null}

      {options.templateId === 'premium_dark' ? (
        <View style={styles.darkDecorRing} />
      ) : null}

      {/* Header */}
      <View style={styles.cardHeader}>
        <View style={styles.brandRow}>
          <Sprout size={18} color={theme.brandText} />
          <Text style={[styles.brandName, { color: theme.brandText }]}>
            Growly
          </Text>
        </View>

        <View
          style={[styles.typeBadge, { backgroundColor: theme.typePillBg }]}
        >
          <Text style={[styles.typeBadgeText, { color: theme.typePillText }]}>
            {meta.badge}
          </Text>
        </View>
      </View>

      {/* Center Highlight Panel */}
      <View
        style={[
          styles.centerPanel,
          {
            backgroundColor: theme.panelBg,
            borderColor: theme.panelBorder,
          },
        ]}
      >
        <View style={[styles.iconCircle, { backgroundColor: theme.iconBg }]}>
          <AchievementIcon size={30} color={theme.iconColor} />
        </View>

        <Text
          style={[styles.metricHighlight, { color: theme.metricText }]}
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          {resolved.metric}
        </Text>

        <Text
          style={[styles.achievementTitle, { color: theme.titleText }]}
          numberOfLines={2}
        >
          {resolved.title}
        </Text>

        {resolved.subtitle ? (
          <Text
            style={[styles.achievementSubtitle, { color: theme.subtitleText }]}
            numberOfLines={2}
          >
            {resolved.subtitle}
          </Text>
        ) : null}

        {options.reflectionNote.trim() ? (
          <View style={[styles.quoteBox, { backgroundColor: theme.noteBg }]}>
            <Text style={[styles.quoteText, { color: theme.noteText }]}>
              “{options.reflectionNote.trim()}”
            </Text>
          </View>
        ) : null}
      </View>

      {/* Footer */}
      <View style={[styles.footer, { borderTopColor: theme.divider }]}>
        {showName || showDate ? (
          <View style={styles.metaRow}>
            <Text
              style={[styles.metaText, { color: theme.footerText }]}
              numberOfLines={1}
            >
              {showName ? displayName : ''}
            </Text>
            <Text style={[styles.metaText, { color: theme.footerText }]}>
              {showDate ? formattedDate : ''}
            </Text>
          </View>
        ) : null}

        <Text style={[styles.tagline, { color: theme.footerText }]}>
          Build habits. Grow your life.
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outerCard: {
    width: '100%',
    maxWidth: 340,
    aspectRatio: 4 / 5,
    borderRadius: 24,
    borderWidth: 2,
    padding: spacing.lg,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  softDecorTopRight: {
    position: 'absolute',
    top: -40,
    right: -36,
    width: 140,
    height: 140,
    borderRadius: 999,
    backgroundColor: 'rgba(23, 60, 48, 0.08)',
  },
  softDecorBottomLeft: {
    position: 'absolute',
    bottom: -48,
    left: -36,
    width: 150,
    height: 150,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
  darkDecorRing: {
    position: 'absolute',
    top: -60,
    right: -50,
    width: 180,
    height: 180,
    borderRadius: 999,
    borderWidth: 24,
    borderColor: 'rgba(221, 233, 213, 0.06)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandName: {
    ...typography.subheading,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  typeBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  typeBadgeText: {
    ...typography.label,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  centerPanel: {
    flex: 1,
    marginVertical: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  metricHighlight: {
    ...typography.title,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700',
    textAlign: 'center',
  },
  achievementTitle: {
    ...typography.heading,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  achievementSubtitle: {
    ...typography.caption,
    fontSize: 13,
    textAlign: 'center',
  },
  quoteBox: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    width: '100%',
  },
  quoteText: {
    ...typography.caption,
    fontStyle: 'italic',
    textAlign: 'center',
    lineHeight: 18,
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: spacing.sm,
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  metaText: {
    ...typography.caption,
    fontWeight: '600',
  },
  tagline: {
    ...typography.label,
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
});
