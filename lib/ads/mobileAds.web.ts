const PROD_BANNER_UNIT_ID = process.env.EXPO_PUBLIC_ADMOB_BANNER_ID ?? '';

export const BANNER_UNIT_ID = PROD_BANNER_UNIT_ID;

export async function initializeMobileAds(): Promise<void> {
  // Web no-op: react-native-google-mobile-ads is native-only.
}
