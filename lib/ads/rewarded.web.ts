const PROD_REWARDED_UNIT_ID = process.env.EXPO_PUBLIC_ADMOB_REWARDED_ID ?? '';

export const REWARDED_UNIT_ID = PROD_REWARDED_UNIT_ID;

export type RewardedShowResult = 'rewarded' | 'closed' | 'not_ready' | 'failed';

export interface RewardedHintAdController {
  preload: () => void;
  show: () => Promise<RewardedShowResult>;
  destroy: () => void;
}

type WebReward = {
  type: string;
  amount: number;
};

type RewardedHintAdCallbacks = {
  onLoaded?: () => void;
  onLoadFailed?: (error: unknown) => void;
  onClosed?: (rewardEarned: boolean) => void;
  onEarnedReward?: (reward: WebReward) => void;
};

export function createRewardedHintAd(callbacks?: RewardedHintAdCallbacks): RewardedHintAdController {
  return {
    preload: () => {
      callbacks?.onLoadFailed?.(new Error('Rewarded ads are not supported on web.'));
    },
    show: async () => 'not_ready',
    destroy: () => {
      callbacks?.onClosed?.(false);
    },
  };
}
