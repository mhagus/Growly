import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Animated,
  Modal,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  CheckCircle2,
  Flame,
  PiggyBank,
  Sparkles,
  Target,
} from 'lucide-react-native';

import { Button } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import {
  radius,
  shadows,
  spacing,
  typography,
  type ThemeColors,
} from '@/theme/tokens';

import { serializeCelebrationPayload } from './celebrationService';
import { hasCelebrated, markCelebrated } from './celebrationStorage';
import type { CelebrationPayload, CelebrationType } from './types';

interface CelebrationContextValue {
  triggerCelebration: (payload: CelebrationPayload) => Promise<boolean>;
}

const CelebrationContext = createContext<CelebrationContextValue | undefined>(
  undefined,
);

const TYPE_BADGES: Record<
  CelebrationType,
  { label: string; icon: typeof Sparkles }
> = {
  daily_wins: { label: 'DAILY WINS', icon: CheckCircle2 },
  streak_milestone: { label: 'STREAK MILESTONE', icon: Flame },
  goal_completed: { label: 'GOAL COMPLETED', icon: Target },
  financial_achievement: { label: 'FINANCIAL ACHIEVEMENT', icon: PiggyBank },
};

export function CelebrationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [activePayload, setActivePayload] = useState<CelebrationPayload | null>(
    null,
  );
  const [scaleAnim] = useState(() => new Animated.Value(0.88));
  const [opacityAnim] = useState(() => new Animated.Value(0));

  const sessionCelebratedKeysRef = useRef<Set<string>>(new Set());
  const queueRef = useRef<CelebrationPayload[]>([]);

  const presentModal = useCallback(
    (payload: CelebrationPayload) => {
      setActivePayload(payload);
      scaleAnim.setValue(0.88);
      opacityAnim.setValue(0);

      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          tension: 65,
          friction: 9,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
    },
    [opacityAnim, scaleAnim],
  );

  const dismissModal = useCallback(
    (onClosed?: () => void) => {
      Animated.parallel([
        Animated.timing(scaleAnim, {
          toValue: 0.92,
          duration: 160,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 160,
          useNativeDriver: true,
        }),
      ]).start(() => {
        const nextInQueue = queueRef.current.shift();
        if (nextInQueue && !onClosed) {
          presentModal(nextInQueue);
        } else {
          setActivePayload(null);
          if (onClosed) {
            onClosed();
          }
        }
      });
    },
    [opacityAnim, presentModal, scaleAnim],
  );

  const triggerCelebration = useCallback(
    async (payload: CelebrationPayload): Promise<boolean> => {
      try {
        if (!payload.celebrationKey) {
          return false;
        }

        if (sessionCelebratedKeysRef.current.has(payload.celebrationKey)) {
          return false;
        }

        const alreadyCelebrated = await hasCelebrated(payload.celebrationKey);
        if (alreadyCelebrated) {
          sessionCelebratedKeysRef.current.add(payload.celebrationKey);
          return false;
        }

        sessionCelebratedKeysRef.current.add(payload.celebrationKey);
        await markCelebrated(payload.celebrationKey);

        if (activePayload) {
          queueRef.current.push(payload);
        } else {
          presentModal(payload);
        }

        return true;
      } catch {
        return false;
      }
    },
    [activePayload, presentModal],
  );

  const handleViewAndShare = () => {
    if (!activePayload) {
      return;
    }
    const serialized = serializeCelebrationPayload(activePayload);
    dismissModal(() => {
      router.push({
        pathname: '/celebration/preview',
        params: { payload: serialized },
      });
    });
  };

  const badgeMeta = activePayload ? TYPE_BADGES[activePayload.type] : null;
  const BadgeIcon = badgeMeta?.icon ?? Sparkles;

  return (
    <CelebrationContext.Provider value={{ triggerCelebration }}>
      {children}

      <Modal
        visible={Boolean(activePayload)}
        transparent
        animationType="none"
        onRequestClose={() => dismissModal()}
      >
        <View style={styles.backdrop}>
          <Animated.View
            style={[
              styles.modalCard,
              {
                opacity: opacityAnim,
                transform: [{ scale: scaleAnim }],
              },
            ]}
          >
            <View style={styles.iconRing}>
              <BadgeIcon size={34} color={colors.primary} />
            </View>

            <View style={styles.typePill}>
              <Sparkles size={12} color={colors.primary} />
              <Text style={styles.typePillText}>
                {badgeMeta?.label ?? 'PENCAPAIAN'}
              </Text>
            </View>

            <Text style={styles.headline}>Selamat! Pencapaian Baru</Text>

            {activePayload ? (
              <>
                <Text style={styles.title}>{activePayload.title}</Text>
                <View style={styles.metricBadge}>
                  <Text style={styles.metricBadgeText}>
                    {activePayload.metricValue}
                  </Text>
                </View>
                {activePayload.subtitle ? (
                  <Text style={styles.subtitle}>{activePayload.subtitle}</Text>
                ) : null}
              </>
            ) : null}

            <Text style={styles.note}>
              Abadikan momen pertumbuhan ini menjadi kartu pencapaian yang bisa
              kamu simpan atau bagikan.
            </Text>

            <View style={styles.actions}>
              <Button
                title="Lihat & Bagikan Kartu"
                variant="primary"
                onPress={handleViewAndShare}
              />
              <Button
                title="Nanti Saja"
                variant="outline"
                onPress={() => dismissModal()}
              />
            </View>
          </Animated.View>
        </View>
      </Modal>
    </CelebrationContext.Provider>
  );
}

export function useCelebration(): CelebrationContextValue {
  const ctx = useContext(CelebrationContext);
  if (!ctx) {
    throw new Error('useCelebration must be used within a CelebrationProvider');
  }
  return ctx;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
    },
    modalCard: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      padding: spacing.xl,
      alignItems: 'center',
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: colors.border,
      ...shadows.elevated,
    },
    iconRing: {
      width: 72,
      height: 72,
      borderRadius: radius.full,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xs,
    },
    typePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      paddingVertical: 4,
      borderRadius: radius.full,
    },
    typePillText: {
      ...typography.label,
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
      letterSpacing: 0.6,
    },
    headline: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
      marginTop: spacing.xs,
    },
    title: {
      ...typography.heading,
      color: colors.primary,
      textAlign: 'center',
    },
    metricBadge: {
      backgroundColor: colors.primary,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.xs,
      borderRadius: radius.full,
      marginTop: 2,
    },
    metricBadgeText: {
      ...typography.body,
      fontWeight: '700',
      color: colors.onPrimary,
    },
    subtitle: {
      ...typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    note: {
      ...typography.caption,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 18,
      marginTop: spacing.xs,
      marginBottom: spacing.sm,
    },
    actions: {
      width: '100%',
      gap: spacing.sm,
    },
  });
}
