import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AlertCircle, ArrowLeft, Lock, Mail } from 'lucide-react-native';

import { Button, Card, Input, ScreenContainer } from '@/components/ui';
import { useAuth, validateEmail, validatePassword } from '@/features/auth';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async () => {
    setFormError(null);

    const nextEmailError = validateEmail(email);
    const nextPasswordError = validatePassword(password);

    setEmailError(nextEmailError ?? undefined);
    setPasswordError(nextPasswordError ?? undefined);

    if (nextEmailError || nextPasswordError) {
      return;
    }

    setIsSubmitting(true);
    const result = await signIn(email, password);
    setIsSubmitting(false);

    if (result.error) {
      setFormError(result.error);
    }
  };

  return (
    <ScreenContainer
      scrollable
      keyboardAvoiding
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
      </View>

      <View style={styles.intro}>
        <Text style={styles.title}>Selamat Datang Kembali</Text>
        <Text style={styles.subtitle}>
          Masuk untuk melanjutkan kebiasaan dan target harianmu di Growly.
        </Text>
      </View>

      <Card style={styles.formCard}>
        {formError ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <AlertCircle size={18} color={colors.danger} />
            <Text style={styles.errorBannerText}>{formError}</Text>
          </View>
        ) : null}

        <View style={styles.fields}>
          <Input
            label="Email"
            placeholder="nama@email.com"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (emailError) {
                setEmailError(undefined);
              }
            }}
            error={emailError}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            editable={!isSubmitting}
            leftIcon={<Mail size={18} color={colors.textSecondary} />}
          />

          <Input
            label="Kata Sandi"
            placeholder="Masukkan kata sandi"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (passwordError) {
                setPasswordError(undefined);
              }
            }}
            error={passwordError}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="password"
            textContentType="password"
            editable={!isSubmitting}
            leftIcon={<Lock size={18} color={colors.textSecondary} />}
          />
        </View>

        <Button
          title="Masuk"
          variant="primary"
          loading={isSubmitting}
          disabled={isSubmitting}
          onPress={handleLogin}
          style={styles.submitButton}
        />
      </Card>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Belum punya akun?</Text>
        <Pressable
          onPress={() => router.replace('/(auth)/register')}
          accessibilityRole="button"
          style={styles.footerLinkButton}
        >
          <Text style={styles.footerLink}>Daftar di sini</Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: spacing.md,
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
    intro: {
      marginBottom: spacing.xl,
    },
    title: {
      ...typography.title,
      color: colors.primary,
    },
    subtitle: {
      ...typography.body,
      color: colors.textSecondary,
      marginTop: spacing.xs,
      lineHeight: 22,
    },
    formCard: {
      gap: spacing.lg,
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
    fields: {
      gap: spacing.lg,
    },
    submitButton: {
      marginTop: spacing.xs,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: spacing.xl,
      gap: spacing.xs,
    },
    footerText: {
      ...typography.body,
      color: colors.textSecondary,
    },
    footerLinkButton: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: spacing.xs,
    },
    footerLink: {
      ...typography.body,
      fontWeight: '700',
      color: colors.primary,
    },
  });
}
