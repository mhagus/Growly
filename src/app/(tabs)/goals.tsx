import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus, Target } from 'lucide-react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  ScreenContainer,
} from '@/components/ui';
import { GoalCard, useGoals } from '@/features/goals';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

type GoalFilter = 'active' | 'completed' | 'all';

export default function GoalsScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const {
    goals,
    activeGoals,
    completedGoals,
    activeCount,
    completedCount,
    averageProgress,
    isLoading,
    isRefreshing,
    error,
    refresh,
    retry,
  } = useGoals();

  const [filter, setFilter] = useState<GoalFilter>('active');

  const displayedGoals = useMemo(() => {
    if (filter === 'active') {
      return activeGoals;
    }
    if (filter === 'completed') {
      return completedGoals;
    }
    return goals;
  }, [activeGoals, completedGoals, filter, goals]);

  if (isLoading) {
    return (
      <ScreenContainer>
        <LoadingState fullScreen message="Memuat daftar goal..." />
      </ScreenContainer>
    );
  }

  if (error) {
    return (
      <ScreenContainer>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Goals</Text>
            <Text style={styles.subtitle}>Wujudkan target terukur langkah demi langkah</Text>
          </View>
        </View>
        <Card style={styles.stateCard}>
          <ErrorState
            title="Gagal Memuat Goals"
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
          <Text style={styles.title}>Goals</Text>
          <Text style={styles.subtitle}>Wujudkan target terukur langkah demi langkah</Text>
        </View>

        <Button
          title="Goal"
          variant="primary"
          fullWidth={false}
          leftIcon={<Plus size={18} color={colors.onPrimary} />}
          onPress={() => router.push('/goals/form')}
          accessibilityLabel="Tambah goal baru"
          style={styles.addButton}
        />
      </View>

      {goals.length > 0 ? (
        <Card variant="accent" style={styles.summaryCard}>
          <View style={styles.summaryGrid}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{activeCount}</Text>
              <Text style={styles.summaryLabel}>Aktif</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{completedCount}</Text>
              <Text style={styles.summaryLabel}>Selesai</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{averageProgress}%</Text>
              <Text style={styles.summaryLabel}>Rata-rata</Text>
            </View>
          </View>
        </Card>
      ) : null}

      {goals.length === 0 ? (
        <Card style={styles.stateCard}>
          <EmptyState
            icon={<Target size={32} color={colors.primary} />}
            title="Belum ada goal"
            description="Tetapkan satu target bermakna, pecah menjadi milestone kecil, dan pantau progresnya."
            actionLabel="Buat Goal Pertama"
            onAction={() => router.push('/goals/form')}
          />
        </Card>
      ) : (
        <>
          <View style={styles.filterRow} accessibilityRole="tablist">
            <Pressable
              onPress={() => setFilter('active')}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === 'active' }}
              style={[
                styles.filterTab,
                filter === 'active' && styles.filterTabActive,
              ]}
            >
              <Text
                style={[
                  styles.filterTabText,
                  filter === 'active' && styles.filterTabTextActive,
                ]}
              >
                Aktif ({activeCount})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setFilter('completed')}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === 'completed' }}
              style={[
                styles.filterTab,
                filter === 'completed' && styles.filterTabActive,
              ]}
            >
              <Text
                style={[
                  styles.filterTabText,
                  filter === 'completed' && styles.filterTabTextActive,
                ]}
              >
                Selesai ({completedCount})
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
                Semua ({goals.length})
              </Text>
            </Pressable>
          </View>

          {displayedGoals.length === 0 ? (
            <Card style={styles.stateCard}>
              <EmptyState
                icon={<Target size={32} color={colors.primary} />}
                title={
                  filter === 'completed'
                    ? 'Belum ada goal yang selesai'
                    : 'Semua goal sudah selesai!'
                }
                description={
                  filter === 'completed'
                    ? 'Terus lanjutkan progresmu — setiap langkah kecil akan membawa ke garis akhir.'
                    : 'Hebat! Kamu bisa membuat goal baru atau melihat arsip pencapaianmu di tab Selesai.'
                }
                actionLabel={filter === 'completed' ? 'Lihat Goal Aktif' : 'Buat Goal Baru'}
                onAction={() =>
                  filter === 'completed'
                    ? setFilter('active')
                    : router.push('/goals/form')
                }
              />
            </Card>
          ) : (
            <View style={styles.list}>
              {displayedGoals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  onPress={() =>
                    router.push({
                      pathname: '/goals/[id]',
                      params: { id: goal.id },
                    })
                  }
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
    summaryCard: {
      marginBottom: spacing.lg,
      paddingVertical: spacing.md,
    },
    summaryGrid: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    summaryItem: {
      flex: 1,
      alignItems: 'center',
      gap: 2,
    },
    summaryValue: {
      ...typography.title,
      fontSize: 22,
      color: colors.onAccentSoft,
    },
    summaryLabel: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.onAccentSoft,
    },
    summaryDivider: {
      width: 1,
      height: 32,
      backgroundColor: isDark
        ? 'rgba(213, 232, 220, 0.2)'
        : 'rgba(23, 60, 48, 0.16)',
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
      paddingHorizontal: spacing.xs,
    },
    filterTabActive: {
      backgroundColor: colors.primary,
    },
    filterTabText: {
      ...typography.caption,
      fontSize: 13,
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
