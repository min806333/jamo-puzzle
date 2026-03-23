import { NativeModules, Platform } from 'react-native';

type SignInResult = { authenticated: boolean };

type PlayGamesNativeModule = {
  signIn: () => Promise<SignInResult>;
  unlock: (achievementId: string) => Promise<void>;
  increment: (achievementId: string, steps: number) => Promise<void>;
  showAchievementsUI: () => Promise<void>;
};

const nativeModule: PlayGamesNativeModule | null =
  Platform.OS === 'android' ? ((NativeModules.PlayGamesModule as PlayGamesNativeModule | undefined) ?? null) : null;

let authAttempted = false;
let cachedAuthenticated = false;
let inflightSignIn: Promise<SignInResult> | null = null;

/**
 * PGS JS 래퍼.
 * - Android에서만 동작한다.
 * - signIn 결과를 메모해 반복 호출 부하를 줄인다.
 * - 실패는 조용히 무시하고 게임 흐름을 방해하지 않는다.
 */
export function isSupported(): boolean {
  return Platform.OS === 'android' && !!nativeModule;
}

export async function signIn(): Promise<SignInResult> {
  if (!isSupported() || !nativeModule) return { authenticated: false };
  if (authAttempted) return { authenticated: cachedAuthenticated };
  if (inflightSignIn) return inflightSignIn;

  inflightSignIn = (async () => {
    try {
      const result = await nativeModule.signIn();
      cachedAuthenticated = !!result?.authenticated;
      authAttempted = true;
      return { authenticated: cachedAuthenticated };
    } catch {
      cachedAuthenticated = false;
      authAttempted = true;
      return { authenticated: false };
    } finally {
      inflightSignIn = null;
    }
  })();

  return inflightSignIn;
}

export async function unlock(achievementId: string): Promise<void> {
  if (!isSupported() || !nativeModule || !achievementId) return;
  try {
    await nativeModule.unlock(achievementId);
  } catch {
    // no-op: 로컬 우선 정책
  }
}

export async function increment(achievementId: string, steps: number): Promise<void> {
  if (!isSupported() || !nativeModule || !achievementId) return;
  if (steps <= 0) return;
  try {
    await nativeModule.increment(achievementId, steps);
  } catch {
    // no-op: 로컬 우선 정책
  }
}

export async function showAchievementsUI(): Promise<void> {
  if (!isSupported() || !nativeModule) return;
  try {
    await nativeModule.showAchievementsUI();
  } catch {
    // no-op
  }
}
