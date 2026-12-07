import { type ComponentRef, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AlertCircle,
  ArrowLeft,
  Download,
  Share2,
  Sparkles,
} from 'lucide-react-native';

import {
  Button,
  Card,
  EmptyState,
  Input,
  ScreenContainer,
  SuccessBanner,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import {
  captureCardToUri,
  CELEBRATION_TEMPLATES,
  CelebrationCardCanvas,
  mapCelebrationError,
  parseCelebrationPayload,
  REFLECTION_PRESETS,
  saveCardToGallery,
  shareCardImage,
  type CelebrationCardOptions,
  type CelebrationTemplateId,
  type FinancialPrivacyMode,
} from '@/features/celebration';
import { useFinancePrivacy } from '@/features/finance';
import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';

const PRIVACY_OPTIONS: readonly {
  id: FinancialPrivacyMode;
  label: string;
}[] = [
  { id: 'percentage_only', label: 'Persentase Saja' },
  { id: 'hidden', label: 'Sembunyikan Angka' },
  { id: 'show_amount', label: 'Tampilkan Nominal' },
] as const;

export default function CelebrationPreviewScreen() {
  const router = useRouter();
  const { payload: rawPayload } = useLocalSearchParams<{ payload?: string }>();
  const { user, profile } = useAuth();
  const { hideNominal } = useFinancePrivacy();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const cardRef = useRef<ComponentRef<typeof View> | null>(null);

  const parsedPayload = useMemo(
    () => parseCelebrationPayload(rawPayload),
    [rawPayload],
  );

  const defaultUserName =
    profile?.full_name?.trim() ||
    (typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : '');

  const [templateId, setTemplateId] =
    useState<CelebrationTemplateId>('minimal');
  const [showUserName, setShowUserName] = useState(Boolean(defaultUserName));
  const [draftUserName, setDraftUserName] = useState<string | null>(null);
  const [showDate, setShowDate] = useState(true);
  const [reflectionNote, setReflectionNote] = useState<string>(
    REFLECTION_PRESETS[0],
  );
  const [financialPrivacyMode, setFinancialPrivacyMode] =
    useState<FinancialPrivacyMode>(() =>
      hideNominal ? 'hidden' : 'percentage_only',
    );

  const [isSharing, setIsSharing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [offerShareFallback, setOfferShareFallback] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const cardOptions: CelebrationCardOptions = {
    templateId,
    showUserName,
    customUserName: draftUserName ?? defaultUserName,
    showDate,
    reflectionNote,
    financialPrivacyMode,
  };

  const handleShare = async () => {
    if (isSharing || isSaving) {
      return;
    }

    setActionError(null);
    setOfferShareFallback(false);
    setSuccessMessage(null);
    setIsSharing(true);

    try {
      const uri = await captureCardToUri(cardRef);
      await shareCardImage(uri);
      setSuccessMessage('Menu berbagi siap! Bagikan pencapaianmu.');
    } catch (err: unknown) {
      setActionError(mapCelebrationError(err));
    } finally {
      setIsSharing(false);
    }
  };

  const handleSaveToGallery = async () => {
    if (isSharing || isSaving) {
      return;
    }

    setActionError(null);
    setOfferShareFallback(false);
    setSuccessMessage(null);
    setIsSaving(true);

    try {
      const uri = await captureCardToUri(cardRef);
      const result = await saveCardToGallery(uri);
      if (result.saved) {
        setSuccessMessage(result.message);
      } else {
        setActionError(result.message);
        setOfferShareFallback(result.permissionRestricted);
      }
    } catch (err: unknown) {
      setActionError(mapCelebrationError(err));
    } finally {
      setIsSaving(false);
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

        <Text style={styles.headerTitle}>Preview Kartu</Text>

        <View style={styles.headerSpacer} />
      </View>

      {!parsedPayload ? (
        <Card style={styles.stateCard}>
          <EmptyState
            icon={<Sparkles size={32} color={colors.primary} />}
            title="Data kartu tidak ditemukan"
            description="Pilih pencapaian dari galeri Celebration Cards untuk melihat dan membagikan kartumu."
            actionLabel="Buka Galeri Kartu"
            onAction={() => router.replace('/celebration')}
          />
        </Card>
      ) : (
        <View style={styles.content}>
          {/* Live Card Canvas */}
          <View style={styles.canvasWrapper}>
            <CelebrationCardCanvas
              ref={cardRef}
              payload={parsedPayload}
              options={cardOptions}
            />
          </View>

          {actionError ? (
            <Card style={styles.errorCard}>
              <View style={styles.errorRow} accessibilityRole="alert">
                <AlertCircle size={18} color={colors.danger} />
                <Text style={styles.errorText}>{actionError}</Text>
              </View>
              {offerShareFallback ? (
                <Button
                  title="Bagikan untuk Simpan"
                  variant="outline"
                  onPress={() => void handleShare()}
                  leftIcon={<Share2 size={16} color={colors.primary} />}
                  style={styles.fallbackButton}
                />
              ) : null}
            </Card>
          ) : null}

          {successMessage ? <SuccessBanner message={successMessage} /> : null}

          {/* Primary Export Actions */}
          <View style={styles.actionsBlock}>
            <Button
              title="Bagikan Kartu"
              variant="primary"
              loading={isSharing}
              disabled={isSharing || isSaving}
              onPress={() => void handleShare()}
              leftIcon={<Share2 size={18} color={colors.onPrimary} />}
            />
            <Button
              title="Simpan ke Galeri"
              variant="secondary"
              loading={isSaving}
              disabled={isSharing || isSaving}
              onPress={() => void handleSaveToGallery()}
              leftIcon={<Download size={18} color={colors.onAccentSoft} />}
            />
          </View>

          {/* Panel Kustomisasi Kartu */}
          <Card style={styles.controlsCard}>
            <Text style={styles.controlsHeading}>Sesuaikan Kartu</Text>

            {/* 1. Template Picker */}
            <View style={styles.controlSection}>
              <Text style={styles.controlLabel}>Template</Text>
              <View style={styles.pillsRow}>
                {CELEBRATION_TEMPLATES.map((tpl) => {
                  const selected = templateId === tpl.id;
                  return (
                    <Pressable
                      key={tpl.id}
                      onPress={() => setTemplateId(tpl.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[
                        styles.optionPill,
                        selected && styles.optionPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionPillText,
                          selected && styles.optionPillTextActive,
                        ]}
                      >
                        {tpl.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 2. Financial Privacy (only for financial_achievement) */}
            {parsedPayload.type === 'financial_achievement' ? (
              <View style={styles.controlSection}>
                <Text style={styles.controlLabel}>Privasi Nominal</Text>
                <View style={styles.privacyWrap}>
                  {PRIVACY_OPTIONS.map((opt) => {
                    const selected = financialPrivacyMode === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => setFinancialPrivacyMode(opt.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        style={[
                          styles.privacyPill,
                          selected && styles.optionPillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.optionPillText,
                            selected && styles.optionPillTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* 3. Name & Date Toggles */}
            <View style={styles.togglesList}>
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Tampilkan Nama</Text>
                <Switch
                  value={showUserName}
                  onValueChange={setShowUserName}
                  trackColor={{ false: colors.border, true: colors.accentSoft }}
                  thumbColor={showUserName ? colors.primary : colors.surfaceElevated}
                />
              </View>

              {showUserName ? (
                <Input
                  placeholder="Nama tampilan di kartu"
                  value={draftUserName ?? defaultUserName}
                  onChangeText={setDraftUserName}
                  maxLength={32}
                />
              ) : null}

              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Tampilkan Tanggal</Text>
                <Switch
                  value={showDate}
                  onValueChange={setShowDate}
                  trackColor={{ false: colors.border, true: colors.accentSoft }}
                  thumbColor={showDate ? colors.primary : colors.surfaceElevated}
                />
              </View>
            </View>

            {/* 4. Reflection Note */}
            <View style={styles.controlSection}>
              <Text style={styles.controlLabel}>Catatan Singkat (Maks. 60 karakter)</Text>
              <View style={styles.presetsColumn}>
                {REFLECTION_PRESETS.map((preset) => {
                  const selected = reflectionNote.trim() === preset;
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => setReflectionNote(preset)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[
                        styles.presetButton,
                        selected && styles.presetButtonActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetButtonText,
                          selected && styles.presetButtonTextActive,
                        ]}
                      >
                        {preset}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Input
                placeholder="Atau tulis pesan singkatmu sendiri..."
                value={reflectionNote}
                onChangeText={setReflectionNote}
                maxLength={60}
              />
            </View>
          </Card>
        </View>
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
    canvasWrapper: {
      alignItems: 'center',
    },
    errorCard: {
      backgroundColor: isDark ? 'rgba(224, 108, 96, 0.16)' : '#FDECEC',
      borderColor: isDark
        ? 'rgba(224, 108, 96, 0.35)'
        : 'rgba(231, 76, 60, 0.25)',
      gap: spacing.sm,
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    errorText: {
      flex: 1,
      ...typography.body,
      color: colors.danger,
    },
    fallbackButton: {
      minHeight: 44,
    },
    actionsBlock: {
      gap: spacing.sm,
    },
    controlsCard: {
      gap: spacing.lg,
    },
    controlsHeading: {
      ...typography.heading,
      color: colors.primary,
    },
    controlSection: {
      gap: spacing.sm,
    },
    controlLabel: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    pillsRow: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    optionPill: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xs,
    },
    optionPillActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    optionPillText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textSecondary,
      textAlign: 'center',
    },
    optionPillTextActive: {
      color: colors.onPrimary,
    },
    privacyWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    privacyPill: {
      minHeight: 44,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    togglesList: {
      gap: spacing.sm,
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 44,
    },
    toggleLabel: {
      ...typography.body,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    presetsColumn: {
      gap: spacing.xs,
    },
    presetButton: {
      minHeight: 44,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      justifyContent: 'center',
    },
    presetButtonActive: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.primary,
    },
    presetButtonText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    presetButtonTextActive: {
      color: colors.onAccentSoft,
      fontWeight: '600',
    },
  });
}
