import AsyncStorage from '@react-native-async-storage/async-storage';

import { REMOVE_ADS_STORAGE_KEY } from '@/constants/billing';

export async function loadRemoveAdsState(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(REMOVE_ADS_STORAGE_KEY);
  return raw === '1';
}

export async function saveRemoveAdsState(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(REMOVE_ADS_STORAGE_KEY, enabled ? '1' : '0');
}
