import AsyncStorage from '@react-native-async-storage/async-storage';

import type { InterstitialShowResult } from '@/lib/ads/interstitial';

const INTERSTITIAL_COUNTER_STORAGE_KEY = 'ads:interstitialCounter:v1';
const INTERSTITIAL_SHOW_INTERVAL = 2;

function parseCounter(raw: string | null): number {
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return parsed;
}

export async function maybeShowInterstitialAfterPuzzle(params: {
  removeAds: boolean;
  showInterstitial: () => Promise<InterstitialShowResult>;
}): Promise<{ attempted: boolean; result: InterstitialShowResult | 'remove_ads' | 'below_threshold' }> {
  const currentCounter = parseCounter(await AsyncStorage.getItem(INTERSTITIAL_COUNTER_STORAGE_KEY));
  const nextCounter = currentCounter + 1;

  if (nextCounter < INTERSTITIAL_SHOW_INTERVAL) {
    await AsyncStorage.setItem(INTERSTITIAL_COUNTER_STORAGE_KEY, String(nextCounter));
    return { attempted: false, result: 'below_threshold' };
  }

  if (params.removeAds) {
    await AsyncStorage.setItem(INTERSTITIAL_COUNTER_STORAGE_KEY, String(nextCounter));
    return { attempted: false, result: 'remove_ads' };
  }

  await AsyncStorage.setItem(INTERSTITIAL_COUNTER_STORAGE_KEY, '0');
  const result = await params.showInterstitial();
  return { attempted: true, result };
}
