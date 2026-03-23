const PROD_INTERSTITIAL_UNIT_ID = process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID ?? '';

export const INTERSTITIAL_UNIT_ID = PROD_INTERSTITIAL_UNIT_ID;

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
  return {
    preload: () => {
      callbacks?.onLoadFailed?.(new Error('Interstitial ads are not supported on web.'));
    },
    show: async () => 'not_ready',
    destroy: () => {
      callbacks?.onClosed?.();
    },
  };
}
