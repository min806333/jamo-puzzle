import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { usePreferences } from '@/components/providers/preferences-provider';
import { useAppTheme } from '@/components/providers/theme-provider';
import { useBilling } from '@/hooks/useBilling';
import { IS_EN_APP } from '@/lib/appLocale';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

export default function SettingsScreen() {
  const colors = useAppColors();
  const { mode, setThemeMode } = useAppTheme();
  const { prefs, setHapticsEnabled } = usePreferences();
  const { removeAds, purchaseLoading, removeAdsPriceLabel, purchaseRemoveAds } = useBilling();

  const copy = {
    removeAdsTitle: IS_EN_APP ? 'Remove interstitial ads' : '광고 제거',
    removeAdsDesc: IS_EN_APP
      ? 'This removes interstitial ads between puzzles. Rewarded hint ads and banner ads stay available.'
      : '퍼즐 진행 중 표시되는 전면 광고를 제거합니다. 보상형 힌트 광고와 배너 광고는 유지됩니다.',
    purchased: IS_EN_APP ? 'Purchased' : '구매 완료',
    processing: IS_EN_APP ? 'Processing...' : '구매 처리 중...',
    buy: IS_EN_APP ? 'Buy Now' : '구매하기',
    purchasedAlertTitle: IS_EN_APP ? 'Ad Removal' : '광고 제거',
    purchasedAlertBody: IS_EN_APP ? 'This purchase has already been completed.' : '이미 구매가 완료된 상태입니다.',
    successTitle: IS_EN_APP ? 'Purchase Complete' : '구매 완료',
    successBody: IS_EN_APP ? 'Your purchase was completed successfully.' : '구매가 완료되었습니다.',
    failureFallback: IS_EN_APP ? 'The purchase could not be completed. Please try again.' : '결제를 완료하지 못했습니다. 잠시 후 다시 시도해주세요.',
    ok: IS_EN_APP ? 'OK' : '확인',
  };

  const onPressRemoveAds = () => {
    if (removeAds) {
      Alert.alert(copy.purchasedAlertTitle, copy.purchasedAlertBody, [{ text: copy.ok }]);
      return;
    }
    if (purchaseLoading) return;
    void (async () => {
      try {
        await purchaseRemoveAds();
        Alert.alert(copy.successTitle, copy.successBody, [{ text: copy.ok }]);
      } catch (error) {
        const message = error instanceof Error ? error.message : copy.failureFallback;
        Alert.alert(copy.purchasedAlertTitle, message, [{ text: copy.ok }]);
      }
    })();
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: 24 }]}
        style={{ backgroundColor: colors.bg }}
        contentInsetAdjustmentBehavior="automatic">
        <AppText style={[styles.title, { color: colors.text }]}>{STR.settings.title}</AppText>

        <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <View style={styles.row}>
            <AppText style={[styles.label, { color: colors.text }]}>{STR.settings.darkMode}</AppText>
            <Switch value={mode === 'dark'} onValueChange={(next) => setThemeMode(next ? 'dark' : 'light')} />
          </View>
          <View style={styles.row}>
            <AppText style={[styles.label, { color: colors.text }]}>{STR.settings.haptics}</AppText>
            <Switch value={prefs.hapticsEnabled} onValueChange={setHapticsEnabled} />
          </View>
        </View>

        <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <AppText style={[styles.purchaseTitle, { color: colors.text }]}>{copy.removeAdsTitle}</AppText>
          <AppText style={[styles.purchaseDesc, { color: colors.muted }]}>{copy.removeAdsDesc}</AppText>
          <Pressable
            style={[
              styles.purchaseButton,
              { borderColor: colors.border, backgroundColor: removeAds ? colors.surface : colors.text },
            ]}
            disabled={purchaseLoading}
            onPress={onPressRemoveAds}>
            <AppText style={[styles.purchaseButtonText, { color: removeAds ? colors.text : colors.bg }]}>
              {removeAds ? copy.purchased : purchaseLoading ? copy.processing : `${removeAdsPriceLabel} · ${copy.buy}`}
            </AppText>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    padding: 20,
    gap: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
  },
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontWeight: '600',
  },
  purchaseTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  purchaseDesc: {
    fontSize: 13,
    lineHeight: 20,
  },
  purchaseButton: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  purchaseButtonText: {
    fontWeight: '700',
  },
});
