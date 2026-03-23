import { Tabs } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HapticTab } from '@/components/haptic-tab';
import { useAppTheme } from '@/components/providers/theme-provider';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

export default function TabLayout() {
  const { mode } = useAppTheme();
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const tabBottom = Math.max(insets.bottom, 10);

  return (
    <Tabs
      detachInactiveScreens={false}
      screenOptions={{
        tabBarActiveTintColor: mode === 'dark' ? '#60a5fa' : '#2563eb',
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: tabBottom,
          paddingTop: 8,
          height: 64 + tabBottom,
        },
        tabBarItemStyle: { paddingVertical: 4 },
        sceneStyle: { backgroundColor: colors.bg },
        headerShown: false,
        tabBarButton: HapticTab,
        headerTitleStyle: { fontFamily: 'NotoSansKR' },
        tabBarLabelStyle: { fontFamily: 'NotoSansKR', fontSize: 12, lineHeight: 18, marginBottom: 1 },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: STR.tab.today,
          tabBarIcon: ({ color }) => <IconSymbol size={24} name="house.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: STR.tab.stats,
          tabBarIcon: ({ color }) => <IconSymbol size={24} name="chart.bar.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="play/[category]"
        options={{
          href: null,
          tabBarStyle: { display: 'none' },
        }}
      />
      <Tabs.Screen
        name="play/PlayCategoryScreenKo"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="play/PlayCategoryScreenEn"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen name="result" options={{ href: null }} />
      <Tabs.Screen name="explore" options={{ href: null }} />
    </Tabs>
  );
}
