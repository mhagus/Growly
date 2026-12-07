import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AlertCircle, CheckCircle2, Plus } from 'lucide-react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  ScreenContainer,
  SuccessBanner,
} from '@/components/ui';
import { HabitCard, useHabits } from '@/features/habits';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

type HabitFilter = 'today' | 'all';

export default function HabitsScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const {
    habits,
    scheduledTodayHabits,
    scheduledTodayCount,
    completedTodayCount,
    todayProgressPercent,
    isLoading,
    isRefreshing,
    error,
    actionError,
    togglingIds,
    refresh,
    retry,
    toggleCheckin,
    clearActionError,
  } = useHabits();

  const [filter, setFilter] = useState<HabitFilter>('today');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const displayedHabits = useMemo(
    () => (filter === 'today' ? scheduledTodayHabits : habits),
    [filter, habits, scheduledTodayHabits],
  );

  const handleToggle = async (habitId: string, habitTitle: string) => {
    setSuccessMessage(null);
    clearActionError();

    const result = await toggleCheckin(habitId);
    if (result?.checkedIn) {
      setSuccessMessage(`Mantap! "${habitTitle}" selesai hari ini.`);
    }
  };

  if (isLoading) {
    return (
      <ScreenContainer>
        <LoadingState fullScreen message="Memuat daftar habit..." />
      </ScreenContainer>
    );
  }

  if (error) {
    return (
      <ScreenContainer>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Habits</Text>
            <Text style={styles.subtitle}>Bangun rutinitas positif setiap hari</Text>
          </View>
        </View>
        <Card style={styles.stateCard}>
          <ErrorState
            title="Gagal Memuat Habits"
            message={error}
            onRetry={() => void retry()}
          />
        </Card>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      scrollable
      refreshing={isRefreshing}
      onRefresh={() => void refresh()}
    >
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Habits</Text>
          <Text style={styles.subtitle}>Bangun rutinitas positif setiap hari</Text>
        </View>

        <Button
          title="Habit"
          variant="primary"
          fullWidth={false}
          leftIcon={<Plus size={18} color={colors.onPrimary} />}
          onPress={() => router.push('/habits/form')}
          accessibilityLabel="Tambah habit baru"
          style={styles.addButton}
        />
      </View>

      {habits.length > 0 ? (
        <Card variant="accent" style={styles.progressCard}>
          <View style={styles.progressTop}>
            <View>
              <Text style={styles.progressLabel}>Progres Hari Ini</Text>
              <Text style={styles.progressValue}>
                {scheduledTodayCount > 0
                  ? `${completedTodayCount} / ${scheduledTodayCount} habit selesai`
                  : 'Tidak ada jadwal hari ini'}
              </Text>
            </View>
            {scheduledTodayCount > 0 ? (
              <View style={styles.percentBadge}>
                <Text style={styles.percentText}>{todayProgressPercent}%</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${scheduledTodayCount > 0 ? todayProgressPercent : 0}%` },
              ]}
            />
          </View>
        </Card>
      ) : null}

      {actionError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <AlertCircle size={18} color={colors.danger} />
          <Text style={styles.errorBannerText}>{actionError}</Text>
        </View>
      ) : null}

      {successMessage ? (
        <SuccessBanner message={successMessage} style={styles.successBanner} />
      ) : null}

      {habits.length === 0 ? (
        <Card style={styles.stateCard}>
          <EmptyState
            icon={<CheckCircle2 size={32} color={colors.primary} />}
            title="Belum ada habit"
            description="Mulai dari satu kebiasaan kecil yang mudah dilakukan setiap hari."
            actionLabel="Buat Habit Pertama"
            onAction={() => router.push('/habits/form')}
          />
        </Card>
      ) : (
        <>
          <View style={styles.filterRow} accessibilityRole="tablist">
            <Pressable
              onPress={() => setFilter('today')}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === 'today' }}
              style={[
                styles.filterTab,
                filter === 'today' && styles.filterTabActive,
              ]}
            >
              <Text
                style={[
                  styles.filterTabText,
                  filter === 'today' && styles.filterTabTextActive,
                ]}
              >
                Hari Ini ({scheduledTodayCount})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setFilter('all')}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === 'all' }}
              style={[
                styles.filterTab,
                filter === 'all' && styles.filterTabActive,
              ]}
            >
              <Text
                style={[
                  styles.filterTabText,
                  filter === 'all' && styles.filterTabTextActive,
                ]}
              >
                Semua ({habits.length})
              </Text>
            </Pressable>
          </View>

          {displayedHabits.length === 0 ? (
            <Card style={styles.stateCard}>
              <EmptyState
                icon={<CheckCircle2 size={32} color={colors.primary} />}
                title="Tidak ada habit terjadwal hari ini"
                description="Semua habit mingguanmu dijadwalkan di hari lain. Kamu bisa melihat seluruh daftarnya di tab Semua."
                actionLabel="Lihat Semua Habit"
                onAction={() => setFilter('all')}
              />
            </Card>
          ) : (
            <View style={styles.list}>
              {displayedHabits.map((habit) => (
                <HabitCard
                  key={habit.id}
                  habit={habit}
                  isToggling={Boolean(togglingIds[habit.id])}
                  onPress={() =>
                    router.push({
                      pathname: '/habits/[id]',
                      params: { id: habit.id },
                    })
                  }
                  onToggleCheckin={() => void handleToggle(habit.id, habit.title)}
                />
              ))}
            </View>
          )}
        </>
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
    addButton: {
      minHeight: 44,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    progressCard: {
      marginBottom: spacing.lg,
      gap: spacing.md,
    },
    progressTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    progressLabel: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.onAccentSoft,
    },
    progressValue: {
      ...typography.heading,
      color: colors.onAccentSoft,
      marginTop: 2,
    },
    percentBadge: {
      backgroundColor: colors.primary,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radius.full,
    },
    percentText: {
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
      marginBottom: spacing.md,
    },
    errorBannerText: {
      flex: 1,
      ...typography.body,
      color: colors.danger,
    },
    successBanner: {
      marginBottom: spacing.md,
    },
    filterRow: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: 4,
      marginBottom: spacing.lg,
      gap: 4,
    },
    filterTab: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    filterTabActive: {
      backgroundColor: colors.primary,
    },
    filterTabText: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    filterTabTextActive: {
      color: colors.onPrimary,
    },
    list: {
      gap: spacing.md,
      paddingBottom: spacing.xl,
    },
    stateCard: {
      padding: 0,
    },
  });
}
