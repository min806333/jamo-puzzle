import { Platform, StyleSheet, View } from 'react-native';

import { BannerAdView } from '@/lib/ads/BannerAdView';
import { BANNER_UNIT_ID } from '@/lib/ads/mobileAds';
import { useAppColors } from '@/utils/theme';

type BottomBannerProps = {
  hidden?: boolean;
};

export function BottomBanner({ hidden = false }: BottomBannerProps) {
  const colors = useAppColors();

  if (hidden || Platform.OS === 'web') return null;

  return (
    <View style={[styles.wrap, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
      <BannerAdView unitId={BANNER_UNIT_ID} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    minHeight: 58,
  },
});
