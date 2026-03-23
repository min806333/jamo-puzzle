import mobileAds from 'react-native-google-mobile-ads';

export { BANNER_AD_UNIT_ID as BANNER_UNIT_ID } from '@/constants/ads.native';

export async function initializeMobileAds(): Promise<void> {
  await mobileAds().initialize();
}
