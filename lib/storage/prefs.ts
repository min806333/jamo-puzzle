import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ImportedStatsPatch, KordlePrefs, KordleStats } from '@/types/prefs';

const PREFS_KEY = 'kordle.prefs';
const STATS_KEY = 'kordle.stats';

const DEFAULT_PREFS: KordlePrefs = {
  hardMode: false,
  highContrast: false,
  includeLink: false,
  includeStreak: false,
  stealthMode: false,
  onboardingSeen: false,
  reviewAsked: false,
  reviewNeverAskAgain: false,
  firstSolveNotifPrompted: false,
};

const DEFAULT_STATS: KordleStats = {
  totalPlayed: 0,
  totalSolved: 0,
  currentStreak: 0,
  maxStreak: 0,
  perCategory: {},
};

export async function loadKordlePrefs(): Promise<KordlePrefs> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<KordlePrefs>;
    return {
      hardMode: !!parsed.hardMode,
      highContrast: !!parsed.highContrast,
      includeLink: !!parsed.includeLink,
      includeStreak: !!parsed.includeStreak,
      stealthMode: !!parsed.stealthMode,
      onboardingSeen: !!parsed.onboardingSeen,
      reviewAsked: !!parsed.reviewAsked,
      reviewNeverAskAgain: !!parsed.reviewNeverAskAgain,
      firstSolveNotifPrompted: !!parsed.firstSolveNotifPrompted,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function saveKordlePrefs(next: KordlePrefs): Promise<void> {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next));
}

export async function patchKordlePrefs(patch: Partial<KordlePrefs>): Promise<KordlePrefs> {
  const current = await loadKordlePrefs();
  const next = { ...current, ...patch };
  await saveKordlePrefs(next);
  return next;
}

export async function loadKordleStats(): Promise<KordleStats> {
  try {
    const raw = await AsyncStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<KordleStats>;
    return {
      totalPlayed: parsed.totalPlayed ?? 0,
      totalSolved: parsed.totalSolved ?? 0,
      currentStreak: parsed.currentStreak ?? 0,
      maxStreak: parsed.maxStreak ?? 0,
      perCategory: parsed.perCategory ?? {},
    };
  } catch {
    return DEFAULT_STATS;
  }
}

export async function saveKordleStats(next: KordleStats): Promise<void> {
  await AsyncStorage.setItem(STATS_KEY, JSON.stringify(next));
}

export function serializeStatsForClipboard(stats: KordleStats): string {
  return [
    `TOTAL_PLAYED=${stats.totalPlayed}`,
    `TOTAL_SOLVED=${stats.totalSolved}`,
    `CURRENT_STREAK=${stats.currentStreak}`,
    `MAX_STREAK=${stats.maxStreak}`,
  ].join('\n');
}

export function parseImportedStats(text: string): ImportedStatsPatch {
  const patch: ImportedStatsPatch = {};

  const extract = (key: string): number | undefined => {
    const match = text.match(new RegExp(`${key}\\s*=\\s*(\\d+)`));
    return match ? Number(match[1]) : undefined;
  };

  patch.totalPlayed = extract('TOTAL_PLAYED');
  patch.totalSolved = extract('TOTAL_SOLVED');
  patch.currentStreak = extract('CURRENT_STREAK');
  patch.maxStreak = extract('MAX_STREAK');

  return patch;
}

export function applyStatsPatch(base: KordleStats, patch: ImportedStatsPatch): KordleStats {
  return {
    ...base,
    totalPlayed: patch.totalPlayed ?? base.totalPlayed,
    totalSolved: patch.totalSolved ?? base.totalSolved,
    currentStreak: patch.currentStreak ?? base.currentStreak,
    maxStreak: patch.maxStreak ?? base.maxStreak,
  };
}
