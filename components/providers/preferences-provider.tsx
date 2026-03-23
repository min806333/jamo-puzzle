import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { loadPreferences, savePreferences } from '@/lib/storage/preferences';
import type { AppPreferences } from '@/types/puzzle';

interface PreferencesContextValue {
  ready: boolean;
  prefs: AppPreferences;
  setThemeMode: (mode: AppPreferences['themeMode']) => void;
  setLargeText: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setNotificationTime: (time: string) => void;
  setRemoveAds: (enabled: boolean) => void;
}

const DEFAULT_PREFS: AppPreferences = {
  themeMode: 'light',
  largeText: false,
  hapticsEnabled: true,
  notificationsEnabled: false,
  notificationTime: '21:00',
  removeAds: false,
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [prefs, setPrefs] = useState<AppPreferences>(DEFAULT_PREFS);

  useEffect(() => {
    const load = async () => {
      const saved = await loadPreferences();
      setPrefs(saved);
      setReady(true);
    };

    void load();
  }, []);

  const patch = (next: Partial<AppPreferences>) => {
    setPrefs((prev) => {
      const merged = { ...prev, ...next };
      void savePreferences(merged);
      return merged;
    });
  };

  const value = useMemo<PreferencesContextValue>(
    () => ({
      ready,
      prefs,
      setThemeMode: (mode) => patch({ themeMode: mode }),
      setLargeText: (enabled) => patch({ largeText: enabled }),
      setHapticsEnabled: (enabled) => patch({ hapticsEnabled: enabled }),
      setNotificationsEnabled: (enabled) => patch({ notificationsEnabled: enabled }),
      setNotificationTime: (time) => patch({ notificationTime: time }),
      setRemoveAds: (enabled) => patch({ removeAds: enabled }),
    }),
    [ready, prefs]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }

  return ctx;
}
