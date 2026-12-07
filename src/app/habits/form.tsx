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
  createHabit,
  DAY_OPTIONS,
  getHabitById,
  HABIT_COLORS,
  mapHabitError,
  updateHabit,
  type HabitFrequency,
} from '@/features/habits';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

export default function HabitFormScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const isEditMode = Boolean(id);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [frequencyType, setFrequencyType] = useState<HabitFrequency>('daily');
  const [targetDays, setTargetDays] = useState<number[]>([1, 3, 5]);
  const [selectedColor, setSelectedColor] = useState<string>(HABIT_COLORS[0].hex);

  const [isLoadingInitial, setIsLoadingInitial] = useState(isEditMode);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | undefined>(undefined);
  const [daysError, setDaysError] = useState<string | undefined>(undefined);

  const applyLoadedHabit = (
    existing: Awaited<ReturnType<typeof getHabitById>>,
  ) => {
    if (!existing) {
      setLoadError('Habit tidak ditemukan.');
      return;
    }

    setTitle(existing.title);
    setDescription(existing.description ?? '');
    setFrequencyType(existing.frequency_type);
    setTargetDays(
      existing.frequency_type === 'weekly' && existing.target_days.length > 0
        ? existing.target_days
        : [1, 3, 5],
    );
    setSelectedColor(existing.color);
  };

  const handleRetryLoad = () => {
    if (!id) {
      return;
    }
    setIsLoadingInitial(true);
    setLoadError(null);
    getHabitById(id)
      .then((existing) => applyLoadedHabit(existing))
      .catch((err: unknown) => setLoadError(mapHabitError(err)))
      .finally(() => setIsLoadingInitial(false));
  };

  useEffect(() => {
    if (!isEditMode || !id) {
      return;
    }

    let cancelled = false;
    getHabitById(id)
      .then((existing) => {
        if (!cancelled) {
          applyLoadedHabit(existing);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(mapHabitError(err));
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

  const toggleDay = (dayValue: number) => {
    setDaysError(undefined);
    setTargetDays((prev) =>
      prev.includes(dayValue)
        ? prev.filter((item) => item !== dayValue)
        : [...prev, dayValue].sort((a, b) => a - b),
    );
  };

  const handleSave = async () => {
    setFormError(null);

    const trimmedTitle = title.trim();
    let hasError = false;

    if (!trimmedTitle) {
      setTitleError('Judul habit wajib diisi.');
      hasError = true;
    } else {
      setTitleError(undefined);
    }

    if (frequencyType === 'weekly' && targetDays.length === 0) {
      setDaysError('Pilih minimal 1 hari untuk jadwal mingguan.');
      hasError = true;
    } else {
      setDaysError(undefined);
    }

    if (hasError) {
      return;
    }

    if (!user?.id) {
      setFormError('Sesi login tidak ditemukan. Silakan masuk kembali.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        title: trimmedTitle,
        description: description.trim() || null,
        frequency_type: frequencyType,
        target_days: frequencyType === 'weekly' ? targetDays : [0, 1, 2, 3, 4, 5, 6],
        color: selectedColor,
      };

      if (isEditMode && id) {
        await updateHabit(id, payload);
      } else {
        await createHabit(user.id, payload);
      }

      router.back();
    } catch (err: unknown) {
      setFormError(mapHabitError(err));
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
          {isEditMode ? 'Edit Habit' : 'Tambah Habit Baru'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {isLoadingInitial ? (
        <LoadingState fullScreen message="Memuat data habit..." />
      ) : loadError ? (
        <Card style={styles.stateCard}>
          <ErrorState
            title="Tidak Dapat Memuat Habit"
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
            label="Judul Habit"
            placeholder="Contoh: Minum air 2 liter"
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              if (titleError) {
                setTitleError(undefined);
              }
            }}
            error={titleError}
            editable={!isSubmitting}
            maxLength={80}
          />

          <Input
            label="Catatan Singkat (Opsional)"
            placeholder="Contoh: 1 gelas setelah bangun tidur"
            value={description}
            onChangeText={setDescription}
            editable={!isSubmitting}
            multiline
            numberOfLines={3}
            inputStyle={styles.multilineInput}
            maxLength={200}
          />

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Jadwal</Text>
            <View style={styles.frequencyRow}>
              <Pressable
                onPress={() => {
                  setFrequencyType('daily');
                  setDaysError(undefined);
                }}
                disabled={isSubmitting}
                accessibilityRole="button"
                accessibilityState={{ selected: frequencyType === 'daily' }}
                style={[
                  styles.frequencyPill,
                  frequencyType === 'daily' && styles.frequencyPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.frequencyPillText,
                    frequencyType === 'daily' && styles.frequencyPillTextActive,
                  ]}
                >
                  Setiap Hari
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setFrequencyType('weekly')}
                disabled={isSubmitting}
                accessibilityRole="button"
                accessibilityState={{ selected: frequencyType === 'weekly' }}
                style={[
                  styles.frequencyPill,
                  frequencyType === 'weekly' && styles.frequencyPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.frequencyPillText,
                    frequencyType === 'weekly' && styles.frequencyPillTextActive,
                  ]}
                >
                  Hari Tertentu
                </Text>
              </Pressable>
            </View>

            {frequencyType === 'weekly' ? (
              <View style={styles.daysBlock}>
                <View style={styles.daysRow}>
                  {DAY_OPTIONS.map((day) => {
                    const selected = targetDays.includes(day.value);
                    return (
                      <Pressable
                        key={day.value}
                        onPress={() => toggleDay(day.value)}
                        disabled={isSubmitting}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={day.full}
                        style={[
                          styles.dayPill,
                          selected && styles.dayPillSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayPillText,
                            selected && styles.dayPillTextSelected,
                          ]}
                        >
                          {day.short}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {daysError ? (
                  <Text style={styles.inlineError} accessibilityRole="alert">
                    {daysError}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Warna Aksen</Text>
            <View style={styles.colorRow}>
              {HABIT_COLORS.map((colorOption) => {
                const isSelected = selectedColor === colorOption.hex;
                return (
                  <Pressable
                    key={colorOption.hex}
                    onPress={() => setSelectedColor(colorOption.hex)}
                    disabled={isSubmitting}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Warna ${colorOption.label}`}
                    style={[
                      styles.colorSwatchOuter,
                      isSelected && styles.colorSwatchOuterSelected,
                    ]}
                  >
                    <View
                      style={[
                        styles.colorSwatch,
                        { backgroundColor: colorOption.hex },
                      ]}
                    >
                      {isSelected ? (
                        <Check size={16} color="#FFFFFF" strokeWidth={3} />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Button
            title={isEditMode ? 'Simpan Perubahan' : 'Simpan Habit'}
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
      minHeight: 72,
      textAlignVertical: 'top',
    },
    section: {
      gap: spacing.sm,
    },
    sectionLabel: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    frequencyRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    frequencyPill: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    frequencyPillActive: {
      borderColor: colors.primary,
      backgroundColor: colors.accentSoft,
    },
    frequencyPillText: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    frequencyPillTextActive: {
      color: colors.onAccentSoft,
    },
    daysBlock: {
      marginTop: spacing.xs,
      gap: spacing.xs,
    },
    daysRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.xs,
    },
    dayPill: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayPillSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    dayPillText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    dayPillTextSelected: {
      color: colors.onPrimary,
    },
    inlineError: {
      ...typography.caption,
      color: colors.danger,
    },
    colorRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    colorSwatchOuter: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      padding: 3,
      borderWidth: 2,
      borderColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
    },
    colorSwatchOuterSelected: {
      borderColor: colors.primary,
    },
    colorSwatch: {
      width: '100%',
      height: '100%',
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    submitButton: {
      marginTop: spacing.xs,
    },
  });
}
