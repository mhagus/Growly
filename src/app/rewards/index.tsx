import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronRight,
  Flame,
  Lock,
  PiggyBank,
  Share2,
  Sparkles,
  Sprout,
  Target,
  Trophy,
  Wallet,
  Zap,
} from 'lucide-react-native';

import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  ScreenContainer,
} from '@/components/ui';
import {
  useGamificationOverview,
  type BadgeIconName,
} from '@/features/gamification';
import { formatLocalDateId } from '@/features/goals';
import { getLocalDateString } from '@/features/habits';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

const BADGE_ICONS: Record<BadgeIconName, typeof Award> = {
  Sprout,
  Flame,
  Zap,
  CheckCircle2,
  Target,
  Wallet,
  PiggyBank,
  Award,
};

const SOURCE_LABELS: Record<string, string> = {
  habit: 'Habit',
  goal: 'Goal',
  finance: 'Finance',
  badge: 'Badge',
  challenge: 'Challenge',
};

function formatEventDateTime(isoString: string): string {
  if (!isoString) {
    return '';
  }
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  const localDate = formatLocalDateId(getLocalDateString(parsed)) ?? '';
  const hh = String(parsed.getHours()).padStart(2, '0');
  const mm = String(parsed.getMinutes()).padStart(2, '0');
  return `${localDate} · ${hh}:${mm}`;
}

export default function RewardsScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const { overview, isLoading, isRefreshing, error, refresh, retry } =
    useGamificationOverview();

  return (
    <ScreenContainer
      scrollable
      refreshing={isRefreshing}
      onRefresh={() => void refresh()}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          style={styles.backButton}
        >
          <ArrowLeft size={22} color={colors.primary} />
        </Pressable>

        <Text style={styles.headerTitle}>Rewards & Achievements</Text>

        <View style={styles.headerSpacer} />
      </View>

      {isLoading ? (
        <LoadingState fullScreen message="Memuat pencapaianmu..." />
      ) : error || !overview ? (
        <Card style={styles.stateCard}>
          <ErrorState
            title="Gagal Memuat Rewards"
            message={error ?? 'Data pencapaian tidak tersedia.'}
            onRetry={() => void retry()}
          />
        </Card>
      ) : (
        <View style={styles.content}>
          {/* 1. Level & XP Card */}
          <Card variant="accent" style={styles.levelCard}>
            <View style={styles.levelTopRow}>
              <View style={styles.levelIdentity}>
                <View style={styles.trophyCircle}>
                  <Trophy size={24} color={colors.primary} />
                </View>
                <View>
                  <Text style={styles.levelTitleTag}>
                    {overview.levelProgress.levelTitle}
                  </Text>
                  <Text style={styles.levelNumber}>
                    Level {overview.levelProgress.level}
                  </Text>
                </View>
              </View>

              <View style={styles.totalXpBadge}>
                <Text style={styles.totalXpText}>{overview.rewards.xp} XP</Text>
              </View>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${overview.levelProgress.progressPercentage}%` },
                ]}
              />
            </View>

            <View style={styles.levelProgressFooter}>
              <Text style={styles.progressHint}>
                {overview.levelProgress.currentLevelXp} /{' '}
                {overview.levelProgress.nextLevelXp} XP
              </Text>
              <Text style={styles.progressHint}>
                {overview.levelProgress.xpToNextLevel} XP lagi ke Level{' '}
                {overview.levelProgress.level + 1}
              </Text>
            </View>

            <View style={styles.miniStatsRow}>
              <View style={styles.miniStatBox}>
                <Flame size={16} color={colors.primary} />
                <Text style={styles.miniStatText}>
                  Streak terbaik: {overview.rewards.current_streak} hari
                </Text>
              </View>

              <View style={styles.miniStatBox}>
                <Award size={16} color={colors.primary} />
                <Text style={styles.miniStatText}>
                  {overview.unlockedBadgesCount}/{overview.badges.length} Badge
                </Text>
              </View>
            </View>
          </Card>

          {/* Celebration Cards Shortcut */}
          <Pressable
            onPress={() => router.push('/celebration')}
            accessibilityRole="button"
            accessibilityLabel="Buka Galeri Celebration Cards"
            style={({ pressed }) => [pressed && styles.pressedCard]}
          >
            <Card style={styles.celebrationShortcutCard}>
              <View style={styles.celebrationShortcutRow}>
                <View style={styles.celebrationIconBox}>
                  <Share2 size={20} color={colors.onAccentSoft} />
                </View>
                <View style={styles.celebrationTextWrap}>
                  <Text style={styles.celebrationTitle}>Celebration Cards</Text>
                  <Text style={styles.celebrationSubtitle}>
                    Lihat, kustomisasi, dan bagikan kartu pencapaianmu
                  </Text>
                </View>
                <ChevronRight size={18} color={colors.textSecondary} />
              </View>
            </Card>
          </Pressable>

          {/* 2. Weekly Challenges */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Challenge Minggu Ini</Text>
              <Text style={styles.sectionCaption}>
                {formatLocalDateId(overview.weekStartDate)} –{' '}
                {formatLocalDateId(overview.weekEndDate)} · Reset Senin
              </Text>
            </View>

            <View style={styles.stack}>
              {overview.challenges.map((challenge) => {
                const percent = Math.min(
                  100,
                  Math.round((challenge.current / challenge.target) * 100),
                );
                return (
                  <Card
                    key={challenge.code}
                    style={[
                      styles.challengeCard,
                      challenge.completed && styles.challengeCardDone,
                    ]}
                  >
                    <View style={styles.challengeTop}>
                      <View style={styles.challengeTextWrap}>
                        <Text style={styles.challengeTitle}>
                          {challenge.title}
                        </Text>
                        <Text style={styles.challengeDesc}>
                          {challenge.description}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.challengeBadge,
                          challenge.completed
                            ? styles.challengeBadgeDone
                            : styles.challengeBadgeProgress,
                        ]}
                      >
                        <Text
                          style={[
                            styles.challengeBadgeText,
                            challenge.completed && styles.challengeBadgeTextDone,
                          ]}
                        >
                          {challenge.completed
                            ? `Tercapai +${challenge.xpReward} XP`
                            : `+${challenge.xpReward} XP`}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.challengeProgressRow}>
                      <View style={styles.challengeBarTrack}>
                        <View
                          style={[
                            styles.challengeBarFill,
                            { width: `${percent}%` },
                          ]}
                        />
                      </View>
                      <Text style={styles.challengeCount}>
                        {challenge.current}/{challenge.target}
                      </Text>
                    </View>
                  </Card>
                );
              })}
            </View>
          </View>

          {/* 3. Badges Grid */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Koleksi Badge</Text>
              <Text style={styles.sectionCaption}>
                {overview.unlockedBadgesCount} dari {overview.badges.length} terbuka
              </Text>
            </View>

            <View style={styles.badgesGrid}>
              {overview.badges.map((badge) => {
                const IconComponent = BADGE_ICONS[badge.icon];
                const unlockedDateLabel = badge.unlockedAt
                  ? formatLocalDateId(getLocalDateString(new Date(badge.unlockedAt)))
                  : null;

                return (
                  <Card
                    key={badge.code}
                    style={[
                      styles.badgeCard,
                      !badge.unlocked && styles.badgeCardLocked,
                    ]}
                  >
                    <View style={styles.badgeTopRow}>
                      <View
                        style={[
                          styles.badgeIconCircle,
                          badge.unlocked
                            ? styles.badgeIconUnlocked
                            : styles.badgeIconLocked,
                        ]}
                      >
                        <IconComponent
                          size={22}
                          color={
                            badge.unlocked
                              ? colors.onAccentSoft
                              : colors.textSecondary
                          }
                        />
                      </View>

                      {badge.unlocked ? (
                        <View style={styles.badgeXpPill}>
                          <Text style={styles.badgeXpText}>
                            +{badge.xpReward} XP
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.lockPill}>
                          <Lock size={12} color={colors.textSecondary} />
                        </View>
                      )}
                    </View>

                    <Text style={styles.badgeTitle}>{badge.title}</Text>
                    <Text style={styles.badgeDesc}>{badge.description}</Text>

                    <Text style={styles.badgeFooter}>
                      {badge.unlocked && unlockedDateLabel
                        ? `Terbuka ${unlockedDateLabel}`
                        : `Reward +${badge.xpReward} XP`}
                    </Text>
                  </Card>
                );
              })}
            </View>
          </View>

          {/* 4. Recent XP History */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Riwayat XP Terbaru</Text>
              <Text style={styles.sectionCaption}>20 aktivitas terakhir</Text>
            </View>

            {overview.recentEvents.length === 0 ? (
              <Card style={styles.stateCard}>
                <EmptyState
                  icon={<Sparkles size={32} color={colors.primary} />}
                  title="Belum ada riwayat XP"
                  description="Mulai check-in habit, selesaikan milestone, atau catat keuangan untuk mengumpulkan XP pertamamu."
                />
              </Card>
            ) : (
              <Card padded={false} style={styles.historyCard}>
                {overview.recentEvents.map((event, idx) => {
                  const sourceLabel =
                    SOURCE_LABELS[event.source_type] ?? event.source_type;
                  return (
                    <View
                      key={event.id}
                      style={[
                        styles.historyRow,
                        idx > 0 && styles.historyDivider,
                      ]}
                    >
                      <View style={styles.historyInfo}>
                        <Text style={styles.historyTitle} numberOfLines={1}>
                          {event.title}
                        </Text>
                        <Text style={styles.historyMeta}>
                          {sourceLabel} · {formatEventDateTime(event.created_at)}
                        </Text>
                      </View>

                      <View style={styles.historyXpPill}>
                        <Text style={styles.historyXpText}>
                          +{event.xp_amount} XP
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </Card>
            )}
          </View>
        </View>
      )}
    </ScreenContainer>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.lg,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      ...typography.heading,
      color: colors.primary,
    },
    headerSpacer: {
      width: 44,
    },
    stateCard: {
      padding: 0,
    },
    content: {
      gap: spacing.xl,
      paddingBottom: spacing.xl,
    },
    levelCard: {
      gap: spacing.md,
    },
    levelTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    levelIdentity: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    trophyCircle: {
      width: 48,
      height: 48,
      borderRadius: radius.full,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    levelTitleTag: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
    levelNumber: {
      ...typography.title,
      fontSize: 24,
      color: colors.onAccentSoft,
    },
    totalXpBadge: {
      backgroundColor: colors.primary,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radius.full,
    },
    totalXpText: {
      ...typography.body,
      fontWeight: '700',
      color: colors.onPrimary,
    },
    progressTrack: {
      height: 12,
      backgroundColor: isDark
        ? 'rgba(213, 232, 220, 0.16)'
        : 'rgba(23, 60, 48, 0.14)',
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: radius.full,
    },
    levelProgressFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    progressHint: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.onAccentSoft,
    },
    miniStatsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    miniStatBox: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    miniStatText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.primary,
      flexShrink: 1,
    },
    pressedCard: {
      opacity: 0.88,
    },
    celebrationShortcutCard: {
      padding: spacing.md,
    },
    celebrationShortcutRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    celebrationIconBox: {
      width: 42,
      height: 42,
      borderRadius: radius.full,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    celebrationTextWrap: {
      flex: 1,
      gap: 2,
    },
    celebrationTitle: {
      ...typography.subheading,
      color: colors.primary,
    },
    celebrationSubtitle: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    section: {
      gap: spacing.md,
    },
    sectionHeader: {
      gap: 2,
    },
    sectionTitle: {
      ...typography.heading,
      color: colors.textPrimary,
    },
    sectionCaption: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    stack: {
      gap: spacing.sm,
    },
    challengeCard: {
      gap: spacing.sm,
    },
    challengeCardDone: {
      backgroundColor: isDark ? colors.surfaceElevated : '#FAFDF8',
      borderColor: isDark ? colors.primary : 'rgba(23, 60, 48, 0.25)',
    },
    challengeTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    challengeTextWrap: {
      flex: 1,
      gap: 2,
    },
    challengeTitle: {
      ...typography.subheading,
      color: colors.textPrimary,
    },
    challengeDesc: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    challengeBadge: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: radius.full,
    },
    challengeBadgeProgress: {
      backgroundColor: colors.accentSoft,
    },
    challengeBadgeDone: {
      backgroundColor: colors.primary,
    },
    challengeBadgeText: {
      ...typography.caption,
      fontSize: 11,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
    challengeBadgeTextDone: {
      color: colors.onPrimary,
    },
    challengeProgressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    challengeBarTrack: {
      flex: 1,
      height: 8,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    challengeBarFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: radius.full,
    },
    challengeCount: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.primary,
      minWidth: 32,
      textAlign: 'right',
    },
    badgesGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    badgeCard: {
      width: '48.5%',
      padding: spacing.md,
      gap: spacing.xs,
    },
    badgeCardLocked: {
      opacity: 0.72,
      backgroundColor: isDark ? colors.surfaceElevated : '#F9F8F5',
    },
    badgeTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    badgeIconCircle: {
      width: 42,
      height: 42,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeIconUnlocked: {
      backgroundColor: colors.accentSoft,
    },
    badgeIconLocked: {
      backgroundColor: colors.border,
    },
    badgeXpPill: {
      backgroundColor: colors.accentSoft,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    badgeXpText: {
      ...typography.label,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
    lockPill: {
      width: 24,
      height: 24,
      borderRadius: radius.full,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeTitle: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    badgeDesc: {
      ...typography.caption,
      color: colors.textSecondary,
      lineHeight: 16,
      flex: 1,
    },
    badgeFooter: {
      ...typography.label,
      fontSize: 11,
      fontWeight: '600',
      color: colors.primary,
      marginTop: spacing.xs,
    },
    historyCard: {
      overflow: 'hidden',
    },
    historyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    historyDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    historyInfo: {
      flex: 1,
      gap: 2,
    },
    historyTitle: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    historyMeta: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    historyXpPill: {
      backgroundColor: colors.accentSoft,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: radius.full,
    },
    historyXpText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
  });
}
