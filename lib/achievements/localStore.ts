import AsyncStorage from '@react-native-async-storage/async-storage';

import { ACHIEVEMENTS, type AchievementKey } from '@/lib/achievements/definitions';

/**
 * 로컬 업적 상태 저장소.
 * - 게임은 이 로컬 상태만으로도 완전 동작한다.
 * - 원격 동기화(Play Games)는 다음 단계에서 별도 연결한다.
 */
export const ACHIEVEMENTS_STORAGE_KEY = 'achievements:v1';

export interface AchievementState {
  unlocked: Record<string, boolean>;
  progress: Record<string, number>;
  lastUnlockedAt?: Record<string, string>;
}

const DEFAULT_STATE: AchievementState = {
  unlocked: {},
  progress: {},
  lastUnlockedAt: {},
};

async function readState(): Promise<AchievementState> {
  try {
    const raw = await AsyncStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AchievementState>;
    return {
      unlocked: parsed.unlocked ?? {},
      progress: parsed.progress ?? {},
      lastUnlockedAt: parsed.lastUnlockedAt ?? {},
    };
  } catch {
    return DEFAULT_STATE;
  }
}

async function writeState(next: AchievementState): Promise<void> {
  await AsyncStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(next));
}

export async function getAchievementState(): Promise<AchievementState> {
  return readState();
}

export async function isUnlocked(key: AchievementKey): Promise<boolean> {
  const state = await readState();
  return Boolean(state.unlocked[key]);
}

export async function getProgress(key: AchievementKey): Promise<number> {
  const state = await readState();
  return state.progress[key] ?? 0;
}

export async function unlock(key: AchievementKey): Promise<boolean> {
  const state = await readState();
  if (state.unlocked[key]) return false;

  const next: AchievementState = {
    ...state,
    unlocked: {
      ...state.unlocked,
      [key]: true,
    },
    lastUnlockedAt: {
      ...(state.lastUnlockedAt ?? {}),
      [key]: new Date().toISOString(),
    },
  };

  await writeState(next);
  return true;
}

export async function increment(
  key: AchievementKey,
  steps = 1
): Promise<{ progressed: boolean; unlockedNow: boolean; progress: number }> {
  const definition = ACHIEVEMENTS[key];

  if (definition.type !== 'incremental') {
    const unlockedNow = await unlock(key);
    return {
      progressed: unlockedNow,
      unlockedNow,
      progress: unlockedNow ? 1 : 0,
    };
  }

  const safeSteps = Math.max(0, steps);
  const state = await readState();
  const prev = state.progress[key] ?? 0;
  const max = definition.maxSteps ?? prev;
  const nextProgress = Math.min(max, prev + safeSteps);
  const progressed = nextProgress !== prev;

  const next: AchievementState = {
    ...state,
    progress: {
      ...state.progress,
      [key]: nextProgress,
    },
  };

  let unlockedNow = false;
  if (nextProgress >= max && !state.unlocked[key]) {
    unlockedNow = true;
    next.unlocked = {
      ...next.unlocked,
      [key]: true,
    };
    next.lastUnlockedAt = {
      ...(next.lastUnlockedAt ?? {}),
      [key]: new Date().toISOString(),
    };
  }

  await writeState(next);
  return { progressed, unlockedNow, progress: nextProgress };
}

export async function resetAchievementsForDev(): Promise<void> {
  // DEV 전용 유틸. 실서비스 빌드에서는 호출돼도 아무 동작을 하지 않는다.
  if (!__DEV__) return;
  await AsyncStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(DEFAULT_STATE));
}