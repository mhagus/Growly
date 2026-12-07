import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
  Trophy,
  Wallet,
} from 'lucide-react-native';

import { Button, Card, ErrorState, LoadingState, ScreenContainer } from '@/components/ui';
import { useAuth } from '@/features/auth';
import {
  formatCurrency,
  formatPeriodMonthLabel,
  getCurrentPeriodMonth,
  useBudgets,
  useFinanceOverview,
  useFinancePrivacy,
  useSavingsGoals,
} from '@/features/finance';
import { getLevelProgress } from '@/features/gamification';
import { getDeadlineMeta, useGoals } from '@/features/goals';
import { useHabits } from '@/features/habits';
import { useInsights } from '@/features/insights';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

export default function DashboardScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const {
    user,
    profile,
    rewards,
    badgeCount,
    isRefreshingUserData,
    userDataError,
    refreshUserData,
  } = useAuth();

  const {
    habits,
    scheduledTodayHabits,
    scheduledTodayCount,
    completedTodayCount,
    todayProgressPercent,
    isLoading: isLoadingHabits,
    isRefreshing: isRefreshingHabits,
    error: habitsError,
    refresh: refreshHabits,
    retry: retryHabits,
  } = useHabits();

  const {
    goals,
    activeGoals,
    activeCount: activeGoalsCount,
    completedCount: completedGoalsCount,
    isLoading: isLoadingGoals,
    isRefreshing: isRefreshingGoals,
    error: goalsError,
    refresh: refreshGoals,
    retry: retryGoals,
  } = useGoals();

  const currentPeriodMonth = getCurrentPeriodMonth();
  const { hideNominal, togglePrivacy } = useFinancePrivacy();

  const {
    transactions: monthTransactions,
    summary: financeSummary,
    isLoading: isLoadingFinance,
    isRefreshing: isRefreshingFinance,
    error: financeError,
    refresh: refreshFinance,
    retry: retryFinance,
  } = useFinanceOverview(currentPeriodMonth);

  const {
    overallBudget,
    isRefreshing: isRefreshingBudgets,
    refresh: refreshBudgets,
  } = useBudgets(currentPeriodMonth);

  const {
    activeCount: activeSavingsCount,
    isRefreshing: isRefreshingSavings,
    refresh: refreshSavings,
  } = useSavingsGoals();

  const {
    snapshot: weeklyInsights,
    isLoading: isLoadingInsights,
    isRefreshing: isRefreshingInsights,
    error: insightsError,
    refresh: refreshInsights,
    refetch: refetchInsights,
  } = useInsights('weekly');

  const metadataName =
    typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : null;
  const displayName = profile?.full_name?.trim() || metadataName || 'Sahabat Growly';

  const xp = rewards?.xp ?? 0;
  const currentStreak = rewards?.current_streak ?? 0;
  const levelProgress = getLevelProgress(xp);

  const previewGoals = [...activeGoals]
    .sort((a, b) => {
      if (a.target_date && b.target_date) {
        return a.target_date.localeCompare(b.target_date);
      }
      if (a.target_date) {
        return -1;
      }
      if (b.target_date) {
        return 1;
      }
      return 0;
    })
    .slice(0, 2);

  const handleRefreshAll = async () => {
    await Promise.all([
      refreshUserData(),
      refreshHabits(),
      refreshGoals(),
      refreshFinance(),
      refreshBudgets(),
      refreshSavings(),
      refreshInsights(),
    ]);
  };

  if (isRefreshingUserData && !profile && !rewards) {
    return (
      <ScreenContainer>
        <LoadingState fullScreen message="Memuat ringkasan harianmu..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      scrollable
      refreshing={
        isRefreshingUserData ||
        isRefreshingHabits ||
        isRefreshingGoals ||
        isRefreshingFinance ||
        isRefreshingBudgets ||
        isRefreshingSavings ||
        isRefreshingInsights
      }
      onRefresh={() => void handleRefreshAll()}
    >
      <View style={styles.header}>
        <View style={styles.greetingPill}>
          <Sparkles size={14} color={colors.onAccentSoft} />
          <Text style={styles.greetingPillText}>Hari baru untuk bertumbuh</Text>
        </View>
        <Text style={styles.greetingTitle}>Halo, {displayName}!</Text>
        <Text style={styles.greetingSubtitle}>
          Siap menjaga progres kecil yang konsisten hari ini?
        </Text>
      </View>

      {userDataError ? (
        <Card style={styles.errorCard}>
          <ErrorState
            title="Gagal Memuat Data"
            message={userDataError}
            onRetry={() => void refreshUserData()}
            retrying={isRefreshingUserData}
          />
        </Card>
      ) : null}

      <Pressable
        onPress={() => router.push('/rewards')}
        accessibilityRole="button"
        accessibilityLabel="Buka Rewards dan Achievements"
        style={({ pressed }) => [pressed && styles.pressedCard]}
      >
        <Card variant="accent" style={styles.rewardsCard}>
          <View style={styles.rewardsTop}>
            <View style={styles.levelBadgeRow}>
              <View style={styles.trophyCircle}>
                <Trophy size={22} color={colors.primary} />
              </View>
              <View>
                <Text style={styles.rewardsLabel}>
                  {levelProgress.levelTitle}
                </Text>
                <Text style={styles.levelTitle}>
                  Level {levelProgress.level}
                </Text>
              </View>
            </View>
            <View style={styles.rewardsRightRow}>
              <View style={styles.xpPill}>
                <Text style={styles.xpPillText}>{xp} XP</Text>
              </View>
              <ChevronRight size={18} color={colors.onAccentSoft} />
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${levelProgress.progressPercentage}%` },
              ]}
            />
          </View>

          <View style={styles.rewardsMetaRow}>
            <Text style={styles.progressHint}>
              {levelProgress.currentLevelXp} / {levelProgress.nextLevelXp} XP
              menuju Level {levelProgress.level + 1}
            </Text>
          </View>

          <View style={styles.rewardsPillsRow}>
            <View style={styles.rewardsSubPill}>
              <Flame size={13} color={colors.primary} />
              <Text style={styles.rewardsSubPillText}>
                Streak {currentStreak} hari
              </Text>
            </View>
            <View style={styles.rewardsSubPill}>
              <Award size={13} color={colors.primary} />
              <Text style={styles.rewardsSubPillText}>
                {badgeCount} Badge
              </Text>
            </View>
          </View>
        </Card>
      </Pressable>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Ringkasan Hari Ini</Text>
        <Text style={styles.sectionCaption}>Aktivitas & rencana</Text>
      </View>

      <View style={styles.previewList}>
        {/* Weekly Insights Summary Card */}
        <Card style={styles.previewCard}>
          <Pressable
            onPress={() => router.push('/insights')}
            accessibilityRole="button"
            accessibilityLabel="Buka Insights Minggu Ini"
            style={({ pressed }) => [
              styles.previewHeader,
              pressed && styles.pressedCard,
            ]}
          >
            <View style={styles.previewTitleRow}>
              <View style={styles.previewIconBox}>
                <BarChart3 size={20} color={colors.onAccentSoft} />
              </View>
              <Text style={styles.previewTitle}>Insights Minggu Ini</Text>
            </View>

            <View style={styles.previewMetaRow}>
              {weeklyInsights ? (
                <View style={styles.percentBadge}>
                  <Text style={styles.percentText}>
                    {weeklyInsights.habits.completionRate}% konsistensi
                  </Text>
                </View>
              ) : null}
              <ChevronRight size={18} color={colors.textSecondary} />
            </View>
          </Pressable>

          {isLoadingInsights && !weeklyInsights ? (
            <View style={styles.inlineLoadingRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.previewSubtitle}>Menyiapkan refleksi mingguan...</Text>
            </View>
          ) : insightsError ? (
            <View style={styles.inlineErrorBox}>
              <Text style={styles.inlineErrorText}>{insightsError}</Text>
              <Button
                title="Muat Ulang"
                variant="outline"
                fullWidth={false}
                onPress={refetchInsights}
                leftIcon={<RefreshCw size={14} color={colors.primary} />}
                style={styles.retrySmallButton}
              />
            </View>
          ) : (
            <Pressable
              onPress={() => router.push('/insights')}
              accessibilityRole="button"
              accessibilityLabel="Lihat detail Insights Minggu Ini"
              style={({ pressed }) => [pressed && styles.pressedCard]}
            >
              {weeklyInsights?.reflectiveInsights[0] ? (
                <Text style={styles.insightPreviewMessage} numberOfLines={3}>
                  {weeklyInsights.reflectiveInsights[0].message}
                </Text>
              ) : (
                <Text style={styles.previewSubtitle}>
                  Lihat ringkasan statistik kebiasaan, target, dan keuanganmu minggu ini.
                </Text>
              )}
            </Pressable>
          )}
        </Card>

        {/* Real Habits Summary Card */}
        <Card style={styles.previewCard}>
          <Pressable
            onPress={() => router.push('/(tabs)/habits')}
            accessibilityRole="button"
            accessibilityLabel="Buka halaman Habits"
            style={({ pressed }) => [
              styles.previewHeader,
              pressed && styles.pressedCard,
            ]}
          >
            <View style={styles.previewTitleRow}>
              <View style={styles.previewIconBox}>
                <CheckCircle2 size={20} color={colors.onAccentSoft} />
              </View>
              <Text style={styles.previewTitle}>Habits Hari Ini</Text>
            </View>

            <View style={styles.previewMetaRow}>
              {scheduledTodayCount > 0 ? (
                <View style={styles.percentBadge}>
                  <Text style={styles.percentText}>{todayProgressPercent}%</Text>
                </View>
              ) : null}
              <ChevronRight size={18} color={colors.textSecondary} />
            </View>
          </Pressable>

          {isLoadingHabits ? (
            <View style={styles.inlineLoadingRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.previewSubtitle}>Memuat progres habit...</Text>
            </View>
          ) : habitsError ? (
            <View style={styles.inlineErrorBox}>
              <Text style={styles.inlineErrorText}>{habitsError}</Text>
              <Button
                title="Muat Ulang"
                variant="outline"
                fullWidth={false}
                onPress={() => void retryHabits()}
                leftIcon={<RefreshCw size={14} color={colors.primary} />}
                style={styles.retrySmallButton}
              />
            </View>
          ) : habits.length === 0 ? (
            <View style={styles.inlineEmptyBox}>
              <Text style={styles.previewSubtitle}>
                Belum ada habit. Buat satu kebiasaan kecil untuk mulai hari ini.
              </Text>
              <Button
                title="Buat Habit"
                variant="secondary"
                fullWidth={false}
                leftIcon={<Plus size={16} color={colors.onAccentSoft} />}
                onPress={() => router.push('/habits/form')}
                style={styles.createSmallButton}
              />
            </View>
          ) : (
            <Pressable
              onPress={() => router.push('/(tabs)/habits')}
              accessibilityRole="button"
              accessibilityLabel="Lihat daftar Habits Hari Ini"
              style={({ pressed }) => [
                styles.summaryBodyPressable,
                pressed && styles.pressedCard,
              ]}
            >
              <Text style={styles.summaryCountText}>
                {scheduledTodayCount > 0
                  ? `${completedTodayCount}/${scheduledTodayCount} habit selesai hari ini`
                  : 'Tidak ada habit yang dijadwalkan hari ini'}
              </Text>

              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${scheduledTodayCount > 0 ? todayProgressPercent : 0}%`,
                    },
                  ]}
                />
              </View>

              {scheduledTodayHabits.length > 0 ? (
                <View style={styles.miniList}>
                  {scheduledTodayHabits.slice(0, 3).map((habit) => (
                    <View key={habit.id} style={styles.habitMiniRow}>
                      <View
                        style={[
                          styles.habitMiniStatus,
                          habit.isCompletedToday
                            ? styles.habitMiniDone
                            : styles.habitMiniPending,
                        ]}
                      >
                        {habit.isCompletedToday ? (
                          <Check size={11} color={colors.onPrimary} strokeWidth={3} />
                        ) : null}
                      </View>
                      <Text
                        style={[
                          styles.habitMiniTitle,
                          habit.isCompletedToday && styles.habitMiniTitleDone,
                        ]}
                        numberOfLines={1}
                      >
                        {habit.title}
                      </Text>
                      {habit.currentStreak > 0 ? (
                        <View style={styles.miniBadge}>
                          <Flame size={11} color={colors.onAccentSoft} />
                          <Text style={styles.miniBadgeText}>{habit.currentStreak}</Text>
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : null}
            </Pressable>
          )}
        </Card>

        {/* Real Goals Summary Card */}
        <Card style={styles.previewCard}>
          <Pressable
            onPress={() => router.push('/(tabs)/goals')}
            accessibilityRole="button"
            accessibilityLabel="Buka halaman Goals"
            style={({ pressed }) => [
              styles.previewHeader,
              pressed && styles.pressedCard,
            ]}
          >
            <View style={styles.previewTitleRow}>
              <View style={styles.previewIconBox}>
                <Target size={20} color={colors.onAccentSoft} />
              </View>
              <Text style={styles.previewTitle}>Goals Aktif</Text>
            </View>

            <View style={styles.previewMetaRow}>
              {goals.length > 0 ? (
                <View style={styles.percentBadge}>
                  <Text style={styles.percentText}>{activeGoalsCount} aktif</Text>
                </View>
              ) : null}
              <ChevronRight size={18} color={colors.textSecondary} />
            </View>
          </Pressable>

          {isLoadingGoals ? (
            <View style={styles.inlineLoadingRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.previewSubtitle}>Memuat progres goal...</Text>
            </View>
          ) : goalsError ? (
            <View style={styles.inlineErrorBox}>
              <Text style={styles.inlineErrorText}>{goalsError}</Text>
              <Button
                title="Muat Ulang"
                variant="outline"
                fullWidth={false}
                onPress={() => void retryGoals()}
                leftIcon={<RefreshCw size={14} color={colors.primary} />}
                style={styles.retrySmallButton}
              />
            </View>
          ) : goals.length === 0 ? (
            <View style={styles.inlineEmptyBox}>
              <Text style={styles.previewSubtitle}>
                Belum ada goal. Tetapkan satu tujuan agar langkahmu lebih terarah.
              </Text>
              <Button
                title="Buat Goal"
                variant="secondary"
                fullWidth={false}
                leftIcon={<Plus size={16} color={colors.onAccentSoft} />}
                onPress={() => router.push('/goals/form')}
                style={styles.createSmallButton}
              />
            </View>
          ) : (
            <Pressable
              onPress={() => router.push('/(tabs)/goals')}
              accessibilityRole="button"
              accessibilityLabel="Lihat daftar Goals Aktif"
              style={({ pressed }) => [
                styles.summaryBodyPressable,
                pressed && styles.pressedCard,
              ]}
            >
              {activeGoalsCount === 0 ? (
                <Text style={styles.summaryCountText}>
                  Semua {completedGoalsCount} goal sudah tercapai!
                </Text>
              ) : (
                <View style={styles.miniList}>
                  {previewGoals.map((goal) => {
                    const deadline = getDeadlineMeta(goal.target_date, goal.status);
                    return (
                      <View key={goal.id} style={styles.goalMiniItem}>
                        <View style={styles.goalMiniTop}>
                          <Text style={styles.goalMiniTitle} numberOfLines={1}>
                            {goal.title}
                          </Text>
                          <Text style={styles.goalMiniMeta}>
                            {deadline.label} · {goal.progress_percentage}%
                          </Text>
                        </View>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              { width: `${goal.progress_percentage}%` },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </Pressable>
          )}
        </Card>

        {/* Real Finance Summary Card */}
        <Card style={styles.previewCard}>
          <View style={styles.previewHeader}>
            <Pressable
              onPress={() => router.push('/(tabs)/finance')}
              accessibilityRole="button"
              accessibilityLabel="Buka halaman Finance"
              style={({ pressed }) => [
                styles.previewTitleRow,
                pressed && styles.pressedCard,
              ]}
            >
              <View style={styles.previewIconBox}>
                <Wallet size={20} color={colors.onAccentSoft} />
              </View>
              <View>
                <Text style={styles.previewTitle}>Ringkasan Finance</Text>
                <Text style={styles.financePeriodSub}>
                  {formatPeriodMonthLabel(currentPeriodMonth, true)}
                </Text>
              </View>
            </Pressable>

            <View style={styles.previewMetaRow}>
              <Pressable
                onPress={togglePrivacy}
                accessibilityRole="button"
                accessibilityLabel={
                  hideNominal ? 'Tampilkan nominal' : 'Sembunyikan nominal'
                }
                hitSlop={4}
                style={styles.financePrivacyBtn}
              >
                {hideNominal ? (
                  <EyeOff size={16} color={colors.onAccentSoft} />
                ) : (
                  <Eye size={16} color={colors.onAccentSoft} />
                )}
              </Pressable>
              <Pressable
                onPress={() => router.push('/(tabs)/finance')}
                accessibilityRole="button"
                accessibilityLabel="Lihat detail Finance"
                hitSlop={4}
                style={styles.financeChevronBtn}
              >
                <ChevronRight size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          {isLoadingFinance ? (
            <View style={styles.inlineLoadingRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.previewSubtitle}>Memuat ringkasan keuangan...</Text>
            </View>
          ) : financeError ? (
            <View style={styles.inlineErrorBox}>
              <Text style={styles.inlineErrorText}>{financeError}</Text>
              <Button
                title="Muat Ulang"
                variant="outline"
                fullWidth={false}
                onPress={() => void retryFinance()}
                leftIcon={<RefreshCw size={14} color={colors.primary} />}
                style={styles.retrySmallButton}
              />
            </View>
          ) : monthTransactions.length === 0 && !overallBudget && activeSavingsCount === 0 ? (
            <View style={styles.inlineEmptyBox}>
              <Text style={styles.previewSubtitle}>
                Belum ada transaksi bulan ini. Catat pemasukan atau pengeluaran pertamamu.
              </Text>
              <Button
                title="Catat Transaksi"
                variant="secondary"
                fullWidth={false}
                leftIcon={<Plus size={16} color={colors.onAccentSoft} />}
                onPress={() => router.push('/finance/transaction-form')}
                style={styles.createSmallButton}
              />
            </View>
          ) : (
            <Pressable
              onPress={() => router.push('/(tabs)/finance')}
              accessibilityRole="button"
              accessibilityLabel="Lihat ringkasan Finance"
              style={({ pressed }) => [
                styles.financeSummaryBody,
                pressed && styles.pressedCard,
              ]}
            >
              <View style={styles.financeRowSplit}>
                <View style={styles.financeStatBox}>
                  <Text style={styles.financeStatLabel}>Pemasukan</Text>
                  <Text style={styles.financeIncomeVal} numberOfLines={1}>
                    {formatCurrency(financeSummary.totalIncome, hideNominal)}
                  </Text>
                </View>
                <View style={styles.financeStatBox}>
                  <Text style={styles.financeStatLabel}>Pengeluaran</Text>
                  <Text style={styles.financeExpenseVal} numberOfLines={1}>
                    {formatCurrency(financeSummary.totalExpense, hideNominal)}
                  </Text>
                </View>
              </View>

              <View style={styles.financeNetRow}>
                <Text style={styles.financeNetLabel}>Saldo Bulan Ini</Text>
                <Text
                  style={[
                    styles.financeNetVal,
                    financeSummary.netBalance < 0 && styles.financeExpenseVal,
                  ]}
                >
                  {formatCurrency(financeSummary.netBalance, hideNominal)}
                </Text>
              </View>

              {overallBudget || activeSavingsCount > 0 ? (
                <View style={styles.financeExtraRow}>
                  {overallBudget ? (
                    <View style={styles.miniBadge}>
                      <Text style={styles.miniBadgeText}>
                        Budget terpakai {overallBudget.usage.percentage}%
                      </Text>
                    </View>
                  ) : null}
                  {activeSavingsCount > 0 ? (
                    <View style={styles.miniBadge}>
                      <Text style={styles.miniBadgeText}>
                        {activeSavingsCount} target tabungan
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </Pressable>
          )}
        </Card>
      </View>
    </ScreenContainer>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    header: {
      marginBottom: spacing.xl,
    },
    greetingPill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.xs,
      backgroundColor: colors.accentSoft,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radius.full,
      marginBottom: spacing.sm,
    },
    greetingPillText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.onAccentSoft,
    },
    greetingTitle: {
      ...typography.title,
      color: colors.primary,
    },
    greetingSubtitle: {
      ...typography.body,
      color: colors.textSecondary,
      marginTop: spacing.xs,
    },
    errorCard: {
      marginBottom: spacing.lg,
      padding: 0,
    },
    rewardsCard: {
      marginBottom: spacing.xl,
      gap: spacing.md,
    },
    rewardsTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    levelBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    trophyCircle: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rewardsLabel: {
      ...typography.caption,
      color: colors.onAccentSoft,
      fontWeight: '500',
    },
    levelTitle: {
      ...typography.heading,
      color: colors.onAccentSoft,
    },
    xpPill: {
      backgroundColor: colors.primary,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radius.full,
    },
    xpPillText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.onPrimary,
    },
    progressTrack: {
      height: 10,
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
    progressHint: {
      ...typography.caption,
      color: colors.onAccentSoft,
      fontWeight: '500',
    },
    rewardsRightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    rewardsMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    rewardsPillsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    rewardsSubPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md,
      paddingVertical: 5,
      borderRadius: radius.full,
    },
    rewardsSubPillText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.primary,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    sectionTitle: {
      ...typography.heading,
      color: colors.textPrimary,
    },
    sectionCaption: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    previewList: {
      gap: spacing.md,
      paddingBottom: spacing.lg,
    },
    pressedCard: {
      opacity: 0.9,
    },
    previewCard: {
      gap: spacing.md,
    },
    previewHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    previewTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flex: 1,
    },
    previewIconBox: {
      width: 36,
      height: 36,
      borderRadius: radius.md,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    previewTitle: {
      ...typography.subheading,
      color: colors.textPrimary,
    },
    previewMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    percentBadge: {
      backgroundColor: colors.accentSoft,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    percentText: {
      ...typography.caption,
      fontSize: 11,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
    inlineLoadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    inlineErrorBox: {
      gap: spacing.sm,
      alignItems: 'flex-start',
    },
    inlineErrorText: {
      ...typography.body,
      color: colors.danger,
    },
    retrySmallButton: {
      minHeight: 44,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
    inlineEmptyBox: {
      gap: spacing.md,
      alignItems: 'flex-start',
    },
    createSmallButton: {
      minHeight: 44,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    summaryCountText: {
      ...typography.body,
      fontWeight: '600',
      color: colors.primary,
    },
    barTrack: {
      height: 8,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: radius.full,
    },
    miniList: {
      gap: spacing.sm,
    },
    habitMiniRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: 2,
    },
    habitMiniStatus: {
      width: 18,
      height: 18,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    habitMiniDone: {
      backgroundColor: colors.primary,
    },
    habitMiniPending: {
      borderWidth: 1.5,
      borderColor: colors.primary,
      backgroundColor: colors.surface,
    },
    habitMiniTitle: {
      flex: 1,
      ...typography.body,
      color: colors.textPrimary,
    },
    habitMiniTitleDone: {
      color: colors.primary,
      fontWeight: '500',
    },
    miniBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      backgroundColor: colors.accentSoft,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    miniBadgeText: {
      ...typography.caption,
      fontSize: 11,
      fontWeight: '600',
      color: colors.onAccentSoft,
    },
    goalMiniItem: {
      gap: spacing.xs,
    },
    goalMiniTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    goalMiniTitle: {
      flex: 1,
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    goalMiniMeta: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    previewSubtitle: {
      ...typography.body,
      color: colors.textSecondary,
    },
    financePeriodSub: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    financePrivacyBtn: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    financeChevronBtn: {
      width: 36,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    summaryBodyPressable: {
      gap: spacing.md,
    },
    financeSummaryBody: {
      gap: spacing.sm,
    },
    financeRowSplit: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    financeStatBox: {
      flex: 1,
      backgroundColor: colors.background,
      borderRadius: radius.lg,
      padding: spacing.sm,
      gap: 2,
    },
    financeStatLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    financeIncomeVal: {
      ...typography.body,
      fontWeight: '700',
      color: colors.primary,
    },
    financeExpenseVal: {
      ...typography.body,
      fontWeight: '700',
      color: colors.danger,
    },
    financeNetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.accentSoft,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    financeNetLabel: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.onAccentSoft,
    },
    financeNetVal: {
      ...typography.subheading,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
    financeExtraRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    insightPreviewMessage: {
      ...typography.body,
      color: colors.textPrimary,
      lineHeight: 20,
    },
  });
}
