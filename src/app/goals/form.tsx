import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertCircle, ArrowLeft, Check } from 'lucide-react-native';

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
  createGoal,
  DeadlinePicker,
  getAvailableHabitsForLinking,
  getGoalById,
  mapGoalError,
  updateGoal,
  type LinkedHabitSummary,
} from '@/features/goals';
import { formatHabitSchedule } from '@/features/habits';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

export default function GoalFormScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const userId = user?.id;
  const isEditMode = Boolean(id);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetDate, setTargetDate] = useState<string | null>(null);
  const [selectedHabitIds, setSelectedHabitIds] = useState<string[]>([]);
  const [availableHabits, setAvailableHabits] = useState<LinkedHabitSummary[]>([]);

  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | undefined>(undefined);

  const applyInitialData = (
    existingGoal: Awaited<ReturnType<typeof getGoalById>>,
    habits: LinkedHabitSummary[],
  ) => {
    setAvailableHabits(habits);

    if (isEditMode) {
      if (!existingGoal) {
        setLoadError('Goal tidak ditemukan.');
        return;
      }

      setTitle(existingGoal.title);
      setDescription(existingGoal.description ?? '');
      setTargetDate(existingGoal.target_date);
      setSelectedHabitIds(existingGoal.linkedHabitIds);
    }
  };

  const handleRetryLoad = () => {
    setIsLoadingInitial(true);
    setLoadError(null);

    Promise.all([
      isEditMode && id ? getGoalById(id) : Promise.resolve(null),
      userId ? getAvailableHabitsForLinking(userId) : Promise.resolve([]),
    ])
      .then(([existingGoal, habits]) => applyInitialData(existingGoal, habits))
      .catch((err: unknown) => setLoadError(mapGoalError(err)))
      .finally(() => setIsLoadingInitial(false));
  };

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      isEditMode && id ? getGoalById(id) : Promise.resolve(null),
      userId ? getAvailableHabitsForLinking(userId) : Promise.resolve([]),
    ])
      .then(([existingGoal, habits]) => {
        if (!cancelled) {
          applyInitialData(existingGoal, habits);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(mapGoalError(err));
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

  const toggleHabitSelection = (habitId: string) => {
    setSelectedHabitIds((prev) =>
      prev.includes(habitId)
        ? prev.filter((item) => item !== habitId)
        : [...prev, habitId],
    );
  };

  const handleSave = async () => {
    setFormError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError('Judul goal wajib diisi.');
      return;
    }
    setTitleError(undefined);

    if (!userId) {
      setFormError('Sesi login tidak ditemukan. Silakan masuk kembali.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        title: trimmedTitle,
        description: description.trim() || null,
        target_date: targetDate,
        linked_habit_ids: selectedHabitIds,
      };

      if (isEditMode && id) {
        await updateGoal(id, payload);
      } else {
        await createGoal(userId, payload);
      }

      router.back();
    } catch (err: unknown) {
      setFormError(mapGoalError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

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
          style={styles.backButton}
        >
          <ArrowLeft size={22} color={colors.primary} />
        </Pressable>
        <Text style={styles.headerTitle}>
          {isEditMode ? 'Edit Goal' : 'Tambah Goal Baru'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {isLoadingInitial ? (
        <LoadingState fullScreen message="Menyiapkan form goal..." />
      ) : loadError ? (
        <Card style={styles.stateCard}>
          <ErrorState
            title="Tidak Dapat Memuat Data"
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
            label="Judul Goal"
            placeholder="Contoh: Lari 5K tanpa berhenti"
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
            label="Alasan / Deskripsi (Opsional)"
            placeholder="Contoh: Supaya lebih bugar dan siap ikut fun run akhir tahun"
            value={description}
            onChangeText={setDescription}
            editable={!isSubmitting}
            multiline
            numberOfLines={3}
            inputStyle={styles.multilineInput}
            maxLength={300}
          />

          <DeadlinePicker
            value={targetDate}
            onChange={setTargetDate}
            disabled={isSubmitting}
          />

          <View style={styles.habitsSection}>
            <Text style={styles.sectionLabel}>Hubungkan dengan Habit (Opsional)</Text>
            <Text style={styles.sectionHelper}>
              Pilih kebiasaan harian yang mendukung tercapainya goal ini.
            </Text>

            {availableHabits.length === 0 ? (
              <View style={styles.noHabitsBox}>
                <Text style={styles.noHabitsText}>
                  Kamu belum memiliki habit. Kamu tetap dapat membuat goal ini dan menghubungkan habit nanti.
                </Text>
              </View>
            ) : (
              <View style={styles.habitChecklist}>
                {availableHabits.map((habit) => {
                  const selected = selectedHabitIds.includes(habit.id);
                  const dotColor =
                    isDark && habit.color.toUpperCase() === '#173C30'
                      ? colors.primary
                      : habit.color;
                  return (
                    <Pressable
                      key={habit.id}
                      onPress={() => toggleHabitSelection(habit.id)}
                      disabled={isSubmitting}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                      style={[
                        styles.habitOption,
                        selected && styles.habitOptionSelected,
                      ]}
                    >
                      <View
                        style={[
                          styles.habitColorDot,
                          { backgroundColor: dotColor },
                        ]}
                      />
                      <View style={styles.habitOptionInfo}>
                        <Text
                          style={[
                            styles.habitOptionTitle,
                            selected && styles.habitOptionTitleSelected,
                          ]}
                          numberOfLines={1}
                        >
                          {habit.title}
                        </Text>
                        <Text style={styles.habitOptionSchedule}>
                          {formatHabitSchedule(habit)}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.checkbox,
                          selected && styles.checkboxSelected,
                        ]}
                      >
                        {selected ? (
                          <Check size={14} color={colors.onPrimary} strokeWidth={3} />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <Button
            title={isEditMode ? 'Simpan Perubahan' : 'Simpan Goal'}
            variant="primary"
            loading={isSubmitting}
            disabled={isSubmitting}
            onPress={() => void handleSave()}
            style={styles.submitButton}
          />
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
      minHeight: 76,
      textAlignVertical: 'top',
    },
    habitsSection: {
      gap: spacing.xs,
    },
    sectionLabel: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    sectionHelper: {
      ...typography.caption,
      color: colors.textSecondary,
      marginBottom: spacing.xs,
    },
    noHabitsBox: {
      backgroundColor: colors.background,
      borderRadius: radius.lg,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    noHabitsText: {
      ...typography.caption,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    habitChecklist: {
      gap: spacing.sm,
    },
    habitOption: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 52,
      backgroundColor: colors.background,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    habitOptionSelected: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.primary,
    },
    habitColorDot: {
      width: 10,
      height: 10,
      borderRadius: radius.full,
    },
    habitOptionInfo: {
      flex: 1,
    },
    habitOptionTitle: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    habitOptionTitleSelected: {
      color: colors.onAccentSoft,
    },
    habitOptionSchedule: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: radius.sm,
      borderWidth: 1.5,
      borderColor: colors.primary,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxSelected: {
      backgroundColor: colors.primary,
    },
    submitButton: {
      marginTop: spacing.xs,
    },
  });
}
