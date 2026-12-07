import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AlertCircle, ArrowLeft, Lock, Mail, User } from 'lucide-react-native';

import { Button, Card, Input, ScreenContainer, SuccessBanner } from '@/components/ui';
import {
  useAuth,
  validateEmail,
  validateFullName,
  validatePassword,
} from '@/features/auth';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

export default function RegisterScreen() {
  const router = useRouter();
  const { signUp } = useAuth();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [fullNameError, setFullNameError] = useState<string | undefined>(undefined);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRegister = async () => {
    setFormError(null);
    setSuccessMessage(null);

    const nextNameError = validateFullName(fullName);
    const nextEmailError = validateEmail(email);
    const nextPasswordError = validatePassword(password);

    setFullNameError(nextNameError ?? undefined);
    setEmailError(nextEmailError ?? undefined);
    setPasswordError(nextPasswordError ?? undefined);

    if (nextNameError || nextEmailError || nextPasswordError) {
      return;
    }

    setIsSubmitting(true);
    const result = await signUp(fullName, email, password);
    setIsSubmitting(false);

    if (result.error) {
      setFormError(result.error);
      return;
    }

    if (result.needsEmailConfirmation) {
      setSuccessMessage(
        'Akun berhasil dibuat! Silakan cek kotak masuk email kamu untuk verifikasi sebelum masuk.',
      );
      return;
    }

    setSuccessMessage('Akun berhasil dibuat! Mengarahkan ke beranda...');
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
        <Text style={styles.title}>Buat Akun Growly</Text>
        <Text style={styles.subtitle}>
          Mulai perjalanan pertumbuhan dirimu dengan langkah kecil hari ini.
        </Text>
      </View>

      <Card style={styles.formCard}>
        {formError ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <AlertCircle size={18} color={colors.danger} />
            <Text style={styles.errorBannerText}>{formError}</Text>
          </View>
        ) : null}

        {successMessage ? (
          <View style={styles.successBlock}>
            <SuccessBanner message={successMessage} />
            <Button
              title="Lanjut ke Halaman Masuk"
              variant="secondary"
              onPress={() => router.replace('/(auth)/login')}
            />
          </View>
        ) : (
          <>
            <View style={styles.fields}>
              <Input
                label="Nama Lengkap"
                placeholder="Contoh: Budi Santoso"
                value={fullName}
                onChangeText={(text) => {
                  setFullName(text);
                  if (fullNameError) {
                    setFullNameError(undefined);
                  }
                }}
                error={fullNameError}
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                editable={!isSubmitting}
                leftIcon={<User size={18} color={colors.textSecondary} />}
              />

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
                placeholder="Minimal 6 karakter"
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (passwordError) {
                    setPasswordError(undefined);
                  }
                }}
                error={passwordError}
                helperText="Gunakan minimal 6 karakter untuk keamanan akun."
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                editable={!isSubmitting}
                leftIcon={<Lock size={18} color={colors.textSecondary} />}
              />
            </View>

            <Button
              title="Daftar"
              variant="primary"
              loading={isSubmitting}
              disabled={isSubmitting}
              onPress={handleRegister}
              style={styles.submitButton}
            />
          </>
        )}
      </Card>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Sudah punya akun?</Text>
        <Pressable
          onPress={() => router.replace('/(auth)/login')}
          accessibilityRole="button"
          style={styles.footerLinkButton}
        >
          <Text style={styles.footerLink}>Masuk di sini</Text>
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
    successBlock: {
      gap: spacing.lg,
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
