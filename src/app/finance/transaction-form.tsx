import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';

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
  createCustomCategory,
  createTransaction,
  deleteTransaction,
  formatCurrency,
  getCategories,
  getTransactionById,
  mapFinanceError,
  parseAmount,
  TransactionDatePicker,
  updateTransaction,
  type FinanceCategory,
  type FinanceType,
} from '@/features/finance';
import { getLocalDateString, HABIT_COLORS } from '@/features/habits';
import {
  rewardTransactionLogged,
  useGamificationToast,
} from '@/features/gamification';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

export default function TransactionFormScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user } = useAuth();
  const { notifyRewardFeedback } = useGamificationToast();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const userId = user?.id;

  const isEditMode = Boolean(id);

  const [type, setType] = useState<FinanceType>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [transactionDate, setTransactionDate] = useState<string>(() =>
    getLocalDateString(),
  );
  const [note, setNote] = useState('');

  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [isLoadingInitial, setIsLoadingInitial] = useState(isEditMode);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | undefined>(undefined);

  // Quick "+ Kategori Baru" modal state
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState<string>(
    HABIT_COLORS[0].hex,
  );
  const [newCategoryError, setNewCategoryError] = useState<string | undefined>(
    undefined,
  );
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  const applyInitialData = (
    existingTx: Awaited<ReturnType<typeof getTransactionById>>,
    loadedCategories: FinanceCategory[],
  ) => {
    setCategories(loadedCategories);

    if (isEditMode) {
      if (!existingTx) {
        setLoadError('Transaksi tidak ditemukan.');
        return;
      }

      setType(existingTx.type);
      setAmountInput(String(Math.round(existingTx.amount)));
      setSelectedCategoryId(existingTx.category_id);
      setTransactionDate(existingTx.transaction_date);
      setNote(existingTx.note ?? '');
    } else {
      const firstExpense = loadedCategories.find((c) => c.type === 'expense');
      setSelectedCategoryId(firstExpense?.id ?? null);
    }
  };

  const handleRetryLoad = () => {
    setIsLoadingInitial(true);
    setLoadError(null);

    Promise.all([
      isEditMode && id ? getTransactionById(id) : Promise.resolve(null),
      userId ? getCategories(userId) : Promise.resolve([]),
    ])
      .then(([existingTx, loadedCategories]) =>
        applyInitialData(existingTx, loadedCategories),
      )
      .catch((err: unknown) => setLoadError(mapFinanceError(err)))
      .finally(() => setIsLoadingInitial(false));
  };

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      isEditMode && id ? getTransactionById(id) : Promise.resolve(null),
      userId ? getCategories(userId) : Promise.resolve([]),
    ])
      .then(([existingTx, loadedCategories]) => {
        if (!cancelled) {
          applyInitialData(existingTx, loadedCategories);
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

  const categoriesForType = useMemo(
    () => categories.filter((cat) => cat.type === type),
    [categories, type],
  );

  const handleSwitchType = (nextType: FinanceType) => {
    if (nextType === type) {
      return;
    }
    setType(nextType);
    const matching = categories.filter((cat) => cat.type === nextType);
    setSelectedCategoryId(matching[0]?.id ?? null);
  };

  const handleCreateCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setNewCategoryError('Nama kategori wajib diisi.');
      return;
    }
    if (!userId) {
      return;
    }

    setNewCategoryError(undefined);
    setIsCreatingCategory(true);

    try {
      const created = await createCustomCategory(userId, {
        name: trimmed,
        type,
        color: newCategoryColor,
      });
      setCategories((prev) => [...prev, created]);
      setSelectedCategoryId(created.id);
      setNewCategoryName('');
      setIsCategoryModalOpen(false);
    } catch (err: unknown) {
      setNewCategoryError(mapFinanceError(err));
    } finally {
      setIsCreatingCategory(false);
    }
  };

  const handleSave = async () => {
    setFormError(null);

    const parsedAmount = parseAmount(amountInput);
    if (parsedAmount <= 0) {
      setAmountError('Nominal transaksi harus lebih dari Rp 0.');
      return;
    }
    setAmountError(undefined);

    if (!userId) {
      setFormError('Sesi login tidak ditemukan. Silakan masuk kembali.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        category_id: selectedCategoryId,
        type,
        amount: parsedAmount,
        transaction_date: transactionDate,
        note: note.trim() || null,
      };

      if (isEditMode && id) {
        await updateTransaction(id, payload);
      } else {
        await createTransaction(userId, payload);
        void rewardTransactionLogged(userId, {
          dateString: getLocalDateString(),
        }).then((feedback) => notifyRewardFeedback(feedback));
      }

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
      title: 'Hapus Transaksi',
      message: 'Yakin ingin menghapus transaksi ini?',
      confirmText: 'Hapus',
      destructive: true,
      onConfirm: async () => {
        setIsDeleting(true);
        try {
          await deleteTransaction(id);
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
          {isEditMode ? 'Edit Transaksi' : 'Catat Transaksi'}
        </Text>

        {isEditMode ? (
          <Pressable
            onPress={handleConfirmDelete}
            disabled={isDeleting || isSubmitting}
            accessibilityRole="button"
            accessibilityLabel="Hapus transaksi"
            style={styles.iconButton}
          >
            <Trash2 size={18} color={colors.danger} />
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {isLoadingInitial ? (
        <LoadingState fullScreen message="Menyiapkan form transaksi..." />
      ) : loadError ? (
        <Card style={styles.stateCard}>
          <ErrorState
            title="Tidak Dapat Memuat Transaksi"
            message={loadError}
            onRetry={handleRetryLoad}
          />
        </Card>
      ) : (
        <Card style={styles.formCard}>
          {formError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <AlertCircle size={18} color={colors.danger} />
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          ) : null}

          {/* Type Toggle */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Tipe Transaksi</Text>
            <View style={styles.typeRow}>
              <Pressable
                onPress={() => handleSwitchType('expense')}
                disabled={isSubmitting}
                accessibilityRole="button"
                accessibilityState={{ selected: type === 'expense' }}
                style={[
                  styles.typePill,
                  type === 'expense' && styles.typePillExpenseActive,
                ]}
              >
                <Text
                  style={[
                    styles.typePillText,
                    type === 'expense' && styles.typePillExpenseText,
                  ]}
                >
                  Pengeluaran
                </Text>
              </Pressable>

              <Pressable
                onPress={() => handleSwitchType('income')}
                disabled={isSubmitting}
                accessibilityRole="button"
                accessibilityState={{ selected: type === 'income' }}
                style={[
                  styles.typePill,
                  type === 'income' && styles.typePillIncomeActive,
                ]}
              >
                <Text
                  style={[
                    styles.typePillText,
                    type === 'income' && styles.typePillIncomeText,
                  ]}
                >
                  Pemasukan
                </Text>
              </Pressable>
            </View>
          </View>

          <Input
            label="Nominal (Rp)"
            placeholder="Contoh: 50000"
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

          {/* Category Picker */}
          <View style={styles.section}>
            <View style={styles.categoryHeader}>
              <Text style={styles.sectionLabel}>Kategori</Text>
              <Pressable
                onPress={() => {
                  setNewCategoryName('');
                  setNewCategoryError(undefined);
                  setIsCategoryModalOpen(true);
                }}
                disabled={isSubmitting}
                accessibilityRole="button"
                style={styles.addCategoryChip}
              >
                <Plus size={14} color={colors.onAccentSoft} />
                <Text style={styles.addCategoryText}>Kategori Baru</Text>
              </Pressable>
            </View>

            <View style={styles.categoryChips}>
              {categoriesForType.map((cat) => {
                const isSelected = selectedCategoryId === cat.id;
                const dotColor =
                  isDark && cat.color.toUpperCase() === '#173C30'
                    ? colors.primary
                    : cat.color;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setSelectedCategoryId(cat.id)}
                    disabled={isSubmitting}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    style={[
                      styles.categoryChip,
                      isSelected && styles.categoryChipSelected,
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
                        isSelected && styles.categoryChipTextSelected,
                      ]}
                    >
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <TransactionDatePicker
            value={transactionDate}
            onChange={setTransactionDate}
            disabled={isSubmitting}
          />

          <Input
            label="Catatan (Opsional)"
            placeholder="Contoh: Makan siang bersama tim"
            value={note}
            onChangeText={setNote}
            editable={!isSubmitting}
            maxLength={150}
          />

          <View style={styles.actions}>
            <Button
              title={isEditMode ? 'Simpan Perubahan' : 'Simpan Transaksi'}
              variant="primary"
              loading={isSubmitting}
              disabled={isSubmitting || isDeleting}
              onPress={() => void handleSave()}
            />

            {isEditMode ? (
              <Button
                title="Hapus Transaksi"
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

      {/* Modal: + Kategori Baru */}
      <Modal
        visible={isCategoryModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCategoryModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Kategori {type === 'income' ? 'Pemasukan' : 'Pengeluaran'} Baru
              </Text>
              <Pressable
                onPress={() => setIsCategoryModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                style={styles.modalClose}
              >
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <Input
              label="Nama Kategori"
              placeholder="Contoh: Kopi & Camilan"
              value={newCategoryName}
              onChangeText={(text) => {
                setNewCategoryName(text);
                if (newCategoryError) {
                  setNewCategoryError(undefined);
                }
              }}
              error={newCategoryError}
              editable={!isCreatingCategory}
              maxLength={40}
            />

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Warna</Text>
              <View style={styles.colorRow}>
                {HABIT_COLORS.map((option) => {
                  const selected = newCategoryColor === option.hex;
                  return (
                    <Pressable
                      key={option.hex}
                      onPress={() => setNewCategoryColor(option.hex)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      style={[
                        styles.colorOuter,
                        selected && styles.colorOuterSelected,
                      ]}
                    >
                      <View
                        style={[
                          styles.colorInner,
                          { backgroundColor: option.hex },
                        ]}
                      >
                        {selected ? (
                          <Check size={14} color="#FFFFFF" strokeWidth={3} />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Button
              title="Simpan Kategori"
              variant="primary"
              loading={isCreatingCategory}
              disabled={isCreatingCategory}
              onPress={() => void handleCreateCategory()}
            />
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
    typeRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    typePill: {
      flex: 1,
      minHeight: 46,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    typePillExpenseActive: {
      borderColor: colors.danger,
      backgroundColor: isDark ? 'rgba(224, 108, 96, 0.16)' : '#FDECEC',
    },
    typePillIncomeActive: {
      borderColor: colors.primary,
      backgroundColor: colors.accentSoft,
    },
    typePillText: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    typePillExpenseText: {
      color: colors.danger,
    },
    typePillIncomeText: {
      color: colors.onAccentSoft,
    },
    categoryHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    addCategoryChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      minHeight: 44,
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      backgroundColor: colors.accentSoft,
    },
    addCategoryText: {
      ...typography.caption,
      fontWeight: '700',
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
    actions: {
      gap: spacing.md,
      marginTop: spacing.xs,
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
    colorRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    colorOuter: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      padding: 3,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    colorOuterSelected: {
      borderColor: colors.primary,
    },
    colorInner: {
      flex: 1,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
