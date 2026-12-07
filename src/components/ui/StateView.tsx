import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { AlertCircle, CheckCircle2, RefreshCw, Sprout } from 'lucide-react-native';

import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography } from '@/theme/tokens';

import { Button } from './Button';

export interface LoadingStateProps {
  message?: string;
  fullScreen?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Consistent loading spinner state.
 */
export function LoadingState({
  message = 'Memuat data...',
  fullScreen = false,
  style,
}: LoadingStateProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, fullScreen && styles.fullScreen, style]}>
      <ActivityIndicator size="large" color={colors.primary} />
      {message ? (
        <Text style={[styles.loadingMessage, { color: colors.textSecondary }]}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Friendly empty state with icon illustration, message, and optional CTA.
 */
export function EmptyState({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  style,
}: EmptyStateProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, style]}>
      <View style={[styles.iconBadge, { backgroundColor: colors.accentSoft }]}>
        {icon ?? <Sprout size={32} color={colors.primary} />}
      </View>
      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      {description ? (
        <Text style={[styles.description, { color: colors.textSecondary }]}>
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View style={styles.actionWrapper}>
          <Button
            title={actionLabel}
            onPress={onAction}
            variant="primary"
            fullWidth={false}
          />
        </View>
      ) : null}
    </View>
  );
}

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  retrying?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Clear error state with retry action button.
 */
export function ErrorState({
  title = 'Terjadi Kesalahan',
  message,
  onRetry,
  retryLabel = 'Coba Lagi',
  retrying = false,
  style,
}: ErrorStateProps) {
  const { colors, isDark } = useTheme();

  return (
    <View style={[styles.container, style]}>
      <View
        style={[
          styles.iconBadge,
          {
            backgroundColor: isDark
              ? 'rgba(224, 108, 96, 0.16)'
              : '#FDECEC',
          },
        ]}
      >
        <AlertCircle size={32} color={colors.danger} />
      </View>
      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[styles.description, { color: colors.textSecondary }]}>
        {message}
      </Text>
      {onRetry ? (
        <View style={styles.actionWrapper}>
          <Button
            title={retryLabel}
            onPress={onRetry}
            variant="outline"
            loading={retrying}
            fullWidth={false}
            leftIcon={<RefreshCw size={16} color={colors.primary} />}
          />
        </View>
      ) : null}
    </View>
  );
}

export interface SuccessBannerProps {
  message: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Inline success feedback banner for confirmations.
 */
export function SuccessBanner({ message, style }: SuccessBannerProps) {
  const { colors, isDark } = useTheme();

  return (
    <View
      style={[
        styles.successBanner,
        {
          backgroundColor: colors.accentSoft,
          borderColor: isDark ? colors.border : 'rgba(23, 60, 48, 0.18)',
        },
        style,
      ]}
      accessibilityRole="alert"
    >
      <CheckCircle2 size={18} color={colors.onAccentSoft} />
      <Text style={[styles.successBannerText, { color: colors.onAccentSoft }]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing['2xl'],
    paddingHorizontal: spacing.xl,
  },
  fullScreen: {
    flex: 1,
  },
  iconBadge: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  loadingMessage: {
    ...typography.body,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  title: {
    ...typography.heading,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  description: {
    ...typography.body,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 300,
  },
  actionWrapper: {
    marginTop: spacing.xl,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  successBannerText: {
    flex: 1,
    ...typography.body,
    fontWeight: '500',
  },
});
