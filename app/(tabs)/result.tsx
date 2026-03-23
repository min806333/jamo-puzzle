import { useCallback, useMemo, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

import { AppText } from '@/components/AppText';
import { ReviewModal } from '@/components/modals/ReviewModal';
import { SharePreview } from '@/components/SharePreview';
import { usePreferences } from '@/components/providers/preferences-provider';
import { useToast } from '@/components/providers/toast-provider';
import { getTodayKeySeoul } from '@/lib/daily/seed';
import { getCategoryMeta } from '@/lib/puzzle/game';
import { formatDailyShareText } from '@/lib/share/format';
import { loadDailyState, loadHistoryKeys, loadHistoryStates } from '@/lib/storage/dailyState';
import { patchKordlePrefs } from '@/lib/storage/prefs';
import { addStamp } from '@/lib/storage/rewards';
import { updateStreak } from '@/lib/storage/stats';
import type { DailyResultSummary, PuzzleCategory } from '@/types/puzzle';
import type { KordlePrefs } from '@/types/prefs';
import { normalizeKo } from '@/utils/text';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

const CATEGORY_ORDER: PuzzleCategory[] = ['basic', 'trivia', 'initial', 'hard', 'idiom'];
const DAILY_CHANNEL_ID = 'daily-reminder';
const CATEGORY_COLOR: Record<PuzzleCategory, string> = {
  basic: '#2563eb',
  trivia: '#0f766e',
  initial: '#d97706',
  hard: '#334155',
  idiom: '#8b5cf6',
};

function keyToISO(key: string): string {
  return `${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}`;
}

export default function ResultScreen() {
  const { showToast } = useToast();
  const { prefs: appPrefs, setNotificationsEnabled } = usePreferences();
  const colors = useAppColors();
  const androidPackage = Constants.expoConfig?.android?.package ?? 'com.lllmmm111222.jamopuzzle.kr';
  const [summary, setSummary] = useState<DailyResultSummary | null>(null);
  const [notifPromptVisible, setNotifPromptVisible] = useState(false);
  const [reviewVisible, setReviewVisible] = useState(false);
  const [kordlePrefs, setKordlePrefs] = useState<KordlePrefs | null>(null);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;

      const load = async () => {
        const todayKey = getTodayKeySeoul();
        const [state, keys, historyMap] = await Promise.all([
          loadDailyState(todayKey),
          loadHistoryKeys(),
          loadHistoryStates(),
        ]);

        const meta = getCategoryMeta();

        const categories = CATEGORY_ORDER.map((category) => {
          const p = state.categories[category];
          return {
            category,
            label: normalizeKo(meta.find((x) => x.category === category)?.title ?? category),
            solved: p.solved,
            attemptsUsed: p.attemptsUsed,
            maxAttempts: p.maxAttempts,
          };
        });

        const played = categories.filter((x) => x.attemptsUsed > 0 || x.solved).length;
        const solved = categories.filter((x) => x.solved).length;
        const totalAttempts = categories.reduce((sum, c) => sum + c.attemptsUsed, 0);

        const nextSummary: DailyResultSummary = {
          dateLabel: keyToISO(todayKey),
          played,
          solved,
          totalAttempts,
          categories,
        };

        const pref = await patchKordlePrefs({});

        const solvedTodayAll = categories.every((x) => x.solved);
        const solvedDayKeys = keys.filter((key) => {
          const day = historyMap[key];
          if (!day) return false;
          return CATEGORY_ORDER.every((cat) => day.categories[cat].solved);
        });
        const streak = updateStreak(solvedDayKeys, solvedTodayAll);

        const solvedBeforeToday = Object.entries(historyMap)
          .filter(([key]) => key !== todayKey)
          .flatMap(([, day]) => CATEGORY_ORDER.map((cat) => day.categories[cat]))
          .filter((p) => p.solved).length;
        const todaySolvedAny = categories.some((c) => c.solved);

        const shouldShowNotifPrompt = todaySolvedAny && solvedBeforeToday === 0 && !pref.firstSolveNotifPrompted;
        const shouldShowReview =
          !pref.reviewNeverAskAgain && !pref.reviewAsked && (solvedTodayAll || streak >= 7);

        if (!mounted) return;

        setSummary(nextSummary);
        setKordlePrefs(pref);
        setNotifPromptVisible(shouldShowNotifPrompt);
        setReviewVisible(shouldShowReview);

        if (shouldShowReview) {
          const next = await patchKordlePrefs({ reviewAsked: true });
          if (mounted) setKordlePrefs(next);
        }
      };

      void load();

      return () => {
        mounted = false;
      };
    }, [])
  );

  const shareText = useMemo(() => {
    if (!summary) return '';
    return formatDailyShareText(summary.dateLabel, summary.categories, {
      prefs: kordlePrefs ?? undefined,
      streak: summary.solved,
    });
  }, [summary, kordlePrefs]);

  const rewardForSuccess = async () => {
    await addStamp(1);
    showToast(STR.result.toastShareSuccess);
  };

  const onShare = async () => {
    if (!summary) return;

    try {
      const result = await Share.share({ message: shareText });
      if (result.action !== Share.dismissedAction) {
        await rewardForSuccess();
      }
    } catch {
      showToast(STR.result.toastShareError);
    }
  };

  const onCopy = async () => {
    if (!summary) return;

    try {
      await Clipboard.setStringAsync(shareText);
      await rewardForSuccess();
    } catch {
      showToast(STR.result.toastCopyError);
    }
  };

  const onNotifAnswer = async (accept: boolean) => {
    setNotifPromptVisible(false);

    try {
      await patchKordlePrefs({ firstSolveNotifPrompted: true });

      if (!accept) return;

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(DAILY_CHANNEL_ID, {
          name: STR.result.notifChannelName,
          importance: Notifications.AndroidImportance.DEFAULT,
        });
      }

      const perms = await Notifications.requestPermissionsAsync();
      if (!perms.granted) {
        showToast(STR.result.toastNotifPermissionDenied);
        return;
      }

      await Notifications.cancelAllScheduledNotificationsAsync();
      await Notifications.scheduleNotificationAsync({
        content: {
          title: STR.result.notifTitle,
          body: STR.result.notifBody,
          data: { type: 'daily' },
          ...(Platform.OS === 'android' ? { channelId: DAILY_CHANNEL_ID } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 21,
          minute: 0,
        },
      });

      setNotificationsEnabled(true);
      showToast(STR.result.toastNotifEnabled);
    } catch {
      showToast(STR.result.toastNotifSetupFailed);
    }
  };

  const onNeverAskReview = async () => {
    setReviewVisible(false);
    const next = await patchKordlePrefs({ reviewNeverAskAgain: true });
    setKordlePrefs(next);
  };

  const onAskReview = async () => {
    setReviewVisible(false);
    try {
      const dynamicImport = new Function('moduleName', 'return import(moduleName);') as (
        moduleName: string
      ) => Promise<{ isAvailableAsync: () => Promise<boolean>; requestReview: () => Promise<void> }>;
      const storeReview = await dynamicImport('expo-store-review');
      if (await storeReview.isAvailableAsync()) {
        await storeReview.requestReview();
        return;
      }
    } catch {
      // Fallback below
    }

    try {
      const storeUrl =
        Platform.OS === 'android'
          ? `https://play.google.com/store/apps/details?id=${androidPackage}`
          : 'https://apps.apple.com';
      await Linking.openURL(storeUrl);
    } catch {
      showToast(STR.result.toastReviewOpenFailed);
    }
  };

  if (!summary) {
    return (
      <SafeAreaView style={[styles.loading, { backgroundColor: colors.bg }]}>
        <AppText style={{ color: colors.text }}>{STR.result.loading}</AppText>
      </SafeAreaView>
    );
  }

  return (
    <>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.container} style={{ backgroundColor: colors.bg }}>
        <AppText style={[styles.title, { color: colors.text }]}>{STR.result.title}</AppText>

        <View style={[styles.summaryCard, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          {summary.categories.map((item) => (
            <View key={item.category} style={[styles.summaryRow, { borderLeftColor: CATEGORY_COLOR[item.category] }]}>
              <AppText style={[styles.summaryLine, { color: colors.text }]}>
                {item.solved ? `${item.label} ${item.attemptsUsed}/${item.maxAttempts}` : `${item.label} X`}
              </AppText>
            </View>
          ))}
        </View>

        {notifPromptVisible && !appPrefs.notificationsEnabled ? (
          <View style={[styles.promptCard, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <AppText style={[styles.promptTitle, { color: colors.text }]}>{STR.result.notifPromptTitle}</AppText>
            <View style={styles.promptActions}>
              <Pressable style={[styles.promptNo, { borderColor: colors.border, backgroundColor: colors.surface }]} onPress={() => void onNotifAnswer(false)}>
                <AppText style={[styles.promptNoText, { color: colors.text }]}>{STR.result.no}</AppText>
              </Pressable>
              <Pressable style={[styles.promptYes, { backgroundColor: colors.primary }]} onPress={() => void onNotifAnswer(true)}>
                <AppText style={[styles.promptYesText, { color: colors.bg }]}>{STR.result.yes}</AppText>
              </Pressable>
            </View>
          </View>
        ) : null}

        <SharePreview summary={summary} shareText={shareText} />

        <View style={styles.shareActions}>
          <Pressable style={[styles.shareButton, { backgroundColor: colors.text }]} onPress={() => void onShare()}>
            <AppText style={[styles.shareButtonText, { color: colors.bg }]}>{STR.result.shareButton}</AppText>
          </Pressable>
          <Pressable style={[styles.copyButton, { borderColor: colors.border, backgroundColor: colors.surface }]} onPress={() => void onCopy()}>
            <AppText style={[styles.copyButtonText, { color: colors.text }]}>{STR.result.copyButton}</AppText>
          </Pressable>
        </View>
      </ScrollView>
      </SafeAreaView>

      <ReviewModal
        visible={reviewVisible}
        onClose={() => setReviewVisible(false)}
        onNeverAskAgain={() => void onNeverAskReview()}
        onReview={() => void onAskReview()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    padding: 20,
    gap: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
  },
  summaryCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  summaryLine: {
    fontWeight: '700',
  },
  summaryRow: {
    borderLeftWidth: 4,
    paddingLeft: 8,
  },
  promptCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  promptTitle: {
    fontWeight: '700',
  },
  promptActions: {
    flexDirection: 'row',
    gap: 8,
  },
  promptNo: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    paddingVertical: 10,
  },
  promptNoText: { fontWeight: '700' },
  promptYes: {
    flex: 1,
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 10,
  },
  promptYesText: { fontWeight: '700' },
  shareActions: {
    flexDirection: 'row',
    gap: 10,
  },
  shareButton: {
    flex: 1,
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 12,
  },
  shareButtonText: { fontWeight: '700' },
  copyButton: {
    width: 90,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyButtonText: { fontWeight: '700' },
});


