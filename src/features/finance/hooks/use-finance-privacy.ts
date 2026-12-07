import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const FINANCE_PRIVACY_KEY = '@growly:finance_hide_nominal';

let cachedHideNominal = false;
let hasLoadedCache = false;
const listeners = new Set<(value: boolean) => void>();

function broadcastPrivacy(nextValue: boolean) {
  cachedHideNominal = nextValue;
  for (const listener of listeners) {
    listener(nextValue);
  }
}

async function readStoredPrivacy(): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        return window.localStorage.getItem(FINANCE_PRIVACY_KEY);
      } catch {
        return null;
      }
    }
    return null;
  }
  return AsyncStorage.getItem(FINANCE_PRIVACY_KEY);
}

async function writeStoredPrivacy(value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(FINANCE_PRIVACY_KEY, value);
      } catch {
        // Ignore storage write errors in restricted browser modes
      }
    }
    return;
  }
  await AsyncStorage.setItem(FINANCE_PRIVACY_KEY, value);
}

/**
 * Persists and synchronizes the user's hideNominal preference via AsyncStorage / localStorage
 * across Finance and Dashboard screens.
 */
export function useFinancePrivacy() {
  const [hideNominal, setHideNominal] = useState<boolean>(cachedHideNominal);

  useEffect(() => {
    listeners.add(setHideNominal);

    if (!hasLoadedCache) {
      readStoredPrivacy()
        .then((stored) => {
          hasLoadedCache = true;
          const next = stored === 'true';
          if (next !== cachedHideNominal) {
            broadcastPrivacy(next);
          }
        })
        .catch(() => {
          hasLoadedCache = true;
        });
    }

    return () => {
      listeners.delete(setHideNominal);
    };
  }, []);

  const togglePrivacy = useCallback(() => {
    const nextValue = !cachedHideNominal;
    broadcastPrivacy(nextValue);
    void writeStoredPrivacy(String(nextValue));
  }, []);

  return {
    hideNominal,
    togglePrivacy,
  };
}
