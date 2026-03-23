import { AdEventType, InterstitialAd } from 'react-native-google-mobile-ads';

import { INTERSTITIAL_AD_UNIT_ID } from '@/constants/ads.native';

export const INTERSTITIAL_UNIT_ID = INTERSTITIAL_AD_UNIT_ID;

export type InterstitialShowResult = 'shown' | 'not_ready' | 'failed';

export interface InterstitialAdController {
  preload: () => void;
  show: () => Promise<InterstitialShowResult>;
  destroy: () => void;
}

type InterstitialAdCallbacks = {
  onLoaded?: () => void;
  onLoadFailed?: (error: unknown) => void;
  onClosed?: () => void;
};

export function createInterstitialAd(callbacks?: InterstitialAdCallbacks): InterstitialAdController {
  const ad = InterstitialAd.createForAdRequest(INTERSTITIAL_UNIT_ID, { requestNonPersonalizedAdsOnly: true });

  let destroyed = false;
  let loaded = false;
  let loading = false;
  let pendingResolve: ((result: InterstitialShowResult) => void) | null = null;

  const safeResolvePending = (result: InterstitialShowResult) => {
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

  const unsubscribeLoaded = ad.addAdEventListener(AdEventType.LOADED, () => {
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
    preload();
  });

  const unsubscribeClosed = ad.addAdEventListener(AdEventType.CLOSED, () => {
    if (destroyed) return;
    loaded = false;
    loading = false;
    callbacks?.onClosed?.();
    safeResolvePending('shown');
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

      return new Promise<InterstitialShowResult>((resolve) => {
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
      unsubscribeClosed();
      safeResolvePending('failed');
    },
  };
}
