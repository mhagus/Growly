import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  Flame,
  Pencil,
  Trash2,
} from 'lucide-react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  ScreenContainer,
} from '@/components/ui';
import {
  formatHabitSchedule,
  HabitCalendar,
  useHabitDetail,
} from '@/features/habits';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

export default function HabitDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const {
    habit,
    isLoading,
    isRefreshing,
    isToggling,
    isDeleting,
    error,
    actionError,
    refresh,
    retry,
    toggleCheckin,
    removeHabit,
  } = useHabitDetail(id);

  const handleConfirmDelete = () => {
    if (!habit) {
      return;
    }

    confirmAction({
      title: 'Hapus Habit',
      message: `Yakin ingin menghapus "${habit.title}" beserta seluruh riwayat check-in?`,
      confirmText: 'Hapus',
      destructive: true,
      onConfirm: async () => {
        const deleted = await removeHabit();
        if (deleted) {
          router.back();
        }
      },
    });
  };

  const accentDotColor =
    habit && isDark && habit.color.toUpperCase() === '#173C30'
      ? colors.primary
      : habit?.color;

  const dangerFg = isDark ? '#0D1C17' : '#FFFFFF';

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
          style={styles.iconButton}
        >
          <ArrowLeft size={22} color={colors.primary} />
        </Pressable>

        <Text style={styles.headerTitle}>Detail Habit</Text>

        {habit ? (
          <View style={styles.headerActions}>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/habits/form',
                  params: { id: habit.id },
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Edit habit"
              style={styles.iconButton}
            >
              <Pencil size={18} color={colors.primary} />
            </Pressable>
            <Pressable
              onPress={handleConfirmDelete}
              disabled={isDeleting}
              accessibilityRole="button"
              accessibilityLabel="Hapus habit"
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
        <LoadingState fullScreen message="Memuat detail habit..." />
      ) : error ? (
        <Card style={styles.stateCard}>
          <ErrorState
            title="Gagal Memuat Detail"
            message={error}
            onRetry={() => void retry()}
          />
        </Card>
      ) : !habit ? (
        <Card style={styles.stateCard}>
          <EmptyState
            title="Habit tidak ditemukan"
            description="Habit mungkin sudah dihapus."
            actionLabel="Kembali"
            onAction={() => router.back()}
          />
        </Card>
      ) : (
        <View style={styles.content}>
          <Card style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={[styles.colorDot, { backgroundColor: accentDotColor }]} />
              <View style={styles.schedulePill}>
                <Calendar size={13} color={colors.onAccentSoft} />
                <Text style={styles.schedulePillText}>
                  {formatHabitSchedule(habit)}
                </Text>
              </View>
            </View>

            <Text style={styles.habitTitle}>{habit.title}</Text>
            {habit.description ? (
              <Text style={styles.habitDescription}>{habit.description}</Text>
            ) : null}

            {actionError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <AlertCircle size={18} color={colors.danger} />
                <Text style={styles.errorBannerText}>{actionError}</Text>
              </View>
            ) : null}

            <Button
              title={
                habit.isCompletedToday
                  ? 'Selesai Hari Ini ✓'
                  : 'Check-in Hari Ini'
              }
              variant={habit.isCompletedToday ? 'secondary' : 'primary'}
              loading={isToggling}
              disabled={isToggling || isDeleting}
              onPress={() => void toggleCheckin()}
              leftIcon={
                habit.isCompletedToday ? (
                  <Check size={18} color={colors.onAccentSoft} />
                ) : (
                  <CheckCircle2 size={18} color={colors.onPrimary} />
                )
              }
            />
          </Card>

          <View style={styles.statsRow}>
            <Card style={styles.statCard}>
              <View style={styles.statIcon}>
                <Flame size={18} color={colors.onAccentSoft} />
              </View>
              <Text style={styles.statValue}>{habit.currentStreak}</Text>
              <Text style={styles.statLabel}>Streak Aktif</Text>
            </Card>

            <Card style={styles.statCard}>
              <View style={styles.statIcon}>
                <Award size={18} color={colors.onAccentSoft} />
              </View>
              <Text style={styles.statValue}>{habit.longestStreak}</Text>
              <Text style={styles.statLabel}>Terpanjang</Text>
            </Card>

            <Card style={styles.statCard}>
              <View style={styles.statIcon}>
                <CheckCircle2 size={18} color={colors.onAccentSoft} />
              </View>
              <Text style={styles.statValue}>{habit.totalCheckins}</Text>
              <Text style={styles.statLabel}>
                Check-in ({habit.completionRate30d}%)
              </Text>
            </Card>
          </View>

          <View style={styles.calendarSection}>
            <Text style={styles.sectionTitle}>Kalender Riwayat</Text>
            <HabitCalendar habit={habit} checkinDates={habit.checkinDates} />
          </View>

          <View style={styles.bottomActions}>
            <Button
              title="Edit Habit"
              variant="outline"
              disabled={isDeleting}
              onPress={() =>
                router.push({
                  pathname: '/habits/form',
                  params: { id: habit.id },
                })
              }
              leftIcon={<Pencil size={16} color={colors.primary} />}
            />
            <Button
              title="Hapus Habit"
              variant="danger"
              loading={isDeleting}
              disabled={isDeleting}
              onPress={handleConfirmDelete}
              leftIcon={<Trash2 size={16} color={dangerFg} />}
            />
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
    heroCard: {
      gap: spacing.md,
    },
    heroTop: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    colorDot: {
      width: 14,
      height: 14,
      borderRadius: radius.full,
    },
    schedulePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: colors.accentSoft,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radius.full,
    },
    schedulePillText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.onAccentSoft,
    },
    habitTitle: {
      ...typography.title,
      color: colors.textPrimary,
    },
    habitDescription: {
      ...typography.body,
      color: colors.textSecondary,
      lineHeight: 22,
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
    statsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    statCard: {
      flex: 1,
      alignItems: 'center',
      padding: spacing.md,
      gap: spacing.xs,
    },
    statIcon: {
      width: 36,
      height: 36,
      borderRadius: radius.full,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statValue: {
      ...typography.title,
      fontSize: 24,
      color: colors.primary,
    },
    statLabel: {
      ...typography.caption,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    calendarSection: {
      gap: spacing.sm,
    },
    sectionTitle: {
      ...typography.heading,
      color: colors.textPrimary,
    },
    bottomActions: {
      gap: spacing.md,
      marginTop: spacing.xs,
    },
  });
}
