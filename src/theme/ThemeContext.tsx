import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  darkColors,
  lightColors,
  type ThemeColors,
  type ThemeMode,
} from './tokens';

const THEME_STORAGE_KEY = '@growly:theme_mode';

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  setThemeMode: (nextMode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

async function readStoredThemeMode(): Promise<ThemeMode | null> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        return stored === 'dark' || stored === 'light' ? stored : null;
      } catch {
        return null;
      }
    }
    return null;
  }

  try {
    const stored = await AsyncStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'dark' || stored === 'light' ? stored : null;
  } catch {
    return null;
  }
}

async function writeStoredThemeMode(nextMode: ThemeMode): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextMode);
      } catch {
        // Ignore storage write errors in private browser contexts
      }
    }
    return;
  }

  try {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode);
  } catch {
    // Ignore storage write errors
  }
}

export interface ThemeProviderProps {
  children: ReactNode;
}

/**
 * Provides reactive Light/Dark theme state persisted across native AsyncStorage
 * and browser localStorage (with SSR guard).
 */
export function ThemeProvider({ children }: ThemeProviderProps) {
  const [mode, setMode] = useState<ThemeMode>('light');

  useEffect(() => {
    let cancelled = false;
    readStoredThemeMode()
      .then((stored) => {
        if (!cancelled && stored) {
          setMode(stored);
        }
      })
      .catch(() => {
        // Fallback to default light mode
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const palette = mode === 'dark' ? darkColors : lightColors;

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.backgroundColor = palette.background;
      document.body.style.backgroundColor = palette.background;
      document.documentElement.style.colorScheme = mode;
    }
  }, [mode, palette.background]);

  const setThemeMode = useCallback((nextMode: ThemeMode) => {
    setMode(nextMode);
    void writeStoredThemeMode(nextMode);
  }, []);

  const toggleTheme = useCallback(() => {
    setMode((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      void writeStoredThemeMode(next);
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark: mode === 'dark',
      colors: palette,
      setThemeMode,
      toggleTheme,
    }),
    [mode, palette, setThemeMode, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

/**
 * Access current Growly theme (`mode`, `isDark`, `colors`, `setThemeMode`, `toggleTheme`).
 */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
