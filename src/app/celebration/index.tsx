import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Flame,
  PiggyBank,
  Sparkles,
  Target,
} from 'lucide-react-native';

import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  ScreenContainer,
} from '@/components/ui';
import {
  serializeCelebrationPayload,
  useCelebrations,
  type CelebrationPayload,
  type CelebrationType,
} from '@/features/celebration';
import { formatLocalDateId } from '@/features/goals';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

type GalleryFilter = 'all' | 'habits' | 'goals' | 'finance';

const TYPE_META: Record<
  CelebrationType,
  { label: string; icon: typeof Sparkles }
> = {
  daily_wins: { label: 'Daily Wins', icon: CheckCircle2 },
  streak_milestone: { label: 'Streak Milestone', icon: Flame },
  goal_completed: { label: 'Goal Completed', icon: Target },
  financial_achievement: { label: 'Tabungan Tercapai', icon: PiggyBank },
};

export default function CelebrationGalleryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { cards, isLoading, isRefreshing, error, refresh, retry } =
    useCelebrations();

  const [filter, setFilter] = useState<GalleryFilter>('all');

  const filteredCards = useMemo(() => {
    if (filter === 'all') {
      return cards;
    }
    if (filter === 'habits') {
      return cards.filter(
        (c) => c.type === 'daily_wins' || c.type === 'streak_milestone',
      );
    }
    if (filter === 'goals') {
      return cards.filter((c) => c.type === 'goal_completed');
    }
    return cards.filter((c) => c.type === 'financial_achievement');
  }, [cards, filter]);

  const openPreview = (item: CelebrationPayload) => {
    router.push({
      pathname: '/celebration/preview',
      params: { payload: serializeCelebrationPayload(item) },
    });
  };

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
          style={styles.backButton}
        >
          <ArrowLeft size={22} color={colors.primary} />
        </Pressable>

        <Text style={styles.headerTitle}>Celebration Cards</Text>

        <View style={styles.headerSpacer} />
      </View>

      {isLoading ? (
        <LoadingState fullScreen message="Mengumpulkan pencapaianmu..." />
      ) : error ? (
        <Card style={styles.stateCard}>
          <ErrorState
            title="Gagal Memuat Galeri"
            message={error}
            onRetry={() => void retry()}
          />
        </Card>
      ) : cards.length === 0 ? (
        <Card style={styles.stateCard}>
          <EmptyState
            icon={<Sparkles size={32} color={colors.primary} />}
            title="Belum ada kartu pencapaian"
            description="Selesaikan semua habit hari ini, capai streak 7 hari, atau tuntaskan 1 goal maupun target tabungan untuk membuka kartu pertamamu."
            actionLabel="Kembali ke Beranda"
            onAction={() => router.replace('/(tabs)')}
          />
        </Card>
      ) : (
        <View style={styles.content}>
          <Card variant="accent" style={styles.summaryBanner}>
            <Text style={styles.summaryTitle}>
              {cards.length} Kartu Pencapaian Terkumpul
            </Text>
            <Text style={styles.summarySubtitle}>
              Ketuk kartu mana saja untuk memilih template, mengatur privasi, dan
              membagikan pencapaianmu.
            </Text>
          </Card>

          <View style={styles.filterRow} accessibilityRole="tablist">
            {(
              [
                { key: 'all', label: 'Semua' },
                { key: 'habits', label: 'Habits' },
                { key: 'goals', label: 'Goals' },
                { key: 'finance', label: 'Finance' },
              ] as const
            ).map((item) => {
              const selected = filter === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setFilter(item.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  style={[
                    styles.filterChip,
                    selected && styles.filterChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selected && styles.filterChipTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {filteredCards.length === 0 ? (
            <Card style={styles.stateCard}>
              <EmptyState
                icon={<Sparkles size={28} color={colors.primary} />}
                title="Belum ada kartu di kategori ini"
                description="Pilih filter Semua untuk melihat seluruh pencapaian yang sudah kamu raih."
                actionLabel="Tampilkan Semua"
                onAction={() => setFilter('all')}
              />
            </Card>
          ) : (
            <View style={styles.list}>
              {filteredCards.map((item) => {
                const meta = TYPE_META[item.type];
                const IconComponent = meta.icon;
                const dateLabel = formatLocalDateId(item.achievedAt);

                return (
                  <Pressable
                    key={item.celebrationKey}
                    onPress={() => openPreview(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`Buka preview kartu ${item.title}`}
                    style={({ pressed }) => [pressed && styles.pressed]}
                  >
                    <Card style={styles.cardItem}>
                      <View style={styles.cardRow}>
                        <View style={styles.iconCircle}>
                          <IconComponent size={22} color={colors.onAccentSoft} />
                        </View>

                        <View style={styles.cardInfo}>
                          <View style={styles.topMetaRow}>
                            <View style={styles.typePill}>
                              <Text style={styles.typePillText}>
                                {meta.label}
                              </Text>
                            </View>
                            {dateLabel ? (
                              <Text style={styles.dateText}>{dateLabel}</Text>
                            ) : null}
                          </View>

                          <Text style={styles.cardTitle} numberOfLines={1}>
                            {item.title}
                          </Text>

                          <Text style={styles.cardMetric}>
                            {item.metricValue}
                          </Text>
                        </View>

                        <ChevronRight size={18} color={colors.textSecondary} />
                      </View>
                    </Card>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      )}
    </ScreenContainer>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.lg,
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
    content: {
      gap: spacing.lg,
      paddingBottom: spacing.xl,
    },
    summaryBanner: {
      gap: 4,
    },
    summaryTitle: {
      ...typography.subheading,
      color: colors.onAccentSoft,
      fontWeight: '700',
    },
    summarySubtitle: {
      ...typography.caption,
      color: colors.onAccentSoft,
      lineHeight: 18,
    },
    filterRow: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    filterChip: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterChipText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    filterChipTextActive: {
      color: colors.onPrimary,
    },
    list: {
      gap: spacing.md,
    },
    pressed: {
      opacity: 0.88,
    },
    cardItem: {
      padding: spacing.md,
    },
    cardRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    iconCircle: {
      width: 46,
      height: 46,
      borderRadius: radius.full,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardInfo: {
      flex: 1,
      gap: 3,
    },
    topMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    typePill: {
      backgroundColor: colors.accentSoft,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    typePillText: {
      ...typography.label,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
    dateText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textSecondary,
    },
    cardTitle: {
      ...typography.subheading,
      color: colors.textPrimary,
    },
    cardMetric: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.primary,
    },
  });
}
