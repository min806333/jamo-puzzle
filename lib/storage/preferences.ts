import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AppPreferences, BadgeState } from '@/types/puzzle';

const PREF_KEY = 'jamo.appPreferences';
const BADGE_KEY = 'jamo.badges';
const DEV_UNLOCK_ALL_CATEGORIES_KEY = 'dev:unlockAllCategories';

const DEFAULT_PREFS: AppPreferences = {
  themeMode: 'light',
  largeText: false,
  hapticsEnabled: true,
  notificationsEnabled: false,
  notificationTime: '21:00',
  removeAds: false,
};

const DEFAULT_BADGES: BadgeState = {
  badges: {
    streak7: false,
    streak14: false,
    streak30: false,
  },
  stampDays: [],
};

export async function loadPreferences(): Promise<AppPreferences> {
  const raw = await AsyncStorage.getItem(PREF_KEY);
  if (!raw) return DEFAULT_PREFS;

  try {
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return {
      themeMode: parsed.themeMode === 'dark' ? 'dark' : 'light',
      largeText: !!parsed.largeText,
      hapticsEnabled: parsed.hapticsEnabled ?? true,
      notificationsEnabled: !!parsed.notificationsEnabled,
      notificationTime:
        typeof parsed.notificationTime === 'string' && /^\d{2}:\d{2}$/.test(parsed.notificationTime)
          ? parsed.notificationTime
          : '21:00',
      removeAds: !!parsed.removeAds,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function savePreferences(prefs: AppPreferences): Promise<void> {
  await AsyncStorage.setItem(PREF_KEY, JSON.stringify(prefs));
}

export async function loadBadgeState(): Promise<BadgeState> {
  const raw = await AsyncStorage.getItem(BADGE_KEY);
  if (!raw) return DEFAULT_BADGES;

  try {
    const parsed = JSON.parse(raw) as Partial<BadgeState>;
    return {
      badges: {
        streak7: !!parsed.badges?.streak7,
        streak14: !!parsed.badges?.streak14,
        streak30: !!parsed.badges?.streak30,
      },
      stampDays: Array.isArray(parsed.stampDays) ? parsed.stampDays : [],
    };
  } catch {
    return DEFAULT_BADGES;
  }
}

export async function saveBadgeState(state: BadgeState): Promise<void> {
  await AsyncStorage.setItem(BADGE_KEY, JSON.stringify(state));
}

export async function loadDevUnlockAllCategories(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(DEV_UNLOCK_ALL_CATEGORIES_KEY);
  if (raw == null) return __DEV__;
  return raw === '1';
}

export async function saveDevUnlockAllCategories(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(DEV_UNLOCK_ALL_CATEGORIES_KEY, enabled ? '1' : '0');
}
