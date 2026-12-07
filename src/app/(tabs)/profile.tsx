import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AlertCircle,
  Award,
  BarChart3,
  Bell,
  EyeOff,
  Flame,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Moon,
  Share2,
  Sun,
  Trophy,
  User,
} from 'lucide-react-native';

import {
  Button,
  Card,
  ErrorState,
  Input,
  LoadingState,
  ScreenContainer,
  SuccessBanner,
} from '@/components/ui';
import { mapAuthError, useAuth, validateFullName } from '@/features/auth';
import { useFinancePrivacy } from '@/features/finance';
import { getLevelProgress } from '@/features/gamification';
import {
  DEFAULT_REMINDER_PREFERENCES,
  disableDailyReminder,
  enableDailyReminder,
  getReminderPreferences,
  REMINDER_TIME_PRESETS,
  updateReminderTime,
  type ReminderPreferences,
} from '@/features/reminders';
import { confirmAction } from '@/lib/confirm';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

export default function ProfileScreen() {
  const router = useRouter();
  const { mode, colors, isDark, setThemeMode } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { hideNominal, togglePrivacy } = useFinancePrivacy();

  const {
    user,
    profile,
    rewards,
    badgeCount,
    isRefreshingUserData,
    userDataError,
    refreshUserData,
    updateFullName,
    signOut,
  } = useAuth();

  const currentFullName =
    profile?.full_name ??
    (typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : '');

  // Edit Name state
  const [draftFullName, setDraftFullName] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentPasswordError, setCurrentPasswordError] = useState<string | undefined>(undefined);
  const [newPasswordError, setNewPasswordError] = useState<string | undefined>(undefined);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | undefined>(undefined);
  const [passwordFormError, setPasswordFormError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Logout state
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Reminder & Preferences state
  const [reminderPrefs, setReminderPrefs] = useState<ReminderPreferences>(
    DEFAULT_REMINDER_PREFERENCES,
  );
  const [isUpdatingReminder, setIsUpdatingReminder] = useState(false);
  const [reminderMessage, setReminderMessage] = useState<string | null>(null);
  const [reminderError, setReminderError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getReminderPreferences()
      .then((prefs) => {
        if (!cancelled) {
          setReminderPrefs(prefs);
        }
      })
      .catch(() => {
        // Keep default preferences on read error
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleReminder = async (nextEnabled: boolean) => {
    if (isUpdatingReminder) {
      return;
    }
    setReminderError(null);
    setReminderMessage(null);
    setIsUpdatingReminder(true);

    try {
      const result = nextEnabled
        ? await enableDailyReminder(reminderPrefs.hour, reminderPrefs.minute)
        : await disableDailyReminder();

      setReminderPrefs(result.preferences);
      if (result.permissionDenied || (nextEnabled && !result.preferences.enabled)) {
        setReminderError(result.message);
      } else {
        setReminderMessage(result.message);
      }
    } finally {
      setIsUpdatingReminder(false);
    }
  };

  const handleSelectReminderTime = async (hour: number, minute: number) => {
    if (isUpdatingReminder) {
      return;
    }
    setReminderError(null);
    setReminderMessage(null);
    setIsUpdatingReminder(true);

    try {
      const result = await updateReminderTime(hour, minute);
      setReminderPrefs(result.preferences);
      if (result.permissionDenied) {
        setReminderError(result.message);
      } else {
        setReminderMessage(result.message);
      }
    } finally {
      setIsUpdatingReminder(false);
    }
  };

  const fullNameInput = draftFullName ?? currentFullName;
  const trimmedInput = fullNameInput.trim();
  const hasNameChanged = trimmedInput !== currentFullName.trim();

  const handleSaveName = async () => {
    setSaveError(null);
    setSaveSuccess(null);

    const validationError = validateFullName(fullNameInput);
    setNameError(validationError ?? undefined);
    if (validationError) {
      return;
    }

    setIsSaving(true);
    const result = await updateFullName(fullNameInput);
    setIsSaving(false);

    if (result.error) {
      setSaveError(result.error);
      return;
    }

    setDraftFullName(null);
    setSaveSuccess('Nama profil berhasil diperbarui.');
  };

  const handleChangePassword = async () => {
    setPasswordFormError(null);
    setPasswordSuccess(null);

    let nextCurrentError: string | undefined;
    let nextNewError: string | undefined;
    let nextConfirmError: string | undefined;

    if (!currentPassword) {
      nextCurrentError = 'Sandi saat ini wajib diisi.';
    }

    if (!newPassword) {
      nextNewError = 'Sandi baru wajib diisi.';
    } else if (newPassword.length < 6) {
      nextNewError = 'Sandi baru minimal 6 karakter.';
    } else if (newPassword === currentPassword) {
      nextNewError = 'Sandi baru tidak boleh sama dengan sandi saat ini.';
    }

    if (!confirmPassword) {
      nextConfirmError = 'Konfirmasi sandi baru wajib diisi.';
    } else if (confirmPassword !== newPassword) {
      nextConfirmError = 'Konfirmasi sandi baru tidak cocok.';
    }

    setCurrentPasswordError(nextCurrentError);
    setNewPasswordError(nextNewError);
    setConfirmPasswordError(nextConfirmError);

    if (nextCurrentError || nextNewError || nextConfirmError) {
      return;
    }

    if (!user?.email) {
      setPasswordFormError('Email akun tidak ditemukan. Silakan masuk kembali.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });

      if (verifyError) {
        setPasswordFormError('Sandi saat ini tidak sesuai.');
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        setPasswordFormError(mapAuthError(updateError));
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setCurrentPasswordError(undefined);
      setNewPasswordError(undefined);
      setConfirmPasswordError(undefined);
      setPasswordSuccess('Sandi login berhasil diperbarui.');
    } catch (err: unknown) {
      setPasswordFormError(mapAuthError(err));
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleLogout = () => {
    if (isLoggingOut) {
      return;
    }

    confirmAction({
      title: 'Keluar dari Akun',
      message: 'Yakin ingin keluar dari akun Growly?',
      confirmText: 'Keluar',
      destructive: true,
      onConfirm: async () => {
        setLogoutError(null);
        setIsLoggingOut(true);
        const result = await signOut();
        setIsLoggingOut(false);

        if (result.error) {
          setLogoutError(result.error);
        }
      },
    });
  };

  const displayInitial = (currentFullName || user?.email || 'G')
    .trim()
    .charAt(0)
    .toUpperCase();
  const xp = rewards?.xp ?? 0;
  const currentStreak = rewards?.current_streak ?? 0;
  const levelProgress = getLevelProgress(xp);
  const dangerFg = isDark ? '#0D1C17' : '#FFFFFF';

  if (isRefreshingUserData && !profile && !rewards) {
    return (
      <ScreenContainer>
        <LoadingState fullScreen message="Memuat profil kamu..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      scrollable
      keyboardAvoiding
      refreshing={isRefreshingUserData}
      onRefresh={() => void refreshUserData()}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Pengaturan Akun</Text>
        <Text style={styles.subtitle}>
          Kelola tampilan, profil, keamanan sandi, dan pencapaianmu
        </Text>
      </View>

      {userDataError ? (
        <Card style={styles.errorStateCard}>
          <ErrorState
            title="Gagal Memuat Profil"
            message={userDataError}
            onRetry={() => void refreshUserData()}
            retrying={isRefreshingUserData}
          />
        </Card>
      ) : null}

      {/* 1. Ringkasan Profil & Pintasan Fitur */}
      <Card style={styles.profileSummaryCard}>
        <View style={styles.avatarRow}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitial}>{displayInitial}</Text>
          </View>
          <View style={styles.identityInfo}>
            <Text style={styles.profileName}>
              {currentFullName.trim() || 'Sahabat Growly'}
            </Text>
            <View style={styles.emailRow}>
              <Mail size={14} color={colors.textSecondary} />
              <Text style={styles.profileEmail} numberOfLines={1}>
                {user?.email ?? '-'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.rewardsBox}>
          <View style={styles.rewardsStripTop}>
            <View style={styles.rewardsStripLeft}>
              <Trophy size={18} color={colors.onAccentSoft} />
              <Text style={styles.rewardsStripTitle}>
                Level {levelProgress.level} · {levelProgress.levelTitle}
              </Text>
            </View>
            <Text style={styles.rewardsStripXp}>{xp} XP</Text>
          </View>

          <View style={styles.xpTrack}>
            <View
              style={[
                styles.xpFill,
                { width: `${levelProgress.progressPercentage}%` },
              ]}
            />
          </View>

          <View style={styles.rewardsMetaRow}>
            <View style={styles.metaChip}>
              <Flame size={13} color={colors.primary} />
              <Text style={styles.metaChipText}>
                Streak {currentStreak} hari
              </Text>
            </View>
            <View style={styles.metaChip}>
              <Award size={13} color={colors.primary} />
              <Text style={styles.metaChipText}>{badgeCount} Badge</Text>
            </View>
          </View>

          <View style={styles.shortcutButtons}>
            <Button
              title="Lihat Rewards & Achievements"
              variant="primary"
              onPress={() => router.push('/rewards')}
              leftIcon={<Award size={18} color={colors.onPrimary} />}
              style={styles.rewardsButton}
            />
            <Button
              title="Insights & Analitik"
              variant="outline"
              onPress={() => router.push('/insights')}
              leftIcon={<BarChart3 size={18} color={colors.primary} />}
              style={styles.insightsButton}
            />
            <Button
              title="Celebration Cards"
              variant="outline"
              onPress={() => router.push('/celebration')}
              leftIcon={<Share2 size={18} color={colors.primary} />}
              style={styles.insightsButton}
            />
          </View>
        </View>
      </Card>

      {/* 2. Tampilan Aplikasi (Light & Dark Mode) */}
      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Tampilan</Text>
          <Text style={styles.sectionSubtitle}>
            Pilih tema yang paling nyaman untuk matamu.
          </Text>
        </View>

        <View style={styles.themeOptionsRow} accessibilityRole="radiogroup">
          <Pressable
            onPress={() => setThemeMode('light')}
            accessibilityRole="radio"
            accessibilityState={{ selected: mode === 'light' }}
            accessibilityLabel="Mode Terang"
            style={({ pressed }) => [
              styles.themeOption,
              mode === 'light' && styles.themeOptionActive,
              pressed && styles.pressed,
            ]}
          >
            <Sun
              size={20}
              color={mode === 'light' ? colors.onAccentSoft : colors.textSecondary}
            />
            <Text
              style={[
                styles.themeOptionText,
                mode === 'light' && styles.themeOptionTextActive,
              ]}
            >
              Mode Terang
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setThemeMode('dark')}
            accessibilityRole="radio"
            accessibilityState={{ selected: mode === 'dark' }}
            accessibilityLabel="Mode Gelap"
            style={({ pressed }) => [
              styles.themeOption,
              mode === 'dark' && styles.themeOptionActive,
              pressed && styles.pressed,
            ]}
          >
            <Moon
              size={20}
              color={mode === 'dark' ? colors.onAccentSoft : colors.textSecondary}
            />
            <Text
              style={[
                styles.themeOptionText,
                mode === 'dark' && styles.themeOptionTextActive,
              ]}
            >
              Mode Gelap
            </Text>
          </Pressable>
        </View>
      </Card>

      {/* 2.5 Pengaturan & Notifikasi */}
      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Pengaturan & Notifikasi</Text>
          <Text style={styles.sectionSubtitle}>
            Atur pengingat harian lokal dan preferensi privasi nominal keuangan.
          </Text>
        </View>

        {reminderError ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <AlertCircle size={18} color={colors.danger} />
            <Text style={styles.errorBannerText}>{reminderError}</Text>
          </View>
        ) : null}

        {reminderMessage ? <SuccessBanner message={reminderMessage} /> : null}

        <View style={styles.preferenceRow}>
          <View style={styles.preferenceInfo}>
            <View style={styles.preferenceTitleRow}>
              <Bell size={18} color={colors.primary} />
              <Text style={styles.preferenceTitle}>Reminder Harian</Text>
            </View>
            <Text style={styles.preferenceSubtitle}>
              {reminderPrefs.enabled
                ? `Aktif setiap pukul ${String(reminderPrefs.hour).padStart(2, '0')}:${String(reminderPrefs.minute).padStart(2, '0')}`
                : 'Pengingat lembut untuk check-in habit harian'}
            </Text>
          </View>
          <Switch
            value={reminderPrefs.enabled}
            onValueChange={(value) => void handleToggleReminder(value)}
            disabled={isUpdatingReminder}
            accessibilityLabel="Aktifkan reminder harian"
            trackColor={{ false: colors.border, true: colors.accentSoft }}
            thumbColor={
              reminderPrefs.enabled ? colors.primary : colors.surfaceElevated
            }
          />
        </View>

        <View style={styles.reminderTimeSection}>
          <Text style={styles.reminderTimeLabel}>Jam Pengingat</Text>
          <View style={styles.reminderPresetsRow} accessibilityRole="radiogroup">
            {REMINDER_TIME_PRESETS.map((preset) => {
              const selected =
                reminderPrefs.hour === preset.hour &&
                reminderPrefs.minute === preset.minute;
              return (
                <Pressable
                  key={preset.id}
                  onPress={() =>
                    void handleSelectReminderTime(preset.hour, preset.minute)
                  }
                  disabled={isUpdatingReminder}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, disabled: isUpdatingReminder }}
                  accessibilityLabel={`Atur reminder pukul ${preset.label}`}
                  style={({ pressed }) => [
                    styles.reminderTimePill,
                    selected && styles.reminderTimePillActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.reminderTimePillText,
                      selected && styles.reminderTimePillTextActive,
                    ]}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.preferenceDivider} />

        <View style={styles.preferenceRow}>
          <View style={styles.preferenceInfo}>
            <View style={styles.preferenceTitleRow}>
              <EyeOff size={18} color={colors.primary} />
              <Text style={styles.preferenceTitle}>Mode Privasi Keuangan</Text>
            </View>
            <Text style={styles.preferenceSubtitle}>
              Sembunyikan nominal Rupiah secara default di Dashboard, Finance & Insights
            </Text>
          </View>
          <Switch
            value={hideNominal}
            onValueChange={togglePrivacy}
            accessibilityLabel="Aktifkan mode privasi keuangan"
            trackColor={{ false: colors.border, true: colors.accentSoft }}
            thumbColor={hideNominal ? colors.primary : colors.surfaceElevated}
          />
        </View>
      </Card>

      {/* 3. Edit Profil (Ubah Nama) */}
      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Edit Profil</Text>
          <Text style={styles.sectionSubtitle}>
            Perbarui nama tampilan yang muncul di beranda dan kartu pencapaian.
          </Text>
        </View>

        {saveError ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <AlertCircle size={18} color={colors.danger} />
            <Text style={styles.errorBannerText}>{saveError}</Text>
          </View>
        ) : null}

        {saveSuccess ? <SuccessBanner message={saveSuccess} /> : null}

        <Input
          label="Nama Lengkap"
          placeholder="Masukkan nama lengkap"
          value={fullNameInput}
          onChangeText={(text) => {
            setDraftFullName(text);
            if (nameError) {
              setNameError(undefined);
            }
            if (saveSuccess) {
              setSaveSuccess(null);
            }
          }}
          error={nameError}
          autoCapitalize="words"
          editable={!isSaving}
          leftIcon={<User size={18} color={colors.textSecondary} />}
        />

        <Button
          title="Simpan Perubahan"
          variant="primary"
          loading={isSaving}
          disabled={isSaving || !hasNameChanged}
          onPress={() => void handleSaveName()}
        />
      </Card>

      {/* 4. Keamanan Akun (Ubah Sandi Login) */}
      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Ubah Sandi Login</Text>
          <Text style={styles.sectionSubtitle}>
            Verifikasi sandi saat ini sebelum menetapkan sandi baru minimal 6 karakter.
          </Text>
        </View>

        {passwordFormError ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <AlertCircle size={18} color={colors.danger} />
            <Text style={styles.errorBannerText}>{passwordFormError}</Text>
          </View>
        ) : null}

        {passwordSuccess ? <SuccessBanner message={passwordSuccess} /> : null}

        <Input
          label="Sandi Saat Ini"
          placeholder="Masukkan sandi saat ini"
          value={currentPassword}
          onChangeText={(text) => {
            setCurrentPassword(text);
            if (currentPasswordError) {
              setCurrentPasswordError(undefined);
            }
            if (passwordFormError) {
              setPasswordFormError(null);
            }
            if (passwordSuccess) {
              setPasswordSuccess(null);
            }
          }}
          error={currentPasswordError}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          editable={!isUpdatingPassword}
          leftIcon={<Lock size={18} color={colors.textSecondary} />}
        />

        <Input
          label="Sandi Baru"
          placeholder="Minimal 6 karakter"
          value={newPassword}
          onChangeText={(text) => {
            setNewPassword(text);
            if (newPasswordError) {
              setNewPasswordError(undefined);
            }
            if (passwordFormError) {
              setPasswordFormError(null);
            }
            if (passwordSuccess) {
              setPasswordSuccess(null);
            }
          }}
          error={newPasswordError}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          editable={!isUpdatingPassword}
          leftIcon={<KeyRound size={18} color={colors.textSecondary} />}
        />

        <Input
          label="Konfirmasi Sandi Baru"
          placeholder="Ulangi sandi baru"
          value={confirmPassword}
          onChangeText={(text) => {
            setConfirmPassword(text);
            if (confirmPasswordError) {
              setConfirmPasswordError(undefined);
            }
            if (passwordFormError) {
              setPasswordFormError(null);
            }
            if (passwordSuccess) {
              setPasswordSuccess(null);
            }
          }}
          error={confirmPasswordError}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          editable={!isUpdatingPassword}
          leftIcon={<KeyRound size={18} color={colors.textSecondary} />}
        />

        <Button
          title="Perbarui Sandi Login"
          variant="primary"
          loading={isUpdatingPassword}
          disabled={isUpdatingPassword}
          onPress={() => void handleChangePassword()}
        />
      </Card>

      {/* 5. Logout */}
      <Card style={styles.logoutCard}>
        {logoutError ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <AlertCircle size={18} color={colors.danger} />
            <Text style={styles.errorBannerText}>{logoutError}</Text>
          </View>
        ) : null}

        <Button
          title="Keluar dari Akun"
          variant="danger"
          loading={isLoggingOut}
          disabled={isLoggingOut}
          onPress={handleLogout}
          leftIcon={<LogOut size={18} color={dangerFg} />}
        />
      </Card>
    </ScreenContainer>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    header: {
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
    },
    errorStateCard: {
      padding: 0,
      marginBottom: spacing.lg,
    },
    profileSummaryCard: {
      gap: spacing.lg,
      marginBottom: spacing.lg,
    },
    avatarRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    avatarCircle: {
      width: 56,
      height: 56,
      borderRadius: radius.full,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInitial: {
      ...typography.heading,
      fontSize: 22,
      color: colors.onPrimary,
    },
    identityInfo: {
      flex: 1,
      gap: 2,
    },
    profileName: {
      ...typography.heading,
      color: colors.textPrimary,
    },
    emailRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    profileEmail: {
      ...typography.body,
      color: colors.textSecondary,
      flexShrink: 1,
    },
    rewardsBox: {
      backgroundColor: colors.accentSoft,
      borderRadius: radius.lg,
      padding: spacing.md,
      gap: spacing.md,
    },
    rewardsStripTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    rewardsStripLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flex: 1,
    },
    rewardsStripTitle: {
      ...typography.subheading,
      color: colors.onAccentSoft,
    },
    rewardsStripXp: {
      ...typography.body,
      fontWeight: '700',
      color: colors.onAccentSoft,
    },
    xpTrack: {
      height: 8,
      backgroundColor: isDark
        ? 'rgba(213, 232, 220, 0.16)'
        : 'rgba(23, 60, 48, 0.14)',
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    xpFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: radius.full,
    },
    rewardsMetaRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    metaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md,
      paddingVertical: 4,
      borderRadius: radius.full,
    },
    metaChipText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.primary,
    },
    shortcutButtons: {
      gap: spacing.sm,
    },
    rewardsButton: {
      minHeight: 44,
      paddingVertical: spacing.sm,
    },
    insightsButton: {
      minHeight: 44,
      paddingVertical: spacing.sm,
      backgroundColor: colors.surface,
    },
    sectionCard: {
      gap: spacing.md,
      marginBottom: spacing.lg,
    },
    sectionHeader: {
      gap: 2,
    },
    sectionTitle: {
      ...typography.subheading,
      color: colors.textPrimary,
    },
    sectionSubtitle: {
      ...typography.caption,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    themeOptionsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    themeOption: {
      flex: 1,
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    themeOptionActive: {
      borderColor: colors.primary,
      backgroundColor: colors.accentSoft,
    },
    themeOptionText: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    themeOptionTextActive: {
      color: colors.onAccentSoft,
      fontWeight: '700',
    },
    pressed: {
      opacity: 0.85,
    },
    preferenceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      minHeight: 44,
    },
    preferenceInfo: {
      flex: 1,
      gap: 2,
    },
    preferenceTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    preferenceTitle: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    preferenceSubtitle: {
      ...typography.caption,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    reminderTimeSection: {
      gap: spacing.xs,
    },
    reminderTimeLabel: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    reminderPresetsRow: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    reminderTimePill: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    reminderTimePillActive: {
      borderColor: colors.primary,
      backgroundColor: colors.accentSoft,
    },
    reminderTimePillText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    reminderTimePillTextActive: {
      color: colors.onAccentSoft,
      fontWeight: '700',
    },
    preferenceDivider: {
      height: 1,
      backgroundColor: colors.border,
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
    logoutCard: {
      gap: spacing.md,
      marginBottom: spacing.xl,
    },
  });
}
