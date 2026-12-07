import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Flag,
  Link2,
  Pencil,
  Plus,
  Trash2,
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
import { getDeadlineMeta, useGoalDetail } from '@/features/goals';
import { formatHabitSchedule } from '@/features/habits';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

const MANUAL_PROGRESS_STEPS = [0, 25, 50, 75, 100] as const;

export default function GoalDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const {
    goal,
    availableHabits,
    isLoading,
    isRefreshing,
    isUpdatingProgress,
    isAddingMilestone,
    togglingMilestoneIds,
    deletingMilestoneIds,
    togglingHabitIds,
    isDeleting,
    error,
    actionError,
    refresh,
    retry,
    setManualProgress,
    createMilestone,
    toggleMilestoneItem,
    removeMilestone,
    toggleHabitLink,
    removeGoal,
    clearActionError,
  } = useGoalDetail(id);

  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [milestoneError, setMilestoneError] = useState<string | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isHabitsModalOpen, setIsHabitsModalOpen] = useState(false);

  const handleAddMilestone = async () => {
    setSuccessMessage(null);
    clearActionError();

    const trimmed = newMilestoneTitle.trim();
    if (!trimmed) {
      setMilestoneError('Judul milestone wajib diisi.');
      return;
    }
    setMilestoneError(undefined);

    const added = await createMilestone(trimmed);
    if (added) {
      setNewMilestoneTitle('');
      setSuccessMessage('Milestone berhasil ditambahkan.');
    }
  };

  const handleToggleMilestone = async (
    milestoneId: string,
    nextCompleted: boolean,
  ) => {
    setSuccessMessage(null);
    clearActionError();

    const transition = await toggleMilestoneItem(milestoneId, nextCompleted);
    if (transition?.justCompleted) {
      setSuccessMessage('Selamat! Seluruh milestone selesai dan goal tercapai.');
    }
  };

  const handleConfirmDeleteMilestone = (
    milestoneId: string,
    milestoneTitle: string,
  ) => {
    confirmAction({
      title: 'Hapus Milestone',
      message: `Yakin ingin menghapus milestone "${milestoneTitle}"?`,
      confirmText: 'Hapus',
      destructive: true,
      onConfirm: async () => {
        await removeMilestone(milestoneId);
      },
    });
  };

  const handleManualProgress = async (value: number) => {
    setSuccessMessage(null);
    clearActionError();

    const transition = await setManualProgress(value);
    if (transition?.justCompleted) {
      setSuccessMessage('Selamat! Goal ini berhasil ditandai selesai.');
    }
  };

  const handleConfirmDeleteGoal = () => {
    if (!goal) {
      return;
    }

    confirmAction({
      title: 'Hapus Goal',
      message: `Yakin ingin menghapus "${goal.title}" beserta seluruh milestone?`,
      confirmText: 'Hapus',
      destructive: true,
      onConfirm: async () => {
        const deleted = await removeGoal();
        if (deleted) {
          router.back();
        }
      },
    });
  };

  const deadline = goal
    ? getDeadlineMeta(goal.target_date, goal.status)
    : null;
  const isCompleted = goal?.status === 'completed';
  const dangerFg = isDark ? '#0D1C17' : '#FFFFFF';

  return (
    <ScreenContainer
      scrollable
      keyboardAvoiding
      refreshing={isRefreshing}
      onRefresh={() => void refresh()}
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

        <Text style={styles.headerTitle}>Detail Goal</Text>

        {goal ? (
          <View style={styles.headerActions}>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/goals/form',
                  params: { id: goal.id },
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Edit goal"
              style={styles.iconButton}
            >
              <Pencil size={18} color={colors.primary} />
            </Pressable>
            <Pressable
              onPress={handleConfirmDeleteGoal}
              disabled={isDeleting}
              accessibilityRole="button"
              accessibilityLabel="Hapus goal"
              style={styles.iconButton}
            >
              <Trash2 size={18} color={colors.danger} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {isLoading ? (
        <LoadingState fullScreen message="Memuat detail goal..." />
      ) : error ? (
        <Card style={styles.stateCard}>
          <ErrorState
            title="Gagal Memuat Detail"
            message={error}
            onRetry={() => void retry()}
          />
        </Card>
      ) : !goal ? (
        <Card style={styles.stateCard}>
          <EmptyState
            title="Goal tidak ditemukan"
            description="Goal mungkin sudah dihapus."
            actionLabel="Kembali"
            onAction={() => router.back()}
          />
        </Card>
      ) : (
        <View style={styles.content}>
          {actionError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <AlertCircle size={18} color={colors.danger} />
              <Text style={styles.errorBannerText}>{actionError}</Text>
            </View>
          ) : null}

          {successMessage ? <SuccessBanner message={successMessage} /> : null}

          {/* Hero Summary Card */}
          <Card style={styles.heroCard}>
            <View style={styles.badgesRow}>
              <View
                style={[
                  styles.statusBadge,
                  isCompleted ? styles.statusBadgeDone : styles.statusBadgeActive,
                ]}
              >
                {isCompleted ? (
                  <CheckCircle2 size={13} color={colors.onPrimary} />
                ) : (
                  <Flag size={13} color={colors.onAccentSoft} />
                )}
                <Text
                  style={[
                    styles.statusBadgeText,
                    isCompleted && styles.statusBadgeTextDone,
                  ]}
                >
                  {isCompleted ? 'Selesai' : 'Aktif'}
                </Text>
              </View>

              {deadline ? (
                <View
                  style={[
                    styles.deadlineBadge,
                    deadline.tone === 'warning' && styles.deadlineWarningBg,
                  ]}
                >
                  <Calendar
                    size={13}
                    color={
                      deadline.tone === 'warning'
                        ? isDark
                          ? colors.warning
                          : '#92400E'
                        : colors.primary
                    }
                  />
                  <Text
                    style={[
                      styles.deadlineBadgeText,
                      deadline.tone === 'warning' && styles.deadlineWarningText,
                    ]}
                  >
                    {deadline.formattedDate
                      ? `${deadline.label} · ${deadline.formattedDate}`
                      : deadline.label}
                  </Text>
                </View>
              ) : null}
            </View>

            <Text style={styles.goalTitle}>{goal.title}</Text>
            {goal.description ? (
              <Text style={styles.goalDescription}>{goal.description}</Text>
            ) : null}

            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>Progres Keseluruhan</Text>
              <Text style={styles.progressValue}>{goal.progress_percentage}%</Text>
            </View>
            <View style={styles.progressTrackLarge}>
              <View
                style={[
                  styles.progressFillLarge,
                  { width: `${goal.progress_percentage}%` },
                ]}
              />
            </View>
          </Card>

          {/* Manual Progress Control when no milestones exist */}
          {goal.totalMilestonesCount === 0 ? (
            <Card style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Perbarui Progres Manual</Text>
              <Text style={styles.sectionSubtitle}>
                Pilih persentase pencapaian atau tambahkan milestone di bawah untuk kalkulasi otomatis.
              </Text>

              <View style={styles.manualStepsRow}>
                {MANUAL_PROGRESS_STEPS.map((step) => {
                  const selected = goal.progress_percentage === step;
                  return (
                    <Pressable
                      key={step}
                      onPress={() => void handleManualProgress(step)}
                      disabled={isUpdatingProgress}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[
                        styles.manualStepChip,
                        selected && styles.manualStepChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.manualStepText,
                          selected && styles.manualStepTextActive,
                        ]}
                      >
                        {step}%
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Button
                title={
                  isCompleted ? 'Aktifkan Kembali' : 'Tandai Goal Selesai'
                }
                variant={isCompleted ? 'outline' : 'primary'}
                loading={isUpdatingProgress}
                disabled={isUpdatingProgress}
                onPress={() => void handleManualProgress(isCompleted ? 0 : 100)}
                leftIcon={
                  <CheckCircle2
                    size={18}
                    color={isCompleted ? colors.primary : colors.onPrimary}
                  />
                }
              />
            </Card>
          ) : null}

          {/* Milestones Section */}
          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <Text style={styles.sectionTitle}>Milestone</Text>
                <Text style={styles.sectionSubtitle}>
                  {goal.totalMilestonesCount > 0
                    ? `${goal.completedMilestonesCount} dari ${goal.totalMilestonesCount} langkah selesai`
                    : 'Pecah goal menjadi langkah-langkah kecil'}
                </Text>
              </View>
            </View>

            <View style={styles.addMilestoneRow}>
              <View style={styles.addMilestoneInputWrap}>
                <Input
                  placeholder="Tambah milestone baru..."
                  value={newMilestoneTitle}
                  onChangeText={(text) => {
                    setNewMilestoneTitle(text);
                    if (milestoneError) {
                      setMilestoneError(undefined);
                    }
                  }}
                  error={milestoneError}
                  editable={!isAddingMilestone}
                  onSubmitEditing={() => void handleAddMilestone()}
                  returnKeyType="done"
                />
              </View>
              <Button
                title="Tambah"
                variant="secondary"
                fullWidth={false}
                loading={isAddingMilestone}
                disabled={isAddingMilestone}
                onPress={() => void handleAddMilestone()}
                leftIcon={<Plus size={16} color={colors.onAccentSoft} />}
                style={styles.addMilestoneButton}
              />
            </View>

            {goal.milestones.length === 0 ? (
              <View style={styles.emptyInlineBox}>
                <Text style={styles.emptyInlineText}>
                  Belum ada milestone. Tambahkan langkah pertama untuk melacak progres secara otomatis.
                </Text>
              </View>
            ) : (
              <View style={styles.milestoneList}>
                {goal.milestones.map((milestone) => {
                  const isToggling = Boolean(togglingMilestoneIds[milestone.id]);
                  const isRemoving = Boolean(deletingMilestoneIds[milestone.id]);

                  return (
                    <View key={milestone.id} style={styles.milestoneRow}>
                      <Pressable
                        onPress={() =>
                          void handleToggleMilestone(
                            milestone.id,
                            !milestone.is_completed,
                          )
                        }
                        disabled={isToggling || isRemoving}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: milestone.is_completed }}
                        accessibilityLabel={milestone.title}
                        style={styles.milestoneToggleArea}
                      >
                        <View
                          style={[
                            styles.milestoneCheckbox,
                            milestone.is_completed && styles.milestoneCheckboxDone,
                          ]}
                        >
                          {isToggling ? (
                            <ActivityIndicator
                              size="small"
                              color={
                                milestone.is_completed
                                  ? colors.onPrimary
                                  : colors.primary
                              }
                            />
                          ) : milestone.is_completed ? (
                            <Check
                              size={14}
                              color={colors.onPrimary}
                              strokeWidth={3}
                            />
                          ) : null}
                        </View>
                        <Text
                          style={[
                            styles.milestoneTitle,
                            milestone.is_completed && styles.milestoneTitleDone,
                          ]}
                        >
                          {milestone.title}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() =>
                          handleConfirmDeleteMilestone(
                            milestone.id,
                            milestone.title,
                          )
                        }
                        disabled={isRemoving}
                        accessibilityRole="button"
                        accessibilityLabel={`Hapus milestone ${milestone.title}`}
                        style={styles.milestoneDeleteButton}
                      >
                        {isRemoving ? (
                          <ActivityIndicator size="small" color={colors.danger} />
                        ) : (
                          <Trash2 size={16} color={colors.textSecondary} />
                        )}
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </Card>

          {/* Linked Habits Section */}
          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderText}>
                <Text style={styles.sectionTitle}>Habit Terhubung</Text>
                <Text style={styles.sectionSubtitle}>
                  Kebiasaan harian yang mendukung goal ini
                </Text>
              </View>
              <Button
                title="Kelola"
                variant="secondary"
                fullWidth={false}
                leftIcon={<Link2 size={15} color={colors.onAccentSoft} />}
                onPress={() => setIsHabitsModalOpen(true)}
                style={styles.manageHabitsButton}
              />
            </View>

            {goal.linkedHabits.length === 0 ? (
              <View style={styles.emptyInlineBox}>
                <Text style={styles.emptyInlineText}>
                  Belum ada habit yang terhubung. Tekan Kelola untuk menautkan habitmu.
                </Text>
              </View>
            ) : (
              <View style={styles.linkedHabitsList}>
                {goal.linkedHabits.map((habit) => {
                  const dotColor =
                    isDark && habit.color.toUpperCase() === '#173C30'
                      ? colors.primary
                      : habit.color;
                  return (
                    <Pressable
                      key={habit.id}
                      onPress={() =>
                        router.push({
                          pathname: '/habits/[id]',
                          params: { id: habit.id },
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`Buka habit ${habit.title}`}
                      style={({ pressed }) => [
                        styles.linkedHabitRow,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View
                        style={[styles.habitColorDot, { backgroundColor: dotColor }]}
                      />
                      <View style={styles.linkedHabitInfo}>
                        <Text style={styles.linkedHabitTitle} numberOfLines={1}>
                          {habit.title}
                        </Text>
                        <Text style={styles.linkedHabitSchedule}>
                          {formatHabitSchedule(habit)}
                        </Text>
                      </View>
                      <ChevronRight size={18} color={colors.textSecondary} />
                    </Pressable>
                  );
                })}
              </View>
            )}
          </Card>

          {/* Bottom Actions */}
          <View style={styles.bottomActions}>
            <Button
              title="Edit Goal"
              variant="outline"
              disabled={isDeleting}
              onPress={() =>
                router.push({
                  pathname: '/goals/form',
                  params: { id: goal.id },
                })
              }
              leftIcon={<Pencil size={16} color={colors.primary} />}
            />
            <Button
              title="Hapus Goal"
              variant="danger"
              loading={isDeleting}
              disabled={isDeleting}
              onPress={handleConfirmDeleteGoal}
              leftIcon={<Trash2 size={16} color={dangerFg} />}
            />
          </View>
        </View>
      )}

      {/* Modal: Kelola Habit Terhubung */}
      <Modal
        visible={isHabitsModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsHabitsModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Kelola Habit Terhubung</Text>
              <Pressable
                onPress={() => setIsHabitsModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                style={styles.modalClose}
              >
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            {availableHabits.length === 0 ? (
              <View style={styles.emptyInlineBox}>
                <Text style={styles.emptyInlineText}>
                  Kamu belum memiliki habit. Buat habit terlebih dahulu dari tab Habits.
                </Text>
              </View>
            ) : (
              <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
                <View style={styles.modalListContent}>
                  {availableHabits.map((habit) => {
                    const isLinked = goal?.linkedHabitIds.includes(habit.id) ?? false;
                    const isBusy = Boolean(togglingHabitIds[habit.id]);
                    const dotColor =
                      isDark && habit.color.toUpperCase() === '#173C30'
                        ? colors.primary
                        : habit.color;

                    return (
                      <Pressable
                        key={habit.id}
                        onPress={() => void toggleHabitLink(habit)}
                        disabled={isBusy}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: isLinked, disabled: isBusy }}
                        style={[
                          styles.modalHabitItem,
                          isLinked && styles.modalHabitItemLinked,
                        ]}
                      >
                        <View
                          style={[
                            styles.habitColorDot,
                            { backgroundColor: dotColor },
                          ]}
                        />
                        <View style={styles.linkedHabitInfo}>
                          <Text
                            style={[
                              styles.linkedHabitTitle,
                              isLinked && styles.linkedHabitTitleSelected,
                            ]}
                            numberOfLines={1}
                          >
                            {habit.title}
                          </Text>
                          <Text style={styles.linkedHabitSchedule}>
                            {formatHabitSchedule(habit)}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.milestoneCheckbox,
                            isLinked && styles.milestoneCheckboxDone,
                          ]}
                        >
                          {isBusy ? (
                            <ActivityIndicator
                              size="small"
                              color={isLinked ? colors.onPrimary : colors.primary}
                            />
                          ) : isLinked ? (
                            <Check size={14} color={colors.onPrimary} strokeWidth={3} />
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            )}

            <Button
              title="Selesai"
              variant="primary"
              onPress={() => setIsHabitsModalOpen(false)}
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
    headerActions: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    headerSpacer: {
      width: 44,
    },
    stateCard: {
      padding: 0,
    },
    content: {
      gap: spacing.lg,
      paddingBottom: spacing.xl,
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
    heroCard: {
      gap: spacing.md,
    },
    badgesRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: spacing.md,
      paddingVertical: 4,
      borderRadius: radius.full,
    },
    statusBadgeActive: {
      backgroundColor: colors.accentSoft,
    },
    statusBadgeDone: {
      backgroundColor: colors.primary,
    },
    statusBadgeText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
    statusBadgeTextDone: {
      color: colors.onPrimary,
    },
    deadlineBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      paddingVertical: 4,
      borderRadius: radius.full,
    },
    deadlineWarningBg: {
      backgroundColor: isDark ? 'rgba(229, 169, 76, 0.18)' : '#FEF3C7',
    },
    deadlineBadgeText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.primary,
    },
    deadlineWarningText: {
      color: isDark ? colors.warning : '#92400E',
    },
    goalTitle: {
      ...typography.title,
      color: colors.textPrimary,
    },
    goalDescription: {
      ...typography.body,
      color: colors.textSecondary,
      lineHeight: 22,
    },
    progressHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.xs,
    },
    progressLabel: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    progressValue: {
      ...typography.heading,
      color: colors.primary,
    },
    progressTrackLarge: {
      height: 12,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    progressFillLarge: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: radius.full,
    },
    sectionCard: {
      gap: spacing.md,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    sectionHeaderText: {
      flex: 1,
    },
    sectionTitle: {
      ...typography.subheading,
      color: colors.textPrimary,
    },
    sectionSubtitle: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    manualStepsRow: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    manualStepChip: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    manualStepChipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    manualStepText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    manualStepTextActive: {
      color: colors.onPrimary,
    },
    addMilestoneRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    addMilestoneInputWrap: {
      flex: 1,
    },
    addMilestoneButton: {
      minHeight: 48,
      paddingHorizontal: spacing.md,
    },
    emptyInlineBox: {
      backgroundColor: colors.background,
      borderRadius: radius.lg,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    emptyInlineText: {
      ...typography.caption,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    milestoneList: {
      gap: spacing.xs,
    },
    milestoneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.background,
      borderRadius: radius.lg,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs,
      paddingVertical: spacing.xs,
    },
    milestoneToggleArea: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 44,
    },
    milestoneCheckbox: {
      width: 24,
      height: 24,
      borderRadius: radius.sm,
      borderWidth: 1.5,
      borderColor: colors.primary,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    milestoneCheckboxDone: {
      backgroundColor: colors.primary,
    },
    milestoneTitle: {
      flex: 1,
      ...typography.body,
      color: colors.textPrimary,
    },
    milestoneTitleDone: {
      textDecorationLine: 'line-through',
      color: colors.textSecondary,
    },
    milestoneDeleteButton: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    manageHabitsButton: {
      minHeight: 44,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
    linkedHabitsList: {
      gap: spacing.sm,
    },
    linkedHabitRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 52,
      backgroundColor: colors.background,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    pressed: {
      opacity: 0.8,
    },
    habitColorDot: {
      width: 10,
      height: 10,
      borderRadius: radius.full,
    },
    linkedHabitInfo: {
      flex: 1,
    },
    linkedHabitTitle: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    linkedHabitTitleSelected: {
      color: colors.onAccentSoft,
    },
    linkedHabitSchedule: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    bottomActions: {
      gap: spacing.md,
      marginTop: spacing.xs,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'flex-end',
    },
    modalSheet: {
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
      backgroundColor: colors.surface,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
      gap: spacing.md,
      maxHeight: '75%',
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    modalTitle: {
      ...typography.heading,
      color: colors.primary,
    },
    modalClose: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalList: {
      maxHeight: 340,
    },
    modalListContent: {
      gap: spacing.sm,
      paddingBottom: spacing.sm,
    },
    modalHabitItem: {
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
    modalHabitItemLinked: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.primary,
    },
  });
}
