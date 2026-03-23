import {
  AdEventType,
  RewardedAd,
  RewardedAdEventType,
  type RewardedAdReward,
} from 'react-native-google-mobile-ads';

import { REWARDED_AD_UNIT_ID } from '@/constants/ads.native';

export const REWARDED_UNIT_ID = REWARDED_AD_UNIT_ID;

export type RewardedShowResult = 'rewarded' | 'closed' | 'not_ready' | 'failed';

export interface RewardedHintAdController {
  preload: () => void;
  show: () => Promise<RewardedShowResult>;
  destroy: () => void;
}

type RewardedHintAdCallbacks = {
  onLoaded?: () => void;
  onLoadFailed?: (error: unknown) => void;
  onClosed?: (rewardEarned: boolean) => void;
  onEarnedReward?: (reward: RewardedAdReward) => void;
};

export function createRewardedHintAd(callbacks?: RewardedHintAdCallbacks): RewardedHintAdController {
  const ad = RewardedAd.createForAdRequest(REWARDED_UNIT_ID, { requestNonPersonalizedAdsOnly: true });

  let destroyed = false;
  let loaded = false;
  let loading = false;
  let rewardEarned = false;
  let pendingResolve: ((result: RewardedShowResult) => void) | null = null;

  const safeResolvePending = (result: RewardedShowResult) => {
    if (!pendingResolve) return;
    const resolve = pendingResolve;
    pendingResolve = null;
    resolve(result);
  };

  const preload = () => {
    if (destroyed || loaded || loading) return;
    loading = true;
    try {
      ad.load();
    } catch (error) {
      loading = false;
      callbacks?.onLoadFailed?.(error);
    }
  };

  const unsubscribeLoaded = ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
    if (destroyed) return;
    loaded = true;
    loading = false;
    callbacks?.onLoaded?.();
  });

  const unsubscribeError = ad.addAdEventListener(AdEventType.ERROR, (error) => {
    if (destroyed) return;
    loaded = false;
    loading = false;
    callbacks?.onLoadFailed?.(error);
    safeResolvePending('failed');
  });

  const unsubscribeEarned = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, (reward) => {
    if (destroyed) return;
    rewardEarned = true;
    callbacks?.onEarnedReward?.(reward);
  });

  const unsubscribeClosed = ad.addAdEventListener(AdEventType.CLOSED, () => {
    if (destroyed) return;
    loaded = false;
    loading = false;
    const earned = rewardEarned;
    rewardEarned = false;
    callbacks?.onClosed?.(earned);
    safeResolvePending(earned ? 'rewarded' : 'closed');
    preload();
  });

  return {
    preload,
    show: async () => {
      if (destroyed) return 'failed';
      if (!loaded) {
        preload();
        return 'not_ready';
      }

      rewardEarned = false;

      return new Promise<RewardedShowResult>((resolve) => {
        pendingResolve = resolve;
        try {
          ad.show();
        } catch (error) {
          callbacks?.onLoadFailed?.(error);
          safeResolvePending('failed');
          loaded = false;
          loading = false;
          preload();
        }
      });
    },
    destroy: () => {
      destroyed = true;
      unsubscribeLoaded();
      unsubscribeError();
      unsubscribeEarned();
      unsubscribeClosed();
      safeResolvePending('failed');
    },
  };
}
