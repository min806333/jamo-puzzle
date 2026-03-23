import AsyncStorage from '@react-native-async-storage/async-storage';

import type { RewardState, StreakBadge } from '@/types/rewards';

const REWARDS_KEY = 'jamo.rewards';

const DEFAULT_REWARDS: RewardState = {
  stamps: 0,
  badges: {
    streak3: false,
    streak7: false,
    streak14: false,
    streak30: false,
  },
};

const THRESHOLDS: Array<{ badge: StreakBadge; min: number }> = [
  { badge: 'streak3', min: 3 },
  { badge: 'streak7', min: 7 },
  { badge: 'streak14', min: 14 },
  { badge: 'streak30', min: 30 },
];

function normalize(raw?: Partial<RewardState>): RewardState {
  return {
    stamps: Math.max(0, Math.floor(raw?.stamps ?? 0)),
    badges: {
      streak3: !!raw?.badges?.streak3,
      streak7: !!raw?.badges?.streak7,
      streak14: !!raw?.badges?.streak14,
      streak30: !!raw?.badges?.streak30,
    },
  };
}

export async function loadRewards(): Promise<RewardState> {
  try {
    const raw = await AsyncStorage.getItem(REWARDS_KEY);
    if (!raw) return DEFAULT_REWARDS;
    return normalize(JSON.parse(raw) as Partial<RewardState>);
  } catch {
    return DEFAULT_REWARDS;
  }
}

export async function saveRewards(next: RewardState): Promise<void> {
  await AsyncStorage.setItem(REWARDS_KEY, JSON.stringify(normalize(next)));
}

export async function addStamp(amount = 1): Promise<RewardState> {
  const current = await loadRewards();
  const next = normalize({ ...current, stamps: current.stamps + Math.max(0, amount) });
  await saveRewards(next);
  return next;
}

export async function unlockStreakBadges(streak: number): Promise<RewardState> {
  const current = await loadRewards();
  const next = normalize(current);

  THRESHOLDS.forEach(({ badge, min }) => {
    if (streak >= min) next.badges[badge] = true;
  });

  await saveRewards(next);
  return next;
}
