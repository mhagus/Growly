import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';

import {
  DEFAULT_REMINDER_PREFERENCES,
  type ReminderActionResult,
  type ReminderPreferences,
} from './types';

const REMINDER_STORAGE_KEY = '@growly:daily_reminder_prefs';
const ANDROID_CHANNEL_ID = 'growly-daily-reminder';

if (Platform.OS !== 'web') {
  try {
    setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Non-blocking: ignore notification handler setup errors in unsupported environments
  }
}

export function formatReminderTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

async function readStorageItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    }
    return null;
  }

  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

async function writeStorageItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Ignore storage errors in restricted browser modes
      }
    }
    return;
  }

  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

export async function getReminderPreferences(): Promise<ReminderPreferences> {
  const raw = await readStorageItem(REMINDER_STORAGE_KEY);
  if (!raw) {
    return DEFAULT_REMINDER_PREFERENCES;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_REMINDER_PREFERENCES;
    }

    const record = parsed as Record<string, unknown>;
    const enabled = typeof record.enabled === 'boolean' ? record.enabled : false;
    const hour =
      typeof record.hour === 'number' &&
      Number.isInteger(record.hour) &&
      record.hour >= 0 &&
      record.hour <= 23
        ? record.hour
        : DEFAULT_REMINDER_PREFERENCES.hour;
    const minute =
      typeof record.minute === 'number' &&
      Number.isInteger(record.minute) &&
      record.minute >= 0 &&
      record.minute <= 59
        ? record.minute
        : DEFAULT_REMINDER_PREFERENCES.minute;
    const notificationId =
      typeof record.notificationId === 'string' ? record.notificationId : null;

    return { enabled, hour, minute, notificationId };
  } catch {
    return DEFAULT_REMINDER_PREFERENCES;
  }
}

async function saveReminderPreferences(
  prefs: ReminderPreferences,
): Promise<void> {
  await writeStorageItem(REMINDER_STORAGE_KEY, JSON.stringify(prefs));
}

async function cancelExistingReminder(notificationId: string | null): Promise<void> {
  if (Platform.OS === 'web' || !notificationId) {
    return;
  }
  try {
    await cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Ignore if already cancelled or expired
  }
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  try {
    await setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'Reminder Harian Growly',
      importance: AndroidImportance.DEFAULT,
    });
  } catch {
    // Ignore channel setup failure
  }
}

/**
 * Enables daily local reminder notifications safely without remote push tokens.
 */
export async function enableDailyReminder(
  hour: number,
  minute: number,
): Promise<ReminderActionResult> {
  const current = await getReminderPreferences();

  if (Platform.OS === 'web') {
    const nextPrefs: ReminderPreferences = {
      enabled: true,
      hour,
      minute,
      notificationId: null,
    };
    await saveReminderPreferences(nextPrefs);
    return {
      preferences: nextPrefs,
      permissionDenied: false,
      message: `Preferensi reminder pukul ${formatReminderTime(hour, minute)} tersimpan. Notifikasi lokal berjalan otomatis di aplikasi mobile Expo Go.`,
    };
  }

  try {
    const existingPermission = await getPermissionsAsync();
    let finalStatus = existingPermission.status;

    if (finalStatus !== 'granted') {
      const requested = await requestPermissionsAsync();
      finalStatus = requested.status;
    }

    if (finalStatus !== 'granted') {
      const disabledPrefs: ReminderPreferences = {
        ...current,
        enabled: false,
        hour,
        minute,
        notificationId: null,
      };
      await saveReminderPreferences(disabledPrefs);
      return {
        preferences: disabledPrefs,
        permissionDenied: true,
        message:
          'Izin notifikasi belum diberikan. Aktifkan izin notifikasi di pengaturan perangkat untuk menggunakan reminder harian.',
      };
    }

    await cancelExistingReminder(current.notificationId);
    await ensureAndroidChannel();

    const notificationId = await scheduleNotificationAsync({
      content: {
        title: 'Waktunya bertumbuh dengan Growly',
        body: 'Luangkan 1 menit untuk check-in habit dan catat progresmu hari ini.',
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : {}),
      },
    });

    const nextPrefs: ReminderPreferences = {
      enabled: true,
      hour,
      minute,
      notificationId,
    };
    await saveReminderPreferences(nextPrefs);

    return {
      preferences: nextPrefs,
      permissionDenied: false,
      message: `Reminder harian aktif setiap pukul ${formatReminderTime(hour, minute)}.`,
    };
  } catch {
    const fallbackPrefs: ReminderPreferences = {
      ...current,
      enabled: false,
      hour,
      minute,
      notificationId: null,
    };
    await saveReminderPreferences(fallbackPrefs);
    return {
      preferences: fallbackPrefs,
      permissionDenied: false,
      message:
        'Gagal menjadwalkan notifikasi lokal di perangkat ini. Silakan coba lagi nanti.',
    };
  }
}

export async function disableDailyReminder(): Promise<ReminderActionResult> {
  const current = await getReminderPreferences();
  await cancelExistingReminder(current.notificationId);

  const nextPrefs: ReminderPreferences = {
    ...current,
    enabled: false,
    notificationId: null,
  };
  await saveReminderPreferences(nextPrefs);

  return {
    preferences: nextPrefs,
    permissionDenied: false,
    message: 'Reminder harian dinonaktifkan.',
  };
}

export async function updateReminderTime(
  hour: number,
  minute: number,
): Promise<ReminderActionResult> {
  const current = await getReminderPreferences();
  if (current.enabled) {
    return enableDailyReminder(hour, minute);
  }

  const nextPrefs: ReminderPreferences = {
    ...current,
    hour,
    minute,
  };
  await saveReminderPreferences(nextPrefs);

  return {
    preferences: nextPrefs,
    permissionDenied: false,
    message: `Jam reminder diatur ke ${formatReminderTime(hour, minute)}.`,
  };
}
