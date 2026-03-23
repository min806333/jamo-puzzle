import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from '@react-navigation/native';
import Constants from 'expo-constants';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, LogBox, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import 'react-native-reanimated';

import { AppThemeProvider, useAppTheme } from '@/components/providers/theme-provider';
import { PreferencesProvider, usePreferences } from '@/components/providers/preferences-provider';
import { ToastProvider } from '@/components/providers/toast-provider';
import { BillingProvider } from '@/providers/billing-provider';
import { useBilling } from '@/hooks/useBilling';
import { initializeMobileAds } from '@/lib/ads/mobileAds';
import { isSupported as isPlayGamesSupported, signIn as signInPlayGames } from '@/lib/playgames/index';

const IS_EXPO_GO =
  Constants.appOwnership === 'expo' || Constants.executionEnvironment === 'storeClient';

try {
  void SplashScreen.preventAutoHideAsync();
} catch {
  // noop
}

if (!IS_EXPO_GO) {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch {
    if (__DEV__) {
      // Keep this in dev console only.
      console.warn('[notifications-dev] Failed to initialize notification handler.');
    }
  }
} else if (__DEV__) {
  // Keep this in dev console only.
  console.warn('[notifications-dev] Skipping expo-notifications init in Expo Go.');
}

export const unstable_settings = {
  anchor: '(tabs)',
};

function AppShell() {
  const { ready } = usePreferences();
  const { ready: billingReady } = useBilling();
  const { mode, colors, ready: themeReady } = useAppTheme();
  const defaultsApplied = useRef(false);
  const splashHiddenRef = useRef(false);
  const [bootMinElapsed, setBootMinElapsed] = useState(false);
  const progressAnim = useRef(new Animated.Value(0)).current;

  const [loaded] = useFonts({
    NotoSansKR: require('@/assets/fonts/NotoSansKR-Regular.ttf'),
    'App-Regular': require('@/assets/fonts/NotoSansKR-Regular.ttf'),
    'App-Medium': require('@/assets/fonts/NotoSansKR-Regular.ttf'),
    'App-SemiBold': require('@/assets/fonts/NotoSansKR-Regular.ttf'),
    'App-Bold': require('@/assets/fonts/NotoSansKR-Regular.ttf'),
  });

  const theme = useMemo(() => {
    const base = mode === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: colors.bg,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        primary: colors.primary,
      },
    };
  }, [colors, mode]);
  const appIsReady = loaded && ready && billingReady && themeReady;
  const showBootScreen = !appIsReady || !bootMinElapsed;

  useEffect(() => {
    if (__DEV__) {
      LogBox.ignoreLogs([
        '[notifications-dev]',
        'expo-notifications',
        '`expo-notifications` functionality is not fully supported in Expo Go',
      ]);
    }
  }, []);

  useEffect(() => {
    if (!loaded || defaultsApplied.current) return;

    const GlobalText = Text as unknown as { defaultProps?: { style?: unknown } };
    const GlobalTextInput = TextInput as unknown as { defaultProps?: { style?: unknown } };

    GlobalText.defaultProps = GlobalText.defaultProps ?? {};
    GlobalText.defaultProps.style = [
      { fontFamily: 'NotoSansKR' },
      Platform.OS === 'android' ? { includeFontPadding: false } : null,
      GlobalText.defaultProps.style,
    ];

    GlobalTextInput.defaultProps = GlobalTextInput.defaultProps ?? {};
    GlobalTextInput.defaultProps.style = [
      { fontFamily: 'NotoSansKR' },
      Platform.OS === 'android' ? { includeFontPadding: false } : null,
      GlobalTextInput.defaultProps.style,
    ];

    defaultsApplied.current = true;
  }, [loaded]);

  const onLayoutRootView = useCallback(() => {
    if (splashHiddenRef.current) return;
    splashHiddenRef.current = true;
    void SplashScreen.hideAsync();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setBootMinElapsed(true);
    }, 650);
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 650,
      useNativeDriver: false,
    }).start();
    return () => clearTimeout(timer);
  }, [progressAnim]);

  useEffect(() => {
    if (!isPlayGamesSupported()) return;
    // 蹂寃??댁쑀: ???쒖옉 ??1???몄쬆???쒕룄???댄썑 ?낆쟻 ?숆린?붿뿉???ъ궗?⑺븳??
    void signInPlayGames();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void initializeMobileAds().catch((error) => {
      if (__DEV__) {
        console.warn('[ads-init] Failed to initialize mobile ads safely:', error);
      }
    });
  }, []);

  if (showBootScreen) {
    return (
      <View style={styles.bootScreen} onLayout={onLayoutRootView}>
        <View style={styles.bootCard}>
          <View style={styles.tileRow}>
            <View style={styles.tile} />
            <View style={styles.tile} />
            <View style={styles.tile} />
          </View>
          <Text style={styles.bootTitle}>Jamo Puzzle</Text>
          <Text style={styles.bootText}>{'\uBD88\uB7EC\uC624\uB294 \uC911...'}</Text>
          <ActivityIndicator size="small" color="#64748b" />
          <View style={styles.barTrack}>
            <Animated.View
              style={[
                styles.barFill,
                {
                  width: progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%'],
                  }),
                },
              ]}
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <NavigationThemeProvider value={theme}>
      <View style={styles.appRoot} onLayout={onLayoutRootView}>
        <ToastProvider>
          <Stack
            screenOptions={{
              headerTitleStyle: { fontFamily: 'NotoSansKR' },
              headerBackTitleStyle: { fontFamily: 'NotoSansKR' },
              contentStyle: { backgroundColor: theme.colors.background },
            }}>
            <Stack.Screen
              name="(tabs)"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="modal"
              options={{
                presentation: 'modal',
                title: 'Modal',
                headerTitleStyle: { fontFamily: 'NotoSansKR' },
                headerBackTitleStyle: { fontFamily: 'NotoSansKR' },
              }}
            />
          </Stack>
          <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        </ToastProvider>
      </View>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <PreferencesProvider>
        <BillingProvider>
          <AppShell />
        </BillingProvider>
      </PreferencesProvider>
    </AppThemeProvider>
  );
}

const styles = StyleSheet.create({
  appRoot: {
    flex: 1,
  },
  bootScreen: {
    flex: 1,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  bootCard: {
    width: '100%',
    maxWidth: 280,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 10,
  },
  tileRow: {
    flexDirection: 'row',
    gap: 6,
  },
  tile: {
    width: 14,
    height: 14,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
  },
  bootTitle: {
    fontFamily: 'NotoSansKR',
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '800',
    color: '#0f172a',
  },
  bootText: {
    fontFamily: 'NotoSansKR',
    fontSize: 14,
    lineHeight: 20,
    color: '#64748b',
  },
  barTrack: {
    marginTop: 2,
    width: '100%',
    height: 4,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: '#e2e8f0',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#94a3b8',
  },
});


