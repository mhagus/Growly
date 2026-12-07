import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeContext';
import { radius, shadows, spacing } from '@/theme/tokens';

export type CardVariant = 'default' | 'accent' | 'outlined';

export interface CardProps {
  children: ReactNode;
  variant?: CardVariant;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Reusable surface card adapting automatically to Light and Dark theme colors.
 */
export function Card({
  children,
  variant = 'default',
  padded = true,
  style,
}: CardProps) {
  const { colors, isDark } = useTheme();

  const variantStyle: ViewStyle =
    variant === 'accent'
      ? {
          backgroundColor: colors.accentSoft,
          borderWidth: 1,
          borderColor: isDark ? colors.border : 'rgba(23, 60, 48, 0.12)',
        }
      : variant === 'outlined'
        ? {
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
          }
        : {
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            ...shadows.card,
          };

  return (
    <View
      style={[
        styles.base,
        variantStyle,
        padded && styles.padded,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.xl,
  },
  padded: {
    padding: spacing.lg,
  },
});
