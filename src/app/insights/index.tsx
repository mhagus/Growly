import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Minus,
  PiggyBank,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react-native';

import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  ScreenContainer,
} from '@/components/ui';
import { formatCurrency, useFinancePrivacy } from '@/features/finance';
import {
  CategoryBreakdownList,
  InsightBarChart,
  InsightReflectiveCard,
  useInsights,
} from '@/features/insights';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

export default function InsightsScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const { hideNominal, togglePrivacy } = useFinancePrivacy();
  const {
    periodType,
    periodOffset,
    canGoNext,
    snapshot,
    isLoading,
    isRefreshing,
    error,
    setPeriodType,
    goPrevPeriod,
    goNextPeriod,
    resetToCurrentPeriod,
    refresh,
    refetch,
  } = useInsights('weekly');

  const renderTrendBadge = (
    direction: 'up' | 'down' | 'stable',
    delta: number,
  ) => {
    if (direction === 'up') {
      return (
        <View style={[styles.trendBadge, styles.trendUp]}>
          <TrendingUp size={13} color={colors.onAccentSoft} />
          <Text style={styles.trendUpText}>+{delta}%</Text>
        </View>
      );
    }
    if (direction === 'down') {
      return (
        <View style={[styles.trendBadge, styles.trendDown]}>
          <TrendingDown
            size={13}
            color={isDark ? colors.warning : '#92400E'}
          />
          <Text style={styles.trendDownText}>{delta}%</Text>
        </View>
      );
    }
    return (
      <View style={[styles.trendBadge, styles.trendStable]}>
        <Minus size={13} color={colors.textSecondary} />
        <Text style={styles.trendStableText}>Stabil</Text>
      </View>
    );
  };

  const maxCashflow = snapshot
    ? Math.max(
        1,
        snapshot.finance.totalIncome,
        snapshot.finance.totalExpense,
      )
    : 1;

  return (
    <ScreenContainer
      scrollable
      refreshing={isRefreshing}
      onRefresh={() => void refresh()}
      edges={['top', 'bottom', 'left', 'right']}
    >
      {/* Top Header */}
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          style={styles.iconButton}
        >
          <ArrowLeft size={22} color={colors.primary} />
        </Pressable>

        <Text style={styles.headerTitle}>Insights</Text>

        <Pressable
          onPress={togglePrivacy}
          accessibilityRole="button"
          accessibilityLabel={
            hideNominal ? 'Tampilkan nominal rupiah' : 'Sembunyikan nominal rupiah'
          }
          style={[
            styles.iconButton,
            hideNominal && styles.iconButtonActive,
          ]}
        >
          {hideNominal ? (
            <EyeOff size={20} color={colors.onPrimary} />
          ) : (
            <Eye size={20} color={colors.primary} />
          )}
        </Pressable>
      </View>

      {/* Period Mode Toggle */}
      <View style={styles.segmentRow} accessibilityRole="tablist">
        {(
          [
            { key: 'weekly', label: 'Mingguan' },
            { key: 'monthly', label: 'Bulanan' },
          ] as const
        ).map((item) => {
          const selected = periodType === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setPeriodType(item.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[
                styles.segmentTab,
                selected && styles.segmentTabActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentTabText,
                  selected && styles.segmentTabTextActive,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Period Navigator */}
      <Card style={styles.periodBar}>
        <Pressable
          onPress={goPrevPeriod}
          accessibilityRole="button"
          accessibilityLabel="Periode sebelumnya"
          style={styles.periodNavBtn}
        >
          <ChevronLeft size={20} color={colors.primary} />
        </Pressable>

        <View style={styles.periodLabelWrap}>
          <Text style={styles.periodLabel}>
            {snapshot?.period.label ?? 'Memuat periode...'}
          </Text>
          {periodOffset === 0 ? (
            <Text style={styles.periodSub}>Periode berjalan</Text>
          ) : null}
        </View>

        <Pressable
          onPress={goNextPeriod}
          disabled={!canGoNext}
          accessibilityRole="button"
          accessibilityLabel="Periode berikutnya"
          accessibilityState={{ disabled: !canGoNext }}
          style={[styles.periodNavBtn, !canGoNext && styles.periodNavDisabled]}
        >
          <ChevronRight
            size={20}
            color={canGoNext ? colors.primary : colors.textSecondary}
          />
        </Pressable>
      </Card>

      {isLoading && !snapshot ? (
        <LoadingState fullScreen message="Menganalisis perjalananmu..." />
      ) : error || !snapshot ? (
        <Card style={styles.stateCard}>
          <ErrorState
            title="Gagal Memuat Insights"
            message={error ?? 'Data analitik tidak tersedia.'}
            onRetry={refetch}
          />
        </Card>
      ) : !snapshot.hasAnyDataInPeriod ? (
        <Card style={styles.stateCard}>
          <EmptyState
            icon={<BarChart3 size={32} color={colors.primary} />}
            title={`Belum ada aktivitas di ${snapshot.period.shortLabel}`}
            description="Catat kebiasaan, target, atau transaksi pertamamu agar Growly dapat merangkum insight yang bermakna."
            actionLabel={
              periodOffset < 0
                ? 'Kembali ke Periode Sekarang'
                : 'Kembali ke Beranda'
            }
            onAction={() =>
              periodOffset < 0
                ? resetToCurrentPeriod()
                : router.replace('/(tabs)')
            }
          />
        </Card>
      ) : (
        <View style={styles.content}>
          {/* 1. Refleksi Periode Ini */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Refleksi Periode Ini</Text>
              <Text style={styles.sectionCaption}>
                Sorotan dari kebiasaan, target & keuanganmu
              </Text>
            </View>

            <View style={styles.stack}>
              {snapshot.reflectiveInsights.map((item) => (
                <InsightReflectiveCard key={item.id} item={item} />
              ))}
            </View>
          </View>

          {/* 2. Konsistensi Habits */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Konsistensi Habits</Text>
              <Text style={styles.sectionCaption}>
                Dibandingkan dengan {snapshot.period.previousLabel}
              </Text>
            </View>

            {snapshot.habits.activeHabitsCount === 0 ? (
              <Card style={styles.stateCard}>
                <EmptyState
                  icon={<CheckCircle2 size={28} color={colors.primary} />}
                  title="Belum ada habit aktif"
                  description="Tambahkan kebiasaan harian pertamamu untuk melihat grafik konsistensi."
                  actionLabel="Buat Habit"
                  onAction={() => router.push('/habits/form')}
                />
              </Card>
            ) : (
              <Card style={styles.domainCard}>
                <View style={styles.habitSummaryTop}>
                  <View>
                    <Text style={styles.bigMetric}>
                      {snapshot.habits.completionRate}%
                    </Text>
                    <Text style={styles.metricSubLabel}>
                      {snapshot.habits.totalCheckins} check-in selesai
                    </Text>
                  </View>

                  {renderTrendBadge(
                    snapshot.habits.trendDirection,
                    snapshot.habits.trendDelta,
                  )}
                </View>

                <InsightBarChart bars={snapshot.habits.bars} />

                <View style={styles.habitHighlights}>
                  <View style={styles.highlightChip}>
                    <Flame size={14} color={colors.primary} />
                    <Text style={styles.highlightChipText} numberOfLines={1}>
                      {snapshot.habits.bestDayLabel
                        ? `Hari terbaik: ${snapshot.habits.bestDayLabel} (${snapshot.habits.bestDayCount})`
                        : 'Belum ada hari terbaik'}
                    </Text>
                  </View>

                  {snapshot.habits.topHabit ? (
                    <View style={styles.highlightChip}>
                      <CheckCircle2 size={14} color={colors.primary} />
                      <Text style={styles.highlightChipText} numberOfLines={1}>
                        Paling konsisten: {snapshot.habits.topHabit.title} (
                        {snapshot.habits.topHabit.rate}%)
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Card>
            )}
          </View>

          {/* 3. Progres Goals */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Progres Goals</Text>
              <Text style={styles.sectionCaption}>
                Ringkasan target & milestone
              </Text>
            </View>

            {snapshot.goals.activeCount === 0 &&
            snapshot.goals.completedTotalCount === 0 ? (
              <Card style={styles.stateCard}>
                <EmptyState
                  icon={<Target size={28} color={colors.primary} />}
                  title="Belum ada goal"
                  description="Tetapkan target terukur dan pantau progresnya di sini."
                  actionLabel="Buat Goal"
                  onAction={() => router.push('/goals/form')}
                />
              </Card>
            ) : (
              <Card style={styles.domainCard}>
                <View style={styles.goalStatsGrid}>
                  <View style={styles.goalStatBox}>
                    <Text style={styles.goalStatVal}>
                      {snapshot.goals.activeCount}
                    </Text>
                    <Text style={styles.goalStatLabel}>Aktif</Text>
                  </View>

                  <View style={styles.goalStatBox}>
                    <Text style={styles.goalStatVal}>
                      {snapshot.goals.completedTotalCount}
                    </Text>
                    <Text style={styles.goalStatLabel}>Total Selesai</Text>
                  </View>

                  <View style={styles.goalStatBox}>
                    <Text style={styles.goalStatVal}>
                      {snapshot.goals.milestonesCompletedInPeriodCount}
                    </Text>
                    <Text style={styles.goalStatLabel}>Milestone Periode</Text>
                  </View>
                </View>

                <View style={styles.goalAvgBlock}>
                  <View style={styles.goalAvgHeader}>
                    <Text style={styles.goalAvgLabel}>
                      Rata-rata Progres Goal Aktif
                    </Text>
                    <Text style={styles.goalAvgPercent}>
                      {snapshot.goals.averageActiveProgress}%
                    </Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${snapshot.goals.averageActiveProgress}%` },
                      ]}
                    />
                  </View>
                </View>

                {snapshot.goals.highlights.length > 0 ? (
                  <View style={styles.goalHighlightsList}>
                    {snapshot.goals.highlights.map((goal) => (
                      <Pressable
                        key={goal.id}
                        onPress={() =>
                          router.push({
                            pathname: '/goals/[id]',
                            params: { id: goal.id },
                          })
                        }
                        accessibilityRole="button"
                        style={styles.goalHighlightRow}
                      >
                        <View style={styles.goalHighlightInfo}>
                          <Text style={styles.goalHighlightTitle} numberOfLines={1}>
                            {goal.title}
                          </Text>
                          <Text style={styles.goalHighlightMeta}>
                            {goal.deadlineLabel} · {goal.progressPercentage}%
                          </Text>
                        </View>
                        <ChevronRight size={16} color={colors.textSecondary} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </Card>
            )}
          </View>

          {/* 4. Ringkasan Keuangan */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Ringkasan Keuangan</Text>
              <Text style={styles.sectionCaption}>
                Arus kas & kategori pengeluaran terbesar
              </Text>
            </View>

            {snapshot.finance.transactionCount === 0 &&
            snapshot.finance.activeSavingsGoalsCount === 0 ? (
              <Card style={styles.stateCard}>
                <EmptyState
                  icon={<Wallet size={28} color={colors.primary} />}
                  title="Belum ada transaksi di periode ini"
                  description="Catat pemasukan atau pengeluaran untuk melihat ringkasan arus kas."
                  actionLabel="Catat Transaksi"
                  onAction={() => router.push('/finance/transaction-form')}
                />
              </Card>
            ) : (
              <Card style={styles.domainCard}>
                <View style={styles.cashflowGrid}>
                  <View style={styles.cashflowBox}>
                    <View style={styles.cashflowLabelRow}>
                      <ArrowDownLeft size={14} color={colors.primary} />
                      <Text style={styles.cashflowLabel}>Pemasukan</Text>
                    </View>
                    <Text style={styles.incomeValue} numberOfLines={1}>
                      {formatCurrency(snapshot.finance.totalIncome, hideNominal)}
                    </Text>
                  </View>

                  <View style={styles.cashflowBox}>
                    <View style={styles.cashflowLabelRow}>
                      <ArrowUpRight size={14} color={colors.danger} />
                      <Text style={styles.cashflowLabel}>Pengeluaran</Text>
                    </View>
                    <Text style={styles.expenseValue} numberOfLines={1}>
                      {formatCurrency(snapshot.finance.totalExpense, hideNominal)}
                    </Text>
                  </View>
                </View>

                <View style={styles.netBalanceBanner}>
                  <Text style={styles.netBalanceLabel}>Arus Kas Bersih</Text>
                  <Text
                    style={[
                      styles.netBalanceValue,
                      snapshot.finance.netBalance < 0 && styles.expenseValue,
                    ]}
                  >
                    {formatCurrency(snapshot.finance.netBalance, hideNominal)}
                  </Text>
                </View>

                {/* Visual Income vs Expense Comparison */}
                <View style={styles.comparisonBlock}>
                  <View style={styles.comparisonRow}>
                    <Text style={styles.comparisonLabel}>Masuk</Text>
                    <View style={styles.comparisonTrack}>
                      <View
                        style={[
                          styles.comparisonIncomeFill,
                          {
                            width: `${Math.round((snapshot.finance.totalIncome / maxCashflow) * 100)}%`,
                          },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.comparisonRow}>
                    <Text style={styles.comparisonLabel}>Keluar</Text>
                    <View style={styles.comparisonTrack}>
                      <View
                        style={[
                          styles.comparisonExpenseFill,
                          {
                            width: `${Math.round((snapshot.finance.totalExpense / maxCashflow) * 100)}%`,
                          },
                        ]}
                      />
                    </View>
                  </View>
                </View>

                {/* Comparison vs previous period & savings */}
                <View style={styles.financeMetaChips}>
                  {snapshot.finance.expenseChangePercent !== null ? (
                    <View style={styles.highlightChip}>
                      <Text style={styles.highlightChipText}>
                        {snapshot.finance.expenseChangePercent <= 0
                          ? `Pengeluaran ${Math.abs(snapshot.finance.expenseChangePercent)}% lebih hemat vs periode lalu`
                          : `Pengeluaran naik ${snapshot.finance.expenseChangePercent}% vs periode lalu`}
                      </Text>
                    </View>
                  ) : null}

                  {snapshot.finance.savingsRatePercent !== null ? (
                    <View style={styles.highlightChip}>
                      <Text style={styles.highlightChipText}>
                        Rasio sisa dana: {snapshot.finance.savingsRatePercent}%
                      </Text>
                    </View>
                  ) : null}

                  {snapshot.finance.activeSavingsGoalsCount > 0 ? (
                    <View style={styles.highlightChip}>
                      <PiggyBank size={14} color={colors.primary} />
                      <Text style={styles.highlightChipText}>
                        {snapshot.finance.activeSavingsGoalsCount} tabungan aktif (rata-rata{' '}
                        {snapshot.finance.averageSavingsProgress}%)
                      </Text>
                    </View>
                  ) : null}
                </View>

                {snapshot.finance.topExpenseCategories.length > 0 ? (
                  <View style={styles.breakdownSection}>
                    <Text style={styles.breakdownTitle}>
                      Pengeluaran Terbesar
                    </Text>
                    <CategoryBreakdownList
                      items={snapshot.finance.topExpenseCategories}
                      hideNominal={hideNominal}
                    />
                  </View>
                ) : null}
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
    iconButton: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconButtonActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    headerTitle: {
      ...typography.heading,
      color: colors.primary,
    },
    segmentRow: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: 4,
      marginBottom: spacing.md,
      gap: 4,
    },
    segmentTab: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    segmentTabActive: {
      backgroundColor: colors.primary,
    },
    segmentTabText: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    segmentTabTextActive: {
      color: colors.onPrimary,
    },
    periodBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: spacing.xs,
      marginBottom: spacing.lg,
    },
    periodNavBtn: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    periodNavDisabled: {
      opacity: 0.35,
    },
    periodLabelWrap: {
      alignItems: 'center',
    },
    periodLabel: {
      ...typography.subheading,
      color: colors.primary,
      fontWeight: '700',
    },
    periodSub: {
      ...typography.label,
      color: colors.textSecondary,
    },
    stateCard: {
      padding: 0,
    },
    content: {
      gap: spacing.xl,
      paddingBottom: spacing.xl,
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
    domainCard: {
      gap: spacing.lg,
    },
    habitSummaryTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
    },
    bigMetric: {
      ...typography.title,
      fontSize: 32,
      lineHeight: 38,
      color: colors.primary,
    },
    metricSubLabel: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    trendBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: spacing.md,
      paddingVertical: 4,
      borderRadius: radius.full,
    },
    trendUp: {
      backgroundColor: colors.accentSoft,
    },
    trendDown: {
      backgroundColor: isDark ? 'rgba(229, 169, 76, 0.18)' : '#FEF3C7',
    },
    trendStable: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    trendUpText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
    trendDownText: {
      ...typography.caption,
      fontWeight: '700',
      color: isDark ? colors.warning : '#92400E',
    },
    trendStableText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    habitHighlights: {
      gap: spacing.xs,
    },
    highlightChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: colors.background,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    highlightChipText: {
      flex: 1,
      ...typography.caption,
      fontWeight: '600',
      color: colors.primary,
    },
    goalStatsGrid: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    goalStatBox: {
      flex: 1,
      backgroundColor: colors.background,
      borderRadius: radius.lg,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.xs,
      alignItems: 'center',
      gap: 2,
    },
    goalStatVal: {
      ...typography.heading,
      color: colors.primary,
    },
    goalStatLabel: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    goalAvgBlock: {
      gap: spacing.xs,
    },
    goalAvgHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    goalAvgLabel: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    goalAvgPercent: {
      ...typography.body,
      fontWeight: '700',
      color: colors.primary,
    },
    barTrack: {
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
    goalHighlightsList: {
      gap: spacing.xs,
    },
    goalHighlightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.background,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      minHeight: 48,
    },
    goalHighlightInfo: {
      flex: 1,
      gap: 2,
    },
    goalHighlightTitle: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    goalHighlightMeta: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    cashflowGrid: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    cashflowBox: {
      flex: 1,
      backgroundColor: colors.background,
      borderRadius: radius.lg,
      padding: spacing.md,
      gap: 4,
    },
    cashflowLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    cashflowLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    incomeValue: {
      ...typography.subheading,
      fontWeight: '700',
      color: colors.primary,
    },
    expenseValue: {
      ...typography.subheading,
      fontWeight: '700',
      color: colors.danger,
    },
    netBalanceBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.accentSoft,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
    },
    netBalanceLabel: {
      ...typography.body,
      fontWeight: '600',
      color: colors.onAccentSoft,
    },
    netBalanceValue: {
      ...typography.heading,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
    comparisonBlock: {
      gap: spacing.sm,
    },
    comparisonRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    comparisonLabel: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textSecondary,
      width: 48,
    },
    comparisonTrack: {
      flex: 1,
      height: 10,
      backgroundColor: colors.background,
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    comparisonIncomeFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: radius.full,
    },
    comparisonExpenseFill: {
      height: '100%',
      backgroundColor: colors.danger,
      borderRadius: radius.full,
    },
    financeMetaChips: {
      gap: spacing.xs,
    },
    breakdownSection: {
      gap: spacing.md,
      paddingTop: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    breakdownTitle: {
      ...typography.subheading,
      color: colors.textPrimary,
    },
  });
}
