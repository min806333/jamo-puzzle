export type StreakBadge = 'streak3' | 'streak7' | 'streak14' | 'streak30';

export interface RewardState {
  stamps: number;
  badges: Record<StreakBadge, boolean>;
}
