import Constants from 'expo-constants';

export type AppLocale = 'ko' | 'en';

function readLocale(): AppLocale {
  const fromEnv = (process.env.EXPO_PUBLIC_APP_LOCALE ??
    Constants.expoConfig?.extra?.appLocale ??
    'ko')
    .toString()
    .toLowerCase();

  return fromEnv === 'en' ? 'en' : 'ko';
}

export const APP_LOCALE: AppLocale = readLocale();
export const IS_EN_APP = APP_LOCALE === 'en';
export const IS_KO_APP = APP_LOCALE === 'ko';

export function getAppLocale(): AppLocale {
  return APP_LOCALE;
}
