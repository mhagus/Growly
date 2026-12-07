import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CELEBRATED_KEYS_STORAGE_KEY = '@growly:celebrated_keys';
const MAX_STORED_KEYS = 500;

function canUseStorage(): boolean {
  if (Platform.OS !== 'web') {
    return true;
  }
  return typeof window !== 'undefined' && Boolean(window.localStorage);
}

export async function getCelebratedKeys(): Promise<string[]> {
  if (!canUseStorage()) {
    return [];
  }

  try {
    const raw =
      Platform.OS === 'web'
        ? window.localStorage.getItem(CELEBRATED_KEYS_STORAGE_KEY)
        : await AsyncStorage.getItem(CELEBRATED_KEYS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

export async function hasCelebrated(celebrationKey: string): Promise<boolean> {
  const keys = await getCelebratedKeys();
  return keys.includes(celebrationKey);
}

export async function markCelebrated(celebrationKey: string): Promise<void> {
  if (!canUseStorage()) {
    return;
  }

  try {
    const existing = await getCelebratedKeys();
    if (existing.includes(celebrationKey)) {
      return;
    }
    const next = [celebrationKey, ...existing].slice(0, MAX_STORED_KEYS);
    const serialized = JSON.stringify(next);

    if (Platform.OS === 'web') {
      window.localStorage.setItem(CELEBRATED_KEYS_STORAGE_KEY, serialized);
      return;
    }
    await AsyncStorage.setItem(CELEBRATED_KEYS_STORAGE_KEY, serialized);
  } catch {
    // Non-blocking: ignore storage write errors
  }
}
