import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertCircle, ArrowLeft, Calendar, Trash2 } from 'lucide-react-native';

import {
  Button,
  Card,
  ErrorState,
  Input,
  LoadingState,
  ScreenContainer,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import {
  deleteBudget,
  formatCurrency,
  formatPeriodMonthLabel,
  getBudgetById,
  getCategories,
  getCurrentPeriodMonth,
  mapFinanceError,
  parseAmount,
  upsertBudget,
  type FinanceCategory,
} from '@/features/finance';
import {
  rewardBudgetCreated,
  useGamificationToast,
} from '@/features/gamification';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

type BudgetScope = 'overall' | 'category';

export default function BudgetFormScreen() {
  const router = useRouter();
  const { id, period } = useLocalSearchParams<{ id?: string; period?: string }>();
  const { user } = useAuth();
  const { notifyRewardFeedback } = useGamificationToast();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const userId = user?.id;

  const isEditMode = Boolean(id);
  const initialPeriod = period || getCurrentPeriodMonth();

  const [periodMonth, setPeriodMonth] = useState(initialPeriod);
  const [scope, setScope] = useState<BudgetScope>('overall');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [expenseCategories, setExpenseCategories] = useState<FinanceCategory[]>([]);

  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | undefined>(undefined);
  const [categoryError, setCategoryError] = useState<string | undefined>(undefined);

  const applyInitialData = (
    existingBudget: Awaited<ReturnType<typeof getBudgetById>>,
    allCategories: FinanceCategory[],
  ) => {
    const expensesOnly = allCategories.filter((c) => c.type === 'expense');
    setExpenseCategories(expensesOnly);

    if (isEditMode) {
      if (!existingBudget) {
        setLoadError('Budget tidak ditemukan.');
        return;
      }

      setPeriodMonth(existingBudget.period_month);
      setAmountInput(String(Math.round(existingBudget.amount)));
      if (existingBudget.category_id) {
        setScope('category');
        setSelectedCategoryId(existingBudget.category_id);
      } else {
        setScope('overall');
        setSelectedCategoryId(null);
      }
    } else if (expensesOnly.length > 0) {
      setSelectedCategoryId(expensesOnly[0].id);
    }
  };

  const handleRetryLoad = () => {
    setIsLoadingInitial(true);
    setLoadError(null);

    Promise.all([
      isEditMode && id ? getBudgetById(id) : Promise.resolve(null),
      userId ? getCategories(userId) : Promise.resolve([]),
    ])
      .then(([existingBudget, allCategories]) =>
        applyInitialData(existingBudget, allCategories),
      )
      .catch((err: unknown) => setLoadError(mapFinanceError(err)))
      .finally(() => setIsLoadingInitial(false));
  };

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      isEditMode && id ? getBudgetById(id) : Promise.resolve(null),
      userId ? getCategories(userId) : Promise.resolve([]),
    ])
      .then(([existingBudget, allCategories]) => {
        if (!cancelled) {
          applyInitialData(existingBudget, allCategories);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(mapFinanceError(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingInitial(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEditMode, userId]);

  const handleSave = async () => {
    setFormError(null);

    const parsedAmount = parseAmount(amountInput);
    let hasError = false;

    if (parsedAmount <= 0) {
      setAmountError('Batas budget harus lebih dari Rp 0.');
      hasError = true;
    } else {
      setAmountError(undefined);
    }

    if (scope === 'category' && !selectedCategoryId) {
      setCategoryError('Pilih kategori pengeluaran terlebih dahulu.');
      hasError = true;
    } else {
      setCategoryError(undefined);
    }

    if (hasError) {
      return;
    }

    if (!userId) {
      setFormError('Sesi login tidak ditemukan. Silakan masuk kembali.');
      return;
    }

    setIsSubmitting(true);

    try {
      await upsertBudget(
        userId,
        periodMonth,
        parsedAmount,
        scope === 'category' ? selectedCategoryId : null,
      );
      void rewardBudgetCreated(userId).then((feedback) =>
        notifyRewardFeedback(feedback),
      );
      router.back();
    } catch (err: unknown) {
      setFormError(mapFinanceError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = () => {
    if (!id || isDeleting) {
      return;
    }

    confirmAction({
      title: 'Hapus Budget',
      message: 'Yakin ingin menghapus budget ini?',
      confirmText: 'Hapus',
      destructive: true,
      onConfirm: async () => {
        setIsDeleting(true);
        try {
          await deleteBudget(id);
          router.back();
        } catch (err: unknown) {
          setFormError(mapFinanceError(err));
        } finally {
          setIsDeleting(false);
        }
      },
    });
  };

  const parsedPreview = parseAmount(amountInput);
  const dangerFg = isDark ? '#0D1C17' : '#FFFFFF';

  return (
    <ScreenContainer
      scrollable
      keyboardAvoiding
      edges={['top', 'bottom', 'left', 'right']}
    >
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          style={styles.iconButton}
        >
          <ArrowLeft size={22} color={colors.primary} />
        </Pressable>

        <Text style={styles.headerTitle}>
          {isEditMode ? 'Edit Budget' : 'Atur Budget'}
        </Text>

        {isEditMode ? (
          <Pressable
            onPress={handleConfirmDelete}
            disabled={isDeleting || isSubmitting}
            accessibilityRole="button"
            accessibilityLabel="Hapus budget"
            style={styles.iconButton}
          >
            <Trash2 size={18} color={colors.danger} />
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {isLoadingInitial ? (
        <LoadingState fullScreen message="Menyiapkan pengaturan budget..." />
      ) : loadError ? (
        <Card style={styles.stateCard}>
          <ErrorState
            title="Tidak Dapat Memuat Budget"
            message={loadError}
            onRetry={handleRetryLoad}
          />
        </Card>
      ) : (
        <Card style={styles.formCard}>
          <View style={styles.periodPill}>
            <Calendar size={14} color={colors.onAccentSoft} />
            <Text style={styles.periodPillText}>
              Periode: {formatPeriodMonthLabel(periodMonth, true)}
            </Text>
          </View>

          {formError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <AlertCircle size={18} color={colors.danger} />
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Cakupan Budget</Text>
            <View style={styles.scopeRow}>
              <Pressable
                onPress={() => {
                  setScope('overall');
                  setCategoryError(undefined);
                }}
                disabled={isSubmitting || isEditMode}
                accessibilityRole="button"
                accessibilityState={{ selected: scope === 'overall' }}
                style={[
                  styles.scopePill,
                  scope === 'overall' && styles.scopePillActive,
                ]}
              >
                <Text
                  style={[
                    styles.scopePillText,
                    scope === 'overall' && styles.scopePillTextActive,
                  ]}
                >
                  Bulanan Keseluruhan
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setScope('category')}
                disabled={isSubmitting || isEditMode}
                accessibilityRole="button"
                accessibilityState={{ selected: scope === 'category' }}
                style={[
                  styles.scopePill,
                  scope === 'category' && styles.scopePillActive,
                ]}
              >
                <Text
                  style={[
                    styles.scopePillText,
                    scope === 'category' && styles.scopePillTextActive,
                  ]}
                >
                  Per Kategori
                </Text>
              </Pressable>
            </View>
          </View>

          {scope === 'category' ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Kategori Pengeluaran</Text>
              {expenseCategories.length === 0 ? (
                <Text style={styles.helperNote}>
                  Belum ada kategori pengeluaran tersedia.
                </Text>
              ) : (
                <View style={styles.categoryChips}>
                  {expenseCategories.map((cat) => {
                    const selected = selectedCategoryId === cat.id;
                    const dotColor =
                      isDark && cat.color.toUpperCase() === '#173C30'
                        ? colors.primary
                        : cat.color;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => {
                          setSelectedCategoryId(cat.id);
                          setCategoryError(undefined);
                        }}
                        disabled={isSubmitting || isEditMode}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        style={[
                          styles.categoryChip,
                          selected && styles.categoryChipSelected,
                        ]}
                      >
                        <View
                          style={[
                            styles.categoryDot,
                            { backgroundColor: dotColor },
                          ]}
                        />
                        <Text
                          style={[
                            styles.categoryChipText,
                            selected && styles.categoryChipTextSelected,
                          ]}
                        >
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              {categoryError ? (
                <Text style={styles.inlineError} accessibilityRole="alert">
                  {categoryError}
                </Text>
              ) : null}
            </View>
          ) : null}

          <Input
            label="Batas Budget (Rp)"
            placeholder="Contoh: 2500000"
            value={amountInput}
            onChangeText={(text) => {
              setAmountInput(text.replace(/[^0-9]/g, ''));
              if (amountError) {
                setAmountError(undefined);
              }
            }}
            error={amountError}
            helperText={
              parsedPreview > 0 ? formatCurrency(parsedPreview) : undefined
            }
            keyboardType="numeric"
            editable={!isSubmitting}
          />

          <View style={styles.actions}>
            <Button
              title="Simpan Budget"
              variant="primary"
              loading={isSubmitting}
              disabled={isSubmitting || isDeleting}
              onPress={() => void handleSave()}
            />

            {isEditMode ? (
              <Button
                title="Hapus Budget"
                variant="danger"
                loading={isDeleting}
                disabled={isDeleting || isSubmitting}
                onPress={handleConfirmDelete}
                leftIcon={<Trash2 size={16} color={dangerFg} />}
              />
            ) : null}
          </View>
        </Card>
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
      marginBottom: spacing.xl,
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
    formCard: {
      gap: spacing.lg,
    },
    periodPill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.xs,
      backgroundColor: colors.accentSoft,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radius.full,
    },
    periodPillText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.onAccentSoft,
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
    section: {
      gap: spacing.sm,
    },
    sectionLabel: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    scopeRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    scopePill: {
      flex: 1,
      minHeight: 46,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    scopePillActive: {
      borderColor: colors.primary,
      backgroundColor: colors.accentSoft,
    },
    scopePillText: {
      ...typography.caption,
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
      textAlign: 'center',
    },
    scopePillTextActive: {
      color: colors.onAccentSoft,
    },
    categoryChips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    categoryChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minHeight: 44,
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      backgroundColor: colors.background,
      borderWidth: 1.5,
      borderColor: colors.border,
    },
    categoryChipSelected: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.primary,
    },
    categoryDot: {
      width: 10,
      height: 10,
      borderRadius: radius.full,
    },
    categoryChipText: {
      ...typography.caption,
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    categoryChipTextSelected: {
      color: colors.onAccentSoft,
    },
    helperNote: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    inlineError: {
      ...typography.caption,
      color: colors.danger,
    },
    actions: {
      gap: spacing.md,
      marginTop: spacing.xs,
    },
  });
}
