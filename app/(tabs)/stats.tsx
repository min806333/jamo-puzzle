import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';

import { BottomBanner } from '@/components/ads/BottomBanner';
import { AppText } from '@/components/AppText';
import { IS_EN_APP } from '@/lib/appLocale';
import { getTodayKeySeoul } from '@/lib/daily/seed';
import { getCategoryLabel } from '@/lib/puzzle/game';
import { loadDailyState, loadHistoryKeys, loadHistoryStates } from '@/lib/storage/dailyState';
import { getDailyStreakState, type DailyStreakState } from '@/lib/storage/dailyStreak';
import { unlockStreakBadges } from '@/lib/storage/rewards';
import { computeStats, updateStreak } from '@/lib/storage/stats';
import type { PuzzleCategory } from '@/types/puzzle';
import type { RewardState } from '@/types/rewards';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

const CATEGORY_ORDER: PuzzleCategory[] = ['basic', 'trivia', 'initial', 'hard', 'idiom'];

export default function StatsScreen() {
  const colors = useAppColors();
  const [streak, setStreak] = useState(0);
  const [successRate, setSuccessRate] = useState(0);
  const [averageAttempts, setAverageAttempts] = useState(0);
  const [categoryRates, setCategoryRates] = useState<
    { category: PuzzleCategory; successRate: number; solved: number; played: number }[]
  >([]);
  const [rewards, setRewards] = useState<RewardState | null>(null);
  const [dailyStreak, setDailyStreak] = useState<DailyStreakState | null>(null);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;

      const load = async () => {
        const todayKey = getTodayKeySeoul();

        const [keys, historyMap, todayState, streakState] = await Promise.all([
          loadHistoryKeys(),
          loadHistoryStates(),
          loadDailyState(todayKey),
          getDailyStreakState(),
        ]);

        const solvedDayKeys = keys.filter((key) => {
          const day = historyMap[key];
          if (!day) return false;
          return CATEGORY_ORDER.every((category) => day.categories[category].solved);
        });

        const solvedTodayCount = CATEGORY_ORDER.filter((category) => todayState.categories[category].solved).length;
        const solvedTodayAll = solvedTodayCount === CATEGORY_ORDER.length;

        const nextStreak = updateStreak(solvedDayKeys, solvedTodayAll);
        const computed = computeStats(historyMap);
        const updatedRewards = await unlockStreakBadges(nextStreak);

        if (!mounted) return;

        setStreak(nextStreak);
        setSuccessRate(computed.successRate);
        setAverageAttempts(computed.averageAttempts);
        setCategoryRates(computed.categoryRates);
        setRewards(updatedRewards);
        setDailyStreak(streakState);
      };

      void load();

      return () => {
        mounted = false;
      };
    }, [])
  );

  const badges = useMemo(() => {
    if (!rewards) return [];

    return [
      { title: STR.stats.badgeTitles[0], earned: rewards.badges.streak3 },
      { title: STR.stats.badgeTitles[1], earned: rewards.badges.streak7 },
      { title: STR.stats.badgeTitles[2], earned: rewards.badges.streak14 },
      { title: STR.stats.badgeTitles[3], earned: rewards.badges.streak30 },
    ];
  }, [rewards]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.container} style={{ backgroundColor: colors.bg }}>
        <AppText style={[styles.title, { color: colors.text }]}>{STR.stats.title}</AppText>

        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <AppText style={[styles.kpiLabel, { color: colors.muted }]}>{STR.stats.streak}</AppText>
            <AppText style={[styles.kpiValue, { color: colors.text }]}>{streak}{STR.stats.days}</AppText>
          </View>
          <View style={[styles.kpiCard, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <AppText style={[styles.kpiLabel, { color: colors.muted }]}>{STR.stats.successRate}</AppText>
            <AppText style={[styles.kpiValue, { color: colors.text }]}>{successRate}%</AppText>
          </View>
          <View style={[styles.kpiCard, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <AppText style={[styles.kpiLabel, { color: colors.muted }]}>{STR.stats.averageAttempts}</AppText>
            <AppText style={[styles.kpiValue, { color: colors.text }]}>{averageAttempts}</AppText>
          </View>
          <View style={[styles.kpiCard, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <AppText style={[styles.kpiLabel, { color: colors.muted }]}>{STR.stats.totalStamps}</AppText>
            <AppText style={[styles.kpiValue, { color: colors.text }]}>{rewards?.stamps ?? 0}</AppText>
          </View>
        </View>

        <View style={[styles.section, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <AppText style={[styles.sectionTitle, { color: colors.text }]}>
            {IS_EN_APP ? 'Daily Puzzle Streak' : '오늘의 퍼즐 연속 기록'}
          </AppText>
          <AppText style={[styles.badgeLine, { color: colors.text }]}>
            {IS_EN_APP ? `Current ${dailyStreak?.currentStreak ?? 0} day streak` : `현재 ${dailyStreak?.currentStreak ?? 0}일 연속 성공`}
          </AppText>
          <AppText style={[styles.badgeLine, { color: colors.text }]}>
            {IS_EN_APP ? `Best ${dailyStreak?.bestStreak ?? 0} day streak` : `최고 ${dailyStreak?.bestStreak ?? 0}일 연속 성공`}
          </AppText>
        </View>

        <View style={[styles.section, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <AppText style={[styles.sectionTitle, { color: colors.text }]}>{STR.stats.badges}</AppText>
          {badges.map((badge) => (
            <AppText key={badge.title} style={[styles.badgeLine, { color: colors.text }]}>
              {badge.earned ? STR.stats.earned : STR.stats.unearned} {badge.title}
            </AppText>
          ))}
        </View>

        <View style={[styles.section, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <AppText style={[styles.sectionTitle, { color: colors.text }]}>{STR.stats.categoryRates}</AppText>
          {categoryRates.map((item) => (
            <View key={item.category} style={[styles.row, { borderTopColor: colors.border }]}>
              <AppText style={[styles.rowLabel, { color: colors.muted }]}>{getCategoryLabel(item.category)}</AppText>
              <AppText style={[styles.rowValue, { color: colors.text }]}>
                {item.successRate}% ({item.solved}/{item.played})
              </AppText>
            </View>
          ))}
        </View>
      </ScrollView>
      <BottomBanner />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    gap: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  kpiLabel: {
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  section: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  badgeLine: {
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  rowLabel: {
    fontWeight: '600',
  },
  rowValue: {
    fontWeight: '700',
  },
});
