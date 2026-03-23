import AsyncStorage from '@react-native-async-storage/async-storage';

export interface DailyStreakState {
  currentStreak: number;
  bestStreak: number;
  lastSolvedDate: string | null; // YYYY-MM-DD
}

export interface DailyStreakUpdateResult {
  state: DailyStreakState;
  changed: boolean;
  isBestUpdated: boolean;
}

const STORAGE_KEY = 'jamo.dailyStreakState';

const DEFAULT_STREAK_STATE: DailyStreakState = {
  currentStreak: 0,
  bestStreak: 0,
  lastSolvedDate: null,
};

function toIsoLocalDate(date = new Date()): string {
  const year = date.getFullYear().toString().padStart(4, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeState(raw: unknown): DailyStreakState {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_STREAK_STATE;
  const value = raw as Partial<DailyStreakState>;
  return {
    currentStreak: typeof value.currentStreak === 'number' && value.currentStreak >= 0 ? Math.floor(value.currentStreak) : 0,
    bestStreak: typeof value.bestStreak === 'number' && value.bestStreak >= 0 ? Math.floor(value.bestStreak) : 0,
    lastSolvedDate: typeof value.lastSolvedDate === 'string' ? value.lastSolvedDate : null,
  };
}

function dayDiff(fromIso: string, toIso: string): number {
  const from = new Date(`${fromIso}T00:00:00`);
  const to = new Date(`${toIso}T00:00:00`);
  const diff = to.getTime() - from.getTime();
  return Math.round(diff / (24 * 60 * 60 * 1000));
}

export async function getDailyStreakState(): Promise<DailyStreakState> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return DEFAULT_STREAK_STATE;
  try {
    return normalizeState(JSON.parse(raw));
  } catch {
    return DEFAULT_STREAK_STATE;
  }
}

export async function updateStreakOnDailySuccess(todayIso = toIsoLocalDate()): Promise<DailyStreakUpdateResult> {
  const prev = await getDailyStreakState();

  if (prev.lastSolvedDate === todayIso) {
    return {
      state: prev,
      changed: false,
      isBestUpdated: false,
    };
  }

  const isConsecutive = prev.lastSolvedDate ? dayDiff(prev.lastSolvedDate, todayIso) === 1 : false;
  const nextCurrent = isConsecutive ? prev.currentStreak + 1 : 1;
  const nextBest = Math.max(prev.bestStreak, nextCurrent);

  const next: DailyStreakState = {
    currentStreak: nextCurrent,
    bestStreak: nextBest,
    lastSolvedDate: todayIso,
  };

  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));

  return {
    state: next,
    changed: true,
    isBestUpdated: nextBest > prev.bestStreak,
  };
}

