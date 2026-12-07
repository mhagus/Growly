import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CheckCircle2, Sprout, Target, Wallet } from 'lucide-react-native';

import { Button, Card, ScreenContainer } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

const HIGHLIGHTS = [
  {
    id: 'habits',
    title: 'Kebiasaan Harian',
    description: 'Bangun rutinitas positif dengan streak yang memotivasi.',
    icon: CheckCircle2,
  },
  {
    id: 'goals',
    title: 'Target Terarah',
    description: 'Pecah tujuan besarmu menjadi langkah kecil yang terukur.',
    icon: Target,
  },
  {
    id: 'finance',
    title: 'Keuangan Simpel',
    description: 'Catat pemasukan dan pengeluaran tanpa ribet.',
    icon: Wallet,
  },
] as const;

export default function WelcomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <ScreenContainer scrollable edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.container}>
        <View style={styles.hero}>
          <View style={styles.logoBadge}>
            <Sprout size={40} color={colors.onAccentSoft} />
          </View>
          <Text style={styles.appName}>Growly</Text>
          <Text style={styles.tagline}>Build habits. Grow your life.</Text>
          <Text style={styles.subtitle}>
            Satu tempat yang tenang dan ramah untuk merawat kebiasaan, target, dan
            keuanganmu setiap hari.
          </Text>
        </View>

        <View style={styles.highlights}>
          {HIGHLIGHTS.map((item) => {
            const IconComponent = item.icon;
            return (
              <Card key={item.id} style={styles.highlightCard}>
                <View style={styles.highlightRow}>
                  <View style={styles.highlightIcon}>
                    <IconComponent size={20} color={colors.onAccentSoft} />
                  </View>
                  <View style={styles.highlightText}>
                    <Text style={styles.highlightTitle}>{item.title}</Text>
                    <Text style={styles.highlightDesc}>{item.description}</Text>
                  </View>
                </View>
              </Card>
            );
          })}
        </View>

        <View style={styles.actions}>
          <Button
            title="Daftar Sekarang"
            variant="primary"
            onPress={() => router.push('/(auth)/register')}
          />
          <Button
            title="Sudah Punya Akun? Masuk"
            variant="secondary"
            onPress={() => router.push('/(auth)/login')}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: 'space-between',
      gap: spacing['2xl'],
    },
    hero: {
      alignItems: 'center',
      paddingTop: spacing.xl,
    },
    logoBadge: {
      width: 80,
      height: 80,
      borderRadius: radius.full,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.lg,
    },
    appName: {
      ...typography.title,
      fontSize: 32,
      lineHeight: 38,
      color: colors.primary,
    },
    tagline: {
      ...typography.heading,
      color: colors.textPrimary,
      marginTop: spacing.xs,
      textAlign: 'center',
    },
    subtitle: {
      ...typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: spacing.sm,
      maxWidth: 320,
      lineHeight: 22,
    },
    highlights: {
      gap: spacing.md,
    },
    highlightCard: {
      padding: spacing.md,
    },
    highlightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    highlightIcon: {
      width: 44,
      height: 44,
      borderRadius: radius.lg,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    highlightText: {
      flex: 1,
    },
    highlightTitle: {
      ...typography.subheading,
      color: colors.textPrimary,
    },
    highlightDesc: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 18,
    },
    actions: {
      gap: spacing.md,
      paddingBottom: spacing.md,
    },
  });
}
