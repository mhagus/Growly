import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Award, Sparkles } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth';
import { useTheme } from '@/theme/ThemeContext';
import {
  radius,
  shadows,
  spacing,
  typography,
  type ThemeColors,
} from '@/theme/tokens';

import type { RewardFeedbackPayload } from './types';

interface GamificationToastContextValue {
  notifyRewardFeedback: (feedback: RewardFeedbackPayload | null) => void;
}

const GamificationToastContext = createContext<
  GamificationToastContextValue | undefined
>(undefined);

const TOAST_DURATION_MS = 3200;

export function GamificationToastProvider({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { applyLocalRewardsUpdate, refreshUserData } = useAuth();

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [activeToast, setActiveToast] = useState<RewardFeedbackPayload | null>(
    null,
  );
  const [translateY] = useState(() => new Animated.Value(-100));
  const [opacity] = useState(() => new Animated.Value(0));
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }

    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -100,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setActiveToast(null);
      }
    });
  }, [opacity, translateY]);

  const notifyRewardFeedback = useCallback(
    (feedback: RewardFeedbackPayload | null) => {
      if (!feedback) {
        return;
      }

      if (feedback.latestRewards || (feedback.unlockedBadgeCountDelta ?? 0) > 0) {
        applyLocalRewardsUpdate(
          feedback.latestRewards ?? {},
          feedback.unlockedBadgeCountDelta ?? 0,
        );
      }
      void refreshUserData();

      if (
        feedback.xpAwarded <= 0 &&
        !feedback.leveledUp &&
        (feedback.unlockedBadges?.length ?? 0) === 0
      ) {
        return;
      }

      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
      }

      setActiveToast(feedback);
      translateY.setValue(-100);
      opacity.setValue(0);

      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          tension: 70,
          friction: 11,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();

      hideTimerRef.current = setTimeout(() => {
        dismissToast();
      }, TOAST_DURATION_MS);
    },
    [
      applyLocalRewardsUpdate,
      dismissToast,
      opacity,
      refreshUserData,
      translateY,
    ],
  );

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  const primaryBadge = activeToast?.unlockedBadges?.[0];
  const toastHeadline = activeToast?.leveledUp
    ? `Naik ke Level ${activeToast.newLevel ?? ''}!`
    : primaryBadge
      ? `Badge Baru: ${primaryBadge.title}`
      : activeToast?.title ?? '';

  const toastSubtext =
    activeToast?.leveledUp && activeToast.title
      ? activeToast.title
      : primaryBadge
        ? 'Ketuk untuk lihat koleksi badge'
        : 'Ketuk untuk lihat Rewards';

  return (
    <GamificationToastContext.Provider value={{ notifyRewardFeedback }}>
      {children}

      {activeToast ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.toastWrapper,
            {
              top: insets.top + spacing.sm,
              opacity,
              transform: [{ translateY }],
            },
          ]}
        >
          <Pressable
            onPress={() => {
              dismissToast();
              router.push('/rewards');
            }}
            accessibilityRole="alert"
            style={styles.toastCard}
          >
            <View style={styles.toastIconBox}>
              {primaryBadge || activeToast.leveledUp ? (
                <Award size={20} color={colors.primary} />
              ) : (
                <Sparkles size={20} color={colors.primary} />
              )}
            </View>

            <View style={styles.toastBody}>
              <Text style={styles.toastTitle} numberOfLines={1}>
                {toastHeadline}
              </Text>
              <Text style={styles.toastSubtitle} numberOfLines={1}>
                {toastSubtext}
              </Text>
            </View>

            {activeToast.xpAwarded > 0 ? (
              <View style={styles.xpPill}>
                <Text style={styles.xpPillText}>+{activeToast.xpAwarded} XP</Text>
              </View>
            ) : null}
          </Pressable>
        </Animated.View>
      ) : null}
    </GamificationToastContext.Provider>
  );
}

export function useGamificationToast(): GamificationToastContextValue {
  const ctx = useContext(GamificationToastContext);
  if (!ctx) {
    throw new Error(
      'useGamificationToast must be used within a GamificationToastProvider',
    );
  }
  return ctx;
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    toastWrapper: {
      position: 'absolute',
      left: spacing.lg,
      right: spacing.lg,
      maxWidth: 688,
      alignSelf: 'center',
      zIndex: 999,
    },
    toastCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: isDark ? colors.surfaceElevated : colors.primary,
      borderRadius: radius.xl,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      borderWidth: 1,
      borderColor: isDark ? colors.primary : 'rgba(221, 233, 213, 0.35)',
      ...shadows.elevated,
    },
    toastIconBox: {
      width: 38,
      height: 38,
      borderRadius: radius.full,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toastBody: {
      flex: 1,
      gap: 2,
    },
    toastTitle: {
      ...typography.body,
      fontWeight: '700',
      color: isDark ? colors.textPrimary : colors.onPrimary,
    },
    toastSubtitle: {
      ...typography.caption,
      color: isDark ? colors.primary : colors.accentSoft,
    },
    xpPill: {
      backgroundColor: isDark ? colors.primary : colors.accentSoft,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radius.full,
    },
    xpPillText: {
      ...typography.caption,
      fontWeight: '700',
      color: isDark ? colors.onPrimary : colors.onAccentSoft,
    },
  });
}
