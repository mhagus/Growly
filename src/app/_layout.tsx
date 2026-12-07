import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Sprout } from 'lucide-react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LoadingState, ScreenContainer } from '@/components/ui';
import { AuthProvider, useAuth } from '@/features/auth';
import { CelebrationProvider } from '@/features/celebration';
import { GamificationToastProvider } from '@/features/gamification';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';
import { radius, spacing, typography } from '@/theme/tokens';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { session, isLoading } = useAuth();
  const { colors, isDark } = useTheme();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      void SplashScreen.hideAsync();
    }
  }, [isLoading]);

  useEffect(() => {
    if (isLoading) {
      return;
    }

    const inAuthGroup = segments[0] === '(auth)';

    if (!session && !inAuthGroup) {
      router.replace('/(auth)/welcome');
    } else if (session && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isLoading, router, segments, session]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {isLoading ? (
        <ScreenContainer edges={['top', 'bottom', 'left', 'right']}>
          <View style={styles.loadingWrapper}>
            <View
              style={[
                styles.brandBadge,
                { backgroundColor: colors.accentSoft },
              ]}
            >
              <Sprout size={36} color={colors.primary} />
            </View>
            <Text style={[styles.brandTitle, { color: colors.primary }]}>
              Growly
            </Text>
            <LoadingState message="Menyiapkan ruang tumbuhmu..." />
          </View>
        </ScreenContainer>
      ) : (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="habits/form" options={{ headerShown: false }} />
          <Stack.Screen name="habits/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="goals/form" options={{ headerShown: false }} />
          <Stack.Screen name="goals/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="finance/transaction-form" options={{ headerShown: false }} />
          <Stack.Screen name="finance/budget-form" options={{ headerShown: false }} />
          <Stack.Screen name="finance/savings-form" options={{ headerShown: false }} />
          <Stack.Screen name="rewards/index" options={{ headerShown: false }} />
          <Stack.Screen name="insights/index" options={{ headerShown: false }} />
          <Stack.Screen name="celebration/index" options={{ headerShown: false }} />
          <Stack.Screen name="celebration/preview" options={{ headerShown: false }} />
        </Stack>
      )}
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <GamificationToastProvider>
            <CelebrationProvider>
              <RootNavigator />
            </CelebrationProvider>
          </GamificationToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBadge: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  brandTitle: {
    ...typography.title,
    marginBottom: spacing.sm,
  },
});
