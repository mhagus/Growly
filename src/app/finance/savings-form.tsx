import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertCircle, ArrowLeft, Trash2 } from 'lucide-react-native';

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
  createSavingsGoal,
  deleteSavingsGoal,
  formatCurrency,
  getSavingsGoalById,
  mapFinanceError,
  parseAmount,
  updateSavingsGoal,
} from '@/features/finance';
import {
  buildFinancialAchievementPayload,
  useCelebration,
} from '@/features/celebration';
import {
  rewardSavingsCompleted,
  useGamificationToast,
} from '@/features/gamification';
import { DeadlinePicker } from '@/features/goals';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

export default function SavingsFormScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user } = useAuth();
  const { notifyRewardFeedback } = useGamificationToast();
  const { triggerCelebration } = useCelebration();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const userId = user?.id;
  const wasCompletedInitiallyRef = useRef(false);

  const isEditMode = Boolean(id);

  const [title, setTitle] = useState('');
  const [targetAmountInput, setTargetAmountInput] = useState('');
  const [currentAmountInput, setCurrentAmountInput] = useState('0');
  const [targetDate, setTargetDate] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const [isLoadingInitial, setIsLoadingInitial] = useState(isEditMode);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | undefined>(undefined);
  const [targetError, setTargetError] = useState<string | undefined>(undefined);
  const [currentError, setCurrentError] = useState<string | undefined>(undefined);

  const applyLoadedGoal = (
    existing: Awaited<ReturnType<typeof getSavingsGoalById>>,
  ) => {
    if (!existing) {
      setLoadError('Target tabungan tidak ditemukan.');
      return;
    }

    setTitle(existing.title);
    setTargetAmountInput(String(Math.round(existing.target_amount)));
    setCurrentAmountInput(String(Math.round(existing.current_amount)));
    setTargetDate(existing.target_date);
    setNote(existing.note ?? '');
    wasCompletedInitiallyRef.current = existing.status === 'completed';
  };

  const handleRetryLoad = () => {
    if (!id) {
      return;
    }
    setIsLoadingInitial(true);
    setLoadError(null);

    getSavingsGoalById(id)
      .then((existing) => applyLoadedGoal(existing))
      .catch((err: unknown) => setLoadError(mapFinanceError(err)))
      .finally(() => setIsLoadingInitial(false));
  };

  useEffect(() => {
    if (!isEditMode || !id) {
      return;
    }

    let cancelled = false;
    getSavingsGoalById(id)
      .then((existing) => {
        if (!cancelled) {
          applyLoadedGoal(existing);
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
  }, [id, isEditMode]);

  const handleSave = async () => {
    setFormError(null);

    const trimmedTitle = title.trim();
    const parsedTarget = parseAmount(targetAmountInput);
    const parsedCurrent =
      currentAmountInput.trim() === '' ? 0 : parseAmount(currentAmountInput);

    let hasError = false;

    if (!trimmedTitle) {
      setTitleError('Judul target tabungan wajib diisi.');
      hasError = true;
    } else {
      setTitleError(undefined);
    }

    if (parsedTarget <= 0) {
      setTargetError('Target nominal harus lebih dari Rp 0.');
      hasError = true;
    } else {
      setTargetError(undefined);
    }

    if (parsedCurrent < 0) {
      setCurrentError('Saldo awal tidak boleh negatif.');
      hasError = true;
    } else {
      setCurrentError(undefined);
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
      const payload = {
        title: trimmedTitle,
        target_amount: parsedTarget,
        current_amount: parsedCurrent,
        target_date: targetDate,
        note: note.trim() || null,
      };

      const savedGoal =
        isEditMode && id
          ? await updateSavingsGoal(id, payload)
          : await createSavingsGoal(userId, payload);

      if (
        savedGoal.status === 'completed' &&
        (!isEditMode || !wasCompletedInitiallyRef.current)
      ) {
        void rewardSavingsCompleted(userId, {
          savingsGoalId: savedGoal.id,
          title: savedGoal.title,
        }).then((feedback) => notifyRewardFeedback(feedback));

        void triggerCelebration(
          buildFinancialAchievementPayload({
            savingsGoalId: savedGoal.id,
            title: savedGoal.title,
            currentAmount: savedGoal.current_amount,
            targetAmount: savedGoal.target_amount,
          }),
        );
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
      title: 'Hapus Target Tabungan',
      message: 'Yakin ingin menghapus target tabungan ini?',
      confirmText: 'Hapus',
      destructive: true,
      onConfirm: async () => {
        setIsDeleting(true);
        try {
          await deleteSavingsGoal(id);
          router.back();
        } catch (err: unknown) {
          setFormError(mapFinanceError(err));
        } finally {
          setIsDeleting(false);
        }
      },
    });
  };

  const targetPreview = parseAmount(targetAmountInput);
  const currentPreview = parseAmount(currentAmountInput);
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
          {isEditMode ? 'Edit Target Tabungan' : 'Target Tabungan Baru'}
        </Text>

        {isEditMode ? (
          <Pressable
            onPress={handleConfirmDelete}
            disabled={isDeleting || isSubmitting}
            accessibilityRole="button"
            accessibilityLabel="Hapus target tabungan"
            style={styles.iconButton}
          >
            <Trash2 size={18} color={colors.danger} />
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {isLoadingInitial ? (
        <LoadingState fullScreen message="Memuat target tabungan..." />
      ) : loadError ? (
        <Card style={styles.stateCard}>
          <ErrorState
            title="Tidak Dapat Memuat Target"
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

          <Input
            label="Nama Target Tabungan"
            placeholder="Contoh: Dana Darurat 6 Bulan"
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              if (titleError) {
                setTitleError(undefined);
              }
            }}
            error={titleError}
            editable={!isSubmitting}
            maxLength={100}
          />

          <Input
            label="Target Nominal (Rp)"
            placeholder="Contoh: 10000000"
            value={targetAmountInput}
            onChangeText={(text) => {
              setTargetAmountInput(text.replace(/[^0-9]/g, ''));
              if (targetError) {
                setTargetError(undefined);
              }
            }}
            error={targetError}
            helperText={
              targetPreview > 0 ? formatCurrency(targetPreview) : undefined
            }
            keyboardType="numeric"
            editable={!isSubmitting}
          />

          <Input
            label={isEditMode ? 'Saldo Terkumpul Saat Ini (Rp)' : 'Saldo Awal (Rp)'}
            placeholder="0"
            value={currentAmountInput}
            onChangeText={(text) => {
              setCurrentAmountInput(text.replace(/[^0-9]/g, ''));
              if (currentError) {
                setCurrentError(undefined);
              }
            }}
            error={currentError}
            helperText={
              currentPreview > 0 ? formatCurrency(currentPreview) : 'Rp 0'
            }
            keyboardType="numeric"
            editable={!isSubmitting}
          />

          <DeadlinePicker
            value={targetDate}
            onChange={setTargetDate}
            disabled={isSubmitting}
          />

          <Input
            label="Catatan (Opsional)"
            placeholder="Contoh: Sisihkan 10% gaji setiap awal bulan"
            value={note}
            onChangeText={setNote}
            editable={!isSubmitting}
            multiline
            numberOfLines={3}
            inputStyle={styles.multilineInput}
            maxLength={200}
          />

          <View style={styles.actions}>
            <Button
              title={isEditMode ? 'Simpan Perubahan' : 'Simpan Target'}
              variant="primary"
              loading={isSubmitting}
              disabled={isSubmitting || isDeleting}
              onPress={() => void handleSave()}
            />

            {isEditMode ? (
              <Button
                title="Hapus Target Tabungan"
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
    multilineInput: {
      minHeight: 72,
      textAlignVertical: 'top',
    },
    actions: {
      gap: spacing.md,
      marginTop: spacing.xs,
    },
  });
}
