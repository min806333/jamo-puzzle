import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { APP_THEME, type AppThemeColors } from '@/constants/theme';

export type ThemeMode = 'light' | 'dark';

interface ThemeContextValue {
  ready: boolean;
  mode: ThemeMode;
  colors: AppThemeColors;
  setThemeMode: (mode: ThemeMode) => void;
  toggleThemeMode: () => void;
}

const THEME_MODE_KEY = 'theme:mode';

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<ThemeMode>('light');

  useEffect(() => {
    const load = async () => {
      try {
        const raw = await AsyncStorage.getItem(THEME_MODE_KEY);
        setMode(raw === 'dark' ? 'dark' : 'light');
      } finally {
        setReady(true);
      }
    };

    void load();
  }, []);

  const persistMode = (nextMode: ThemeMode) => {
    setMode(nextMode);
    void AsyncStorage.setItem(THEME_MODE_KEY, nextMode);
  };

  const value = useMemo<ThemeContextValue>(
    () => ({
      ready,
      mode,
      colors: APP_THEME[mode],
      setThemeMode: persistMode,
      toggleThemeMode: () => persistMode(mode === 'dark' ? 'light' : 'dark'),
    }),
    [ready, mode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used within AppThemeProvider');
  return ctx;
}

