import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  PiggyBank,
  Plus,
  Wallet,
  X,
} from 'lucide-react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  ScreenContainer,
  SuccessBanner,
} from '@/components/ui';
import {
  BudgetUsageCard,
  formatCurrency,
  formatPeriodMonthLabel,
  getCurrentPeriodMonth,
  parseAmount,
  SavingsGoalCard,
  shiftPeriodMonth,
  useBudgets,
  useFinanceOverview,
  useFinancePrivacy,
  useSavingsGoals,
  type SavingsGoalWithProgress,
} from '@/features/finance';
import { formatLocalDateId } from '@/features/goals';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

type FinanceSegment = 'transactions' | 'budgets' | 'savings';
type TransactionFilter = 'all' | 'income' | 'expense';

const CONTRIBUTION_PRESETS = [
  { label: '+50rb', value: 50000 },
  { label: '+100rb', value: 100000 },
  { label: '+500rb', value: 500000 },
] as const;

export default function FinanceScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [periodMonth, setPeriodMonth] = useState<string>(() =>
    getCurrentPeriodMonth(),
  );
  const [segment, setSegment] = useState<FinanceSegment>('transactions');
  const [txFilter, setTxFilter] = useState<TransactionFilter>('all');

  const { hideNominal, togglePrivacy } = useFinancePrivacy();

  const {
    transactions,
    summary,
    groupTransactionsByDate,
    isLoading: isLoadingOverview,
    isRefreshing: isRefreshingOverview,
    error: overviewError,
    refresh: refreshOverview,
    retry: retryOverview,
  } = useFinanceOverview(periodMonth);

  const {
    budgets,
    overallBudget,
    categoryBudgets,
    isLoading: isLoadingBudgets,
    isRefreshing: isRefreshingBudgets,
    error: budgetsError,
    refresh: refreshBudgets,
    retry: retryBudgets,
  } = useBudgets(periodMonth);

  const {
    savingsGoals,
    isLoading: isLoadingSavings,
    isRefreshing: isRefreshingSavings,
    contributingIds,
    error: savingsError,
    actionError: savingsActionError,
    refresh: refreshSavings,
    retry: retrySavings,
    contribute,
    clearActionError,
  } = useSavingsGoals();

  // Contribution modal state
  const [activeGoalForContribution, setActiveGoalForContribution] =
    useState<SavingsGoalWithProgress | null>(null);
  const [contributionInput, setContributionInput] = useState('');
  const [contributionError, setContributionError] = useState<string | undefined>(
    undefined,
  );
  const [savingsSuccessMessage, setSavingsSuccessMessage] = useState<string | null>(
    null,
  );

  const filteredTransactions = useMemo(() => {
    if (txFilter === 'all') {
      return transactions;
    }
    return transactions.filter((item) => item.type === txFilter);
  }, [transactions, txFilter]);

  const groupedTransactions = useMemo(
    () => groupTransactionsByDate(filteredTransactions),
    [filteredTransactions, groupTransactionsByDate],
  );

  const handleRefreshAll = async () => {
    await Promise.all([refreshOverview(), refreshBudgets(), refreshSavings()]);
  };

  const openContributionModal = (goal: SavingsGoalWithProgress) => {
    setSavingsSuccessMessage(null);
    clearActionError();
    setContributionInput('');
    setContributionError(undefined);
    setActiveGoalForContribution(goal);
  };

  const handleSubmitContribution = async () => {
    if (!activeGoalForContribution) {
      return;
    }

    const parsed = parseAmount(contributionInput);
    if (parsed <= 0) {
      setContributionError('Masukkan nominal saldo lebih dari Rp 0.');
      return;
    }

    setContributionError(undefined);
    const targetGoal = activeGoalForContribution;
    setActiveGoalForContribution(null);

    const result = await contribute(targetGoal.id, parsed);
    if (result) {
      setSavingsSuccessMessage(
        result.justCompleted
          ? `Selamat! Target tabungan "${targetGoal.title}" telah tercapai!`
          : `Saldo "${targetGoal.title}" bertambah ${formatCurrency(parsed, hideNominal)}.`,
      );
    }
  };

  return (
    <ScreenContainer
      scrollable
      refreshing={
        isRefreshingOverview || isRefreshingBudgets || isRefreshingSavings
      }
      onRefresh={() => void handleRefreshAll()}
    >
      {/* Header + Privacy Toggle */}
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Finance</Text>
          <Text style={styles.subtitle}>Kelola arus kas, budget, dan tabunganmu</Text>
        </View>

        <Pressable
          onPress={togglePrivacy}
          accessibilityRole="button"
          accessibilityLabel={
            hideNominal ? 'Tampilkan nominal rupiah' : 'Sembunyikan nominal rupiah'
          }
          style={({ pressed }) => [
            styles.privacyButton,
            hideNominal && styles.privacyButtonActive,
            pressed && styles.pressed,
          ]}
        >
          {hideNominal ? (
            <EyeOff size={20} color={colors.onPrimary} />
          ) : (
            <Eye size={20} color={colors.primary} />
          )}
        </Pressable>
      </View>

      {/* Month Selector */}
      <Card style={styles.monthBar}>
        <Pressable
          onPress={() => setPeriodMonth((prev) => shiftPeriodMonth(prev, -1))}
          accessibilityRole="button"
          accessibilityLabel="Bulan sebelumnya"
          style={styles.monthNavButton}
        >
          <ChevronLeft size={20} color={colors.primary} />
        </Pressable>

        <Text style={styles.monthLabel}>
          {formatPeriodMonthLabel(periodMonth, true)}
        </Text>

        <Pressable
          onPress={() => setPeriodMonth((prev) => shiftPeriodMonth(prev, 1))}
          accessibilityRole="button"
          accessibilityLabel="Bulan berikutnya"
          style={styles.monthNavButton}
        >
          <ChevronRight size={20} color={colors.primary} />
        </Pressable>
      </Card>

      {/* Monthly Summary Card */}
      <Card style={styles.summaryCard}>
        <View style={styles.summaryBalanceHeader}>
          <Text style={styles.summaryBalanceLabel}>Saldo Bersih Bulan Ini</Text>
          {hideNominal ? (
            <View style={styles.privacyChip}>
              <Text style={styles.privacyChipText}>Mode Privasi</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.summaryBalanceAmount}>
          {formatCurrency(summary.netBalance, hideNominal)}
        </Text>

        <View style={styles.summarySplitRow}>
          <View style={styles.summaryMetricBox}>
            <View style={styles.metricTitleRow}>
              <ArrowDownLeft size={14} color={colors.onAccentSoft} />
              <Text style={styles.metricLabel}>Pemasukan</Text>
            </View>
            <Text style={styles.metricIncomeValue} numberOfLines={1}>
              {formatCurrency(summary.totalIncome, hideNominal)}
            </Text>
          </View>

          <View style={styles.summaryMetricBox}>
            <View style={styles.metricTitleRow}>
              <ArrowUpRight size={14} color={colors.danger} />
              <Text style={styles.metricLabel}>Pengeluaran</Text>
            </View>
            <Text style={styles.metricExpenseValue} numberOfLines={1}>
              {formatCurrency(summary.totalExpense, hideNominal)}
            </Text>
          </View>
        </View>
      </Card>

      {/* Internal Segmented Control */}
      <View style={styles.segmentRow} accessibilityRole="tablist">
        {(
          [
            { key: 'transactions', label: 'Transaksi' },
            { key: 'budgets', label: 'Budget' },
            { key: 'savings', label: 'Tabungan' },
          ] as const
        ).map((item) => {
          const selected = segment === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setSegment(item.key)}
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

      {/* Segment 1: Transactions */}
      {segment === 'transactions' ? (
        <View style={styles.sectionBody}>
          <View style={styles.sectionTopActions}>
            <View style={styles.filterChipsRow}>
              {(
                [
                  { key: 'all', label: 'Semua' },
                  { key: 'income', label: 'Masuk' },
                  { key: 'expense', label: 'Keluar' },
                ] as const
              ).map((item) => {
                const active = txFilter === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setTxFilter(item.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.filterChip,
                      active && styles.filterChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Button
              title="Transaksi"
              variant="primary"
              fullWidth={false}
              leftIcon={<Plus size={16} color={colors.onPrimary} />}
              onPress={() => router.push('/finance/transaction-form')}
              style={styles.ctaSmallButton}
            />
          </View>

          {isLoadingOverview ? (
            <LoadingState message="Memuat riwayat transaksi..." />
          ) : overviewError ? (
            <Card style={styles.stateCard}>
              <ErrorState
                title="Gagal Memuat Transaksi"
                message={overviewError}
                onRetry={() => void retryOverview()}
              />
            </Card>
          ) : groupedTransactions.length === 0 ? (
            <Card style={styles.stateCard}>
              <EmptyState
                icon={<Wallet size={32} color={colors.primary} />}
                title={
                  transactions.length === 0
                    ? `Belum ada transaksi di ${formatPeriodMonthLabel(periodMonth)}`
                    : 'Tidak ada transaksi pada filter ini'
                }
                description={
                  transactions.length === 0
                    ? 'Catat pemasukan atau pengeluaran pertamamu untuk mulai memantau arus kas.'
                    : 'Coba pilih filter Semua atau tambahkan transaksi baru.'
                }
                actionLabel={
                  transactions.length === 0
                    ? 'Catat Transaksi Pertama'
                    : 'Tampilkan Semua'
                }
                onAction={() =>
                  transactions.length === 0
                    ? router.push('/finance/transaction-form')
                    : setTxFilter('all')
                }
              />
            </Card>
          ) : (
            <View style={styles.groupList}>
              {groupedTransactions.map((group) => (
                <View key={group.date} style={styles.dateGroup}>
                  <View style={styles.dateGroupHeader}>
                    <Text style={styles.dateGroupTitle}>
                      {formatLocalDateId(group.date) ?? group.date}
                    </Text>
                    <Text
                      style={[
                        styles.dateGroupNet,
                        group.dailyNet < 0 && styles.expenseText,
                      ]}
                    >
                      {group.dailyNet >= 0 ? '+' : ''}
                      {formatCurrency(group.dailyNet, hideNominal)}
                    </Text>
                  </View>

                  <Card padded={false} style={styles.txGroupCard}>
                    {group.items.map((tx, idx) => {
                      const isIncome = tx.type === 'income';
                      const rawColor =
                        tx.category?.color ??
                        (isIncome ? colors.primary : colors.danger);
                      const categoryColor =
                        isDark && rawColor.toUpperCase() === '#173C30'
                          ? colors.primary
                          : rawColor;

                      return (
                        <Pressable
                          key={tx.id}
                          onPress={() =>
                            router.push({
                              pathname: '/finance/transaction-form',
                              params: { id: tx.id },
                            })
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Edit transaksi ${tx.category?.name ?? 'Lainnya'}`}
                          style={({ pressed }) => [
                            styles.txRow,
                            idx > 0 && styles.txRowDivider,
                            pressed && styles.pressed,
                          ]}
                        >
                          <View
                            style={[
                              styles.txColorDot,
                              { backgroundColor: categoryColor },
                            ]}
                          />
                          <View style={styles.txInfo}>
                            <Text style={styles.txCategory} numberOfLines={1}>
                              {tx.category?.name ??
                                (isIncome ? 'Pemasukan' : 'Pengeluaran')}
                            </Text>
                            {tx.note ? (
                              <Text style={styles.txNote} numberOfLines={1}>
                                {tx.note}
                              </Text>
                            ) : null}
                          </View>
                          <Text
                            style={[
                              styles.txAmount,
                              isIncome ? styles.incomeText : styles.expenseText,
                            ]}
                          >
                            {isIncome ? '+' : '-'}
                            {formatCurrency(tx.amount, hideNominal)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </Card>
                </View>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {/* Segment 2: Budgets */}
      {segment === 'budgets' ? (
        <View style={styles.sectionBody}>
          <View style={styles.sectionTopHeader}>
            <Text style={styles.sectionHeading}>
              Budget {formatPeriodMonthLabel(periodMonth)}
            </Text>
            <Button
              title="Atur Budget"
              variant="primary"
              fullWidth={false}
              leftIcon={<Plus size={16} color={colors.onPrimary} />}
              onPress={() =>
                router.push({
                  pathname: '/finance/budget-form',
                  params: { period: periodMonth },
                })
              }
              style={styles.ctaSmallButton}
            />
          </View>

          {isLoadingBudgets ? (
            <LoadingState message="Memuat budget bulanan..." />
          ) : budgetsError ? (
            <Card style={styles.stateCard}>
              <ErrorState
                title="Gagal Memuat Budget"
                message={budgetsError}
                onRetry={() => void retryBudgets()}
              />
            </Card>
          ) : budgets.length === 0 ? (
            <Card style={styles.stateCard}>
              <EmptyState
                icon={<Wallet size={32} color={colors.primary} />}
                title="Belum ada budget di bulan ini"
                description="Tetapkan batas pengeluaran bulanan atau per kategori agar keuangan tetap terjaga."
                actionLabel="Atur Budget Bulanan"
                onAction={() =>
                  router.push({
                    pathname: '/finance/budget-form',
                    params: { period: periodMonth },
                  })
                }
              />
            </Card>
          ) : (
            <View style={styles.listStack}>
              {overallBudget ? (
                <BudgetUsageCard
                  budget={overallBudget}
                  hideNominal={hideNominal}
                  onPress={() =>
                    router.push({
                      pathname: '/finance/budget-form',
                      params: { id: overallBudget.id, period: periodMonth },
                    })
                  }
                />
              ) : (
                <Card variant="accent" style={styles.overallPromptCard}>
                  <Text style={styles.overallPromptText}>
                    Belum ada batas budget bulanan keseluruhan untuk bulan ini.
                  </Text>
                  <Button
                    title="Atur Budget Keseluruhan"
                    variant="primary"
                    fullWidth={false}
                    onPress={() =>
                      router.push({
                        pathname: '/finance/budget-form',
                        params: { period: periodMonth },
                      })
                    }
                    style={styles.ctaSmallButton}
                  />
                </Card>
              )}

              {categoryBudgets.length > 0 ? (
                <View style={styles.categoryBudgetsBlock}>
                  <Text style={styles.subSectionLabel}>Budget per Kategori</Text>
                  {categoryBudgets.map((budget) => (
                    <BudgetUsageCard
                      key={budget.id}
                      budget={budget}
                      hideNominal={hideNominal}
                      onPress={() =>
                        router.push({
                          pathname: '/finance/budget-form',
                          params: { id: budget.id, period: periodMonth },
                        })
                      }
                    />
                  ))}
                </View>
              ) : null}
            </View>
          )}
        </View>
      ) : null}

      {/* Segment 3: Savings Goals */}
      {segment === 'savings' ? (
        <View style={styles.sectionBody}>
          <View style={styles.sectionTopHeader}>
            <Text style={styles.sectionHeading}>Target Tabungan</Text>
            <Button
              title="Target"
              variant="primary"
              fullWidth={false}
              leftIcon={<Plus size={16} color={colors.onPrimary} />}
              onPress={() => router.push('/finance/savings-form')}
              style={styles.ctaSmallButton}
            />
          </View>

          {savingsActionError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <AlertCircle size={18} color={colors.danger} />
              <Text style={styles.errorBannerText}>{savingsActionError}</Text>
            </View>
          ) : null}

          {savingsSuccessMessage ? (
            <SuccessBanner message={savingsSuccessMessage} />
          ) : null}

          {isLoadingSavings ? (
            <LoadingState message="Memuat target tabungan..." />
          ) : savingsError ? (
            <Card style={styles.stateCard}>
              <ErrorState
                title="Gagal Memuat Tabungan"
                message={savingsError}
                onRetry={() => void retrySavings()}
              />
            </Card>
          ) : savingsGoals.length === 0 ? (
            <Card style={styles.stateCard}>
              <EmptyState
                icon={<PiggyBank size={32} color={colors.primary} />}
                title="Belum ada target tabungan"
                description="Buat target dana darurat, liburan, atau impianmu dan catat progresnya secara bertahap."
                actionLabel="Buat Target Tabungan"
                onAction={() => router.push('/finance/savings-form')}
              />
            </Card>
          ) : (
            <View style={styles.listStack}>
              {savingsGoals.map((goal) => (
                <SavingsGoalCard
                  key={goal.id}
                  goal={goal}
                  hideNominal={hideNominal}
                  isContributing={Boolean(contributingIds[goal.id])}
                  onPress={() =>
                    router.push({
                      pathname: '/finance/savings-form',
                      params: { id: goal.id },
                    })
                  }
                  onPressContribute={() => openContributionModal(goal)}
                />
              ))}
            </View>
          )}
        </View>
      ) : null}

      {/* Modal: Tambah Saldo Tabungan */}
      <Modal
        visible={Boolean(activeGoalForContribution)}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveGoalForContribution(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                Tambah Saldo
              </Text>
              <Pressable
                onPress={() => setActiveGoalForContribution(null)}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                style={styles.modalClose}
              >
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            {activeGoalForContribution ? (
              <Text style={styles.modalSubtitle}>
                Target: {activeGoalForContribution.title}
              </Text>
            ) : null}

            <View style={styles.presetRow}>
              {CONTRIBUTION_PRESETS.map((preset) => (
                <Pressable
                  key={preset.value}
                  onPress={() => {
                    const current = parseAmount(contributionInput);
                    setContributionInput(String(current + preset.value));
                    setContributionError(undefined);
                  }}
                  accessibilityRole="button"
                  style={styles.presetChip}
                >
                  <Text style={styles.presetChipText}>{preset.label}</Text>
                </Pressable>
              ))}
            </View>

            <Input
              label="Nominal Tambahan (Rp)"
              placeholder="Contoh: 150000"
              value={contributionInput}
              onChangeText={(text) => {
                setContributionInput(text.replace(/[^0-9]/g, ''));
                if (contributionError) {
                  setContributionError(undefined);
                }
              }}
              error={contributionError}
              helperText={
                contributionInput
                  ? formatCurrency(parseAmount(contributionInput))
                  : undefined
              }
              keyboardType="numeric"
            />

            <View style={styles.modalActions}>
              <Button
                title="Simpan Saldo"
                variant="primary"
                onPress={() => void handleSubmitContribution()}
              />
              <Button
                title="Batal"
                variant="outline"
                onPress={() => setActiveGoalForContribution(null)}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      marginBottom: spacing.lg,
    },
    headerText: {
      flex: 1,
    },
    title: {
      ...typography.title,
      color: colors.primary,
    },
    subtitle: {
      ...typography.body,
      color: colors.textSecondary,
      marginTop: 2,
    },
    privacyButton: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    privacyButtonActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    pressed: {
      opacity: 0.8,
    },
    monthBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: spacing.xs,
      marginBottom: spacing.md,
    },
    monthNavButton: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthLabel: {
      ...typography.subheading,
      color: colors.primary,
      fontWeight: '700',
    },
    summaryCard: {
      backgroundColor: isDark ? colors.surfaceElevated : colors.primary,
      borderColor: colors.primary,
      marginBottom: spacing.lg,
      gap: spacing.md,
    },
    summaryBalanceHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    summaryBalanceLabel: {
      ...typography.caption,
      color: colors.onAccentSoft,
      fontWeight: '600',
    },
    privacyChip: {
      backgroundColor: isDark
        ? 'rgba(124, 192, 163, 0.2)'
        : 'rgba(221, 233, 213, 0.2)',
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    privacyChipText: {
      ...typography.label,
      color: isDark ? colors.primary : colors.accentSoft,
      fontWeight: '600',
    },
    summaryBalanceAmount: {
      ...typography.title,
      fontSize: 28,
      color: isDark ? colors.textPrimary : colors.onPrimary,
    },
    summarySplitRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    summaryMetricBox: {
      flex: 1,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.lg,
      padding: spacing.md,
      gap: 4,
    },
    metricTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    metricLabel: {
      ...typography.caption,
      color: colors.onAccentSoft,
      fontWeight: '600',
    },
    metricIncomeValue: {
      ...typography.subheading,
      color: colors.onAccentSoft,
      fontWeight: '700',
    },
    metricExpenseValue: {
      ...typography.subheading,
      color: colors.danger,
      fontWeight: '700',
    },
    segmentRow: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: 4,
      marginBottom: spacing.lg,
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
      ...typography.caption,
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    segmentTabTextActive: {
      color: colors.onPrimary,
    },
    sectionBody: {
      gap: spacing.md,
      paddingBottom: spacing.xl,
    },
    sectionTopActions: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    sectionTopHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    sectionHeading: {
      ...typography.heading,
      color: colors.textPrimary,
      flex: 1,
    },
    filterChipsRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      flex: 1,
    },
    filterChip: {
      minHeight: 44,
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterChipActive: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.primary,
    },
    filterChipText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    filterChipTextActive: {
      color: colors.onAccentSoft,
    },
    ctaSmallButton: {
      minHeight: 44,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
    stateCard: {
      padding: 0,
    },
    groupList: {
      gap: spacing.lg,
    },
    dateGroup: {
      gap: spacing.xs,
    },
    dateGroupHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.xs,
    },
    dateGroupTitle: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    dateGroupNet: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.primary,
    },
    txGroupCard: {
      overflow: 'hidden',
    },
    txRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 58,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    txRowDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    txColorDot: {
      width: 10,
      height: 10,
      borderRadius: radius.full,
    },
    txInfo: {
      flex: 1,
      gap: 2,
    },
    txCategory: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    txNote: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    txAmount: {
      ...typography.body,
      fontWeight: '700',
    },
    incomeText: {
      color: colors.primary,
    },
    expenseText: {
      color: colors.danger,
    },
    listStack: {
      gap: spacing.md,
    },
    overallPromptCard: {
      gap: spacing.md,
      alignItems: 'flex-start',
    },
    overallPromptText: {
      ...typography.body,
      color: colors.onAccentSoft,
      fontWeight: '500',
    },
    categoryBudgetsBlock: {
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    subSectionLabel: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: isDark ? 'rgba(224, 108, 96, 0.16)' : '#FDECEC',
      borderWidth: 1,
      borderColor: isDark
        ? 'rgba(224, 108, 96, 0.35)'
        : 'rgba(231, 76, 60, 0.25)',
      borderRadius: radius.lg,
      padding: spacing.md,
    },
    errorBannerText: {
      flex: 1,
      ...typography.body,
      color: colors.danger,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
    },
    modalCard: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
      gap: spacing.md,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    modalTitle: {
      ...typography.heading,
      color: colors.primary,
      flex: 1,
    },
    modalClose: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalSubtitle: {
      ...typography.body,
      color: colors.textSecondary,
    },
    presetRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    presetChip: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.lg,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    presetChipText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
    modalActions: {
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
  });
}
