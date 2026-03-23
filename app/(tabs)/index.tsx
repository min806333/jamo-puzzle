import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, SafeAreaView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomBanner } from '@/components/ads/BottomBanner';
import { AppText } from '@/components/AppText';
import { CategoryCard } from '@/components/CategoryCard';
import { AchievementModal, type AchievementModalItem } from '@/components/modals/AchievementModal';
import { useBilling } from '@/hooks/useBilling';
import { IS_EN_APP } from '@/lib/appLocale';
import { ACHIEVEMENT_LIST } from '@/lib/achievements/definitions';
import { getAchievementState } from '@/lib/achievements/localStore';
import { getTodayKeyLocal, getTodayKeySeoul } from '@/lib/daily/seed';
import { loadDailyState } from '@/lib/storage/dailyState';
import { getDailyStreakState, type DailyStreakState } from '@/lib/storage/dailyStreak';
import { loadDevUnlockAllCategories } from '@/lib/storage/preferences';
import type { DailyPuzzleCardState, PuzzleCategory, PuzzleState } from '@/types/puzzle';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

const CATEGORY_ORDER: PuzzleCategory[] = ['basic', 'trivia', 'initial', 'hard', 'idiom'];
const CATEGORY_META: Record<PuzzleCategory, { title: string; subtitle: string }> = {
  basic: { title: STR.categoryTitle.basic, subtitle: STR.categoryDesc.basic },
  trivia: { title: STR.categoryTitle.trivia, subtitle: STR.categoryDesc.trivia },
  initial: { title: STR.categoryTitle.initial, subtitle: STR.categoryDesc.initial },
  hard: { title: STR.categoryTitle.hard, subtitle: STR.categoryDesc.hard },
  idiom: { title: STR.categoryTitle.idiom, subtitle: STR.categoryDesc.idiom },
};
const QUESTIONS_PER_CATEGORY = 3;

function toCardStatus(states: PuzzleState[]): DailyPuzzleCardState['status'] {
  const finishedCount = states.filter((state) => state.status === 'solved' || state.status === 'failed').length;
  const solvedCount = states.filter((state) => state.solved || state.status === 'solved').length;
  const played = states.some((state) => state.attemptsUsed > 0 || state.status !== 'unplayed');
  if (solvedCount === states.length) return 'completed';
  if (finishedCount === states.length) return 'failed';
  if (played) return 'in_progress';
  return 'available';
}

function findNextQuestionIndex(states: PuzzleState[]): number {
  const next = states.findIndex((state) => state.status !== 'solved' && state.status !== 'failed');
  return next >= 0 ? next + 1 : 1;
}

function isUnlocked(cards: Record<PuzzleCategory, DailyPuzzleCardState>, category: PuzzleCategory): boolean {
  if (category === 'basic') return true;
  if (category === 'trivia') return ['completed', 'failed'].includes(cards.basic.status);
  if (category === 'initial') return ['completed', 'failed'].includes(cards.trivia.status);
  if (category === 'hard') return ['completed', 'failed'].includes(cards.initial.status);
  if (category === 'idiom') return ['completed', 'failed'].includes(cards.hard.status);
  return false;
}

function toTodayStatus(state: PuzzleState): 'unplayed' | 'in_progress' | 'completed' | 'failed' {
  if (state.status === 'solved') return 'completed';
  if (state.status === 'failed') return 'failed';
  if (state.status === 'in_progress' || state.attemptsUsed > 0) return 'in_progress';
  return 'unplayed';
}

export default function HomeScreen() {
  const router = useRouter();
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const { removeAds, purchaseLoading, removeAdsPriceLabel, purchaseRemoveAds } = useBilling();

  const [cards, setCards] = useState<DailyPuzzleCardState[]>([]);
  const [categoryQuestionStates, setCategoryQuestionStates] = useState<Record<PuzzleCategory, PuzzleState[]>>({
    basic: [],
    trivia: [],
    initial: [],
    hard: [],
    idiom: [],
  });
  const [todayState, setTodayState] = useState<PuzzleState | null>(null);
  const [achievementItems, setAchievementItems] = useState<AchievementModalItem[]>([]);
  const [achievementVisible, setAchievementVisible] = useState(false);
  const [dailyStreak, setDailyStreak] = useState<DailyStreakState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const copy = {
    streakLine: (current: number, best: number) => IS_EN_APP ? `${current} day streak · Best ${best}` : `${current}일 연속 성공 · 최고 ${best}일`,
    done: IS_EN_APP ? 'Done' : '완료',
    achievements: IS_EN_APP ? 'Achievements' : '업적',
    unlockedMeta: (count: number, total: number) => IS_EN_APP ? `Unlocked ${count}/${total}` : `달성 ${count}/${total}`,
    noRecentAchievements: IS_EN_APP ? 'No recently unlocked achievements yet.' : '최근에 잠금 해제한 업적이 없습니다.',
    viewAchievements: IS_EN_APP ? 'View Achievements' : '업적 보기',
    removeAdsTitle: IS_EN_APP ? 'Remove interstitial ads' : '광고 제거',
    removeAdsDesc: IS_EN_APP
      ? 'This removes interstitial ads between puzzles. Rewarded hint ads and banner ads stay available.'
      : '퍼즐 진행 중 표시되는 전면 광고를 제거합니다. 보상형 힌트 광고와 배너 광고는 유지됩니다.',
    purchased: IS_EN_APP ? 'Purchased' : '구매 완료',
    processing: IS_EN_APP ? 'Processing...' : '구매 처리 중...',
    buy: IS_EN_APP ? 'Buy Now' : '구매하기',
    removeAdsAlertTitle: IS_EN_APP ? 'Ad Removal' : '광고 제거',
    removeAdsAlertDone: IS_EN_APP ? 'This purchase has already been completed.' : '이미 구매가 완료된 상태입니다.',
    purchaseSuccessTitle: IS_EN_APP ? 'Purchase Complete' : '구매 완료',
    purchaseSuccessBody: IS_EN_APP ? 'Your purchase was completed successfully.' : '구매가 완료되었습니다.',
    purchaseFailureFallback: IS_EN_APP ? 'The purchase could not be completed. Please try again.' : '결제를 완료하지 못했습니다. 잠시 후 다시 시도해주세요.',
    ok: IS_EN_APP ? 'OK' : '확인',
  };

  const loadHomeState = useCallback(async (isAlive?: () => boolean) => {
    if (isAlive && !isAlive()) return;
    setLoading(true);
    setLoadError(null);

    try {
      const todayKey = getTodayKeySeoul();
      const todayLocalKey = getTodayKeyLocal();
      const [unlockAll, achievementState, streakState] = await Promise.all([
        loadDevUnlockAllCategories(),
        getAchievementState(),
        getDailyStreakState(),
      ]);
      const questionIndexes = Array.from({ length: QUESTIONS_PER_CATEGORY }, (_, index) => index + 1);

      const statesByCategoryEntries = await Promise.all(
        CATEGORY_ORDER.map(async (category) => {
          const states = await Promise.all(
            questionIndexes.map(async (questionIndex) => {
              const day = await loadDailyState(todayKey, undefined, questionIndex);
              return day.categories[category];
            })
          );
          return [category, states] as const;
        })
      );

      const statesByCategory = Object.fromEntries(statesByCategoryEntries) as Record<PuzzleCategory, PuzzleState[]>;
      const todayDaily = await loadDailyState(todayLocalKey, { basic: 'today' }, 1);
      const loadedToday = todayDaily.categories.basic;

      const tempCards = Object.fromEntries(
        CATEGORY_ORDER.map((category) => {
          const info = CATEGORY_META[category];
          const categoryStates = statesByCategory[category];
          const solvedCount = categoryStates.filter((state) => state.solved || state.status === 'solved').length;

          return [
            category,
            {
              category,
              title: info.title,
              subtitle: info.subtitle,
              status: toCardStatus(categoryStates),
              maxAttempts: QUESTIONS_PER_CATEGORY,
              attemptsUsed: solvedCount,
              solved: solvedCount === QUESTIONS_PER_CATEGORY,
              solvedQuestions: solvedCount,
              totalQuestions: categoryStates.length,
            } as DailyPuzzleCardState,
          ] as const;
        })
      ) as Record<PuzzleCategory, DailyPuzzleCardState>;

      for (const category of CATEGORY_ORDER) {
        const computedLocked = !isUnlocked(tempCards, category);
        const locked = !unlockAll && computedLocked;
        if (locked && tempCards[category].status === 'available') {
          tempCards[category].status = 'locked';
        }
      }

      if (isAlive && !isAlive()) return;
      setCards(CATEGORY_ORDER.map((x) => tempCards[x]));
      setCategoryQuestionStates(statesByCategory);
      setTodayState(loadedToday);
      setDailyStreak(streakState);

      const items: AchievementModalItem[] = ACHIEVEMENT_LIST.map((definition) => ({
        key: definition.key,
        definition,
        unlocked: Boolean(achievementState.unlocked[definition.key]),
        progress: achievementState.progress[definition.key] ?? 0,
        lastUnlockedAt: achievementState.lastUnlockedAt?.[definition.key],
      })).sort((a, b) => {
        const aTime = a.lastUnlockedAt ? new Date(a.lastUnlockedAt).getTime() : 0;
        const bTime = b.lastUnlockedAt ? new Date(b.lastUnlockedAt).getTime() : 0;
        if (aTime !== bTime) return bTime - aTime;
        if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
        return a.key.localeCompare(b.key);
      });
      setAchievementItems(items);
    } catch (error) {
      console.error('[home-load-error]', error);
      if (isAlive && !isAlive()) return;
      setLoadError(STR.home.loadError);
    } finally {
      if (!isAlive || isAlive()) {
        setLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      void loadHomeState(() => mounted);
      return () => {
        mounted = false;
      };
    }, [loadHomeState])
  );

  const solvedCount = useMemo(() => cards.filter((x) => x.solved).length, [cards]);
  const progressRatio = solvedCount / 5;
  const unlockedCount = useMemo(() => achievementItems.filter((item) => item.unlocked).length, [achievementItems]);
  const recentUnlocked = useMemo(() => achievementItems.filter((item) => item.unlocked).slice(0, 3), [achievementItems]);
  const todayStatus = todayState ? toTodayStatus(todayState) : 'unplayed';

  const onPressCard = (category: PuzzleCategory) => {
    const card = cards.find((x) => x.category === category);
    if (!card || card.status === 'locked') return;

    const states = categoryQuestionStates[category];
    const question = findNextQuestionIndex(states);
    router.push({ pathname: '/(tabs)/play/[category]', params: { category, question: String(question) } });
  };

  const onPressTodayPuzzle = () => {
    router.push({ pathname: '/(tabs)/play/[category]', params: { category: 'today', question: '1' } });
  };

  const onPressRemoveAds = () => {
    if (removeAds) {
      Alert.alert(copy.removeAdsAlertTitle, copy.removeAdsAlertDone, [{ text: copy.ok }]);
      return;
    }
    if (purchaseLoading) return;
    void (async () => {
      try {
        await purchaseRemoveAds();
        Alert.alert(copy.purchaseSuccessTitle, copy.purchaseSuccessBody, [{ text: copy.ok }]);
      } catch (error) {
        const message = error instanceof Error ? error.message : copy.purchaseFailureFallback;
        Alert.alert(copy.removeAdsAlertTitle, message, [{ text: copy.ok }]);
      }
    })();
  };

  const continueCategory =
    cards.find((x) => x.status === 'in_progress')?.category ??
    cards.find((x) => x.status === 'available')?.category ??
    'basic';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: 24 + insets.bottom }]}
        style={{ backgroundColor: colors.bg }}
        removeClippedSubviews={false}>
        <View style={styles.header}>
          <AppText style={[styles.title, { color: colors.text }]}>{STR.home.title(solvedCount)}</AppText>
          <AppText style={[styles.copy, { color: colors.muted }]}>{STR.home.subtitle}</AppText>
          <View style={[styles.progressTrack, { backgroundColor: colors.border }]}> 
            <View style={[styles.progressFill, { width: `${progressRatio * 100}%`, backgroundColor: colors.primary }]} />
          </View>
        </View>

        <Pressable
          onPress={onPressTodayPuzzle}
          style={({ pressed }) => [
            styles.todayCard,
            { borderColor: colors.border, backgroundColor: colors.surface },
            todayStatus === 'completed' && { borderColor: colors.primary },
            pressed && styles.pressed,
          ]}>
          <View style={styles.todayHeader}>
            <AppText style={[styles.todayTitle, { color: colors.text }]}>{STR.todayPuzzle.title}</AppText>
            <View style={[styles.todayBadge, { backgroundColor: colors.border }]}>
              <AppText style={[styles.todayBadgeText, { color: colors.text }]}>{STR.todayPuzzle.status[todayStatus]}</AppText>
            </View>
          </View>
          <AppText style={[styles.todaySubtitle, { color: colors.muted }]}>{STR.todayPuzzle.subtitle}</AppText>
          {dailyStreak && dailyStreak.currentStreak > 0 ? (
            <AppText style={[styles.todayStreak, { color: colors.text }]}>
              {copy.streakLine(dailyStreak.currentStreak, dailyStreak.bestStreak)}
            </AppText>
          ) : null}
          {todayStatus === 'completed' ? (
            <View style={[styles.todayDoneChip, { backgroundColor: colors.primary }]}>
              <AppText style={[styles.todayDoneText, { color: colors.bg }]}>{copy.done}</AppText>
            </View>
          ) : null}
        </Pressable>

        {loading ? (
          <AppText style={{ color: colors.text }}>{STR.home.loading}</AppText>
        ) : loadError ? (
          <View style={styles.errorWrap}>
            <AppText style={styles.errorText}>{loadError}</AppText>
            <Pressable style={[styles.retryButton, { backgroundColor: colors.text }]} onPress={() => void loadHomeState()}>
              <AppText style={[styles.retryText, { color: colors.bg }]}>{STR.home.retry}</AppText>
            </Pressable>
          </View>
        ) : (
          <View style={styles.cards}>
            {cards.map((card) => (
              <CategoryCard key={card.category} state={card} onPress={onPressCard} />
            ))}
          </View>
        )}

        {!loading && !loadError ? (
          <View style={[styles.achievementCard, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <View style={styles.achievementHeader}>
              <AppText style={[styles.achievementTitle, { color: colors.text }]}>{copy.achievements}</AppText>
              <AppText style={[styles.achievementMeta, { color: colors.muted }]}>
                {copy.unlockedMeta(unlockedCount, achievementItems.length)}
              </AppText>
            </View>
            {recentUnlocked.length === 0 ? (
              <AppText style={[styles.achievementEmpty, { color: colors.muted }]}>{copy.noRecentAchievements}</AppText>
            ) : (
              <View style={styles.achievementList}>
                {recentUnlocked.map((item) => (
                  <View key={item.key} style={[styles.achievementRow, { borderColor: colors.border }]}>
                    <AppText style={[styles.achievementRowTitle, { color: colors.text }]}>{item.definition.title}</AppText>
                    <AppText style={[styles.achievementRowDate, { color: colors.muted }]}> 
                      {item.lastUnlockedAt ? new Date(item.lastUnlockedAt).toLocaleDateString(IS_EN_APP ? 'en-US' : 'ko-KR') : ''}
                    </AppText>
                  </View>
                ))}
              </View>
            )}
            <Pressable style={[styles.achievementButton, { borderColor: colors.border }]} onPress={() => setAchievementVisible(true)}>
              <AppText style={[styles.achievementButtonText, { color: colors.text }]}>{copy.viewAchievements}</AppText>
            </Pressable>
          </View>
        ) : null}

        {!loading && !loadError ? (
          <View style={styles.actions}>
            <Pressable
              style={[styles.primaryButton, { backgroundColor: colors.text }]}
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/play/[category]',
                  params: {
                    category: continueCategory,
                    question: String(findNextQuestionIndex(categoryQuestionStates[continueCategory])),
                  },
                })
              }>
              <AppText style={[styles.primaryButtonText, { color: colors.bg }]}>{STR.home.continue}</AppText>
            </Pressable>

            <Pressable
              style={[styles.secondaryButton, { borderColor: colors.border, backgroundColor: colors.surface }]}
              onPress={() => router.push('/(tabs)/result')}>
              <AppText style={[styles.secondaryButtonText, { color: colors.text }]}>{STR.home.result}</AppText>
            </Pressable>
          </View>
        ) : null}

        {!loading && !loadError ? (
          <View style={[styles.purchaseCard, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <View style={styles.purchaseHeader}>
              <AppText style={[styles.purchaseTitle, { color: colors.text }]}>{copy.removeAdsTitle}</AppText>
              <AppText style={[styles.purchasePrice, { color: colors.text }]}>{removeAdsPriceLabel}</AppText>
            </View>
            <AppText style={[styles.purchaseDesc, { color: colors.muted }]}>{copy.removeAdsDesc}</AppText>
            <Pressable
              style={[styles.purchaseButton, { borderColor: colors.border, backgroundColor: removeAds ? colors.surface : colors.text }]}
              disabled={purchaseLoading}
              onPress={onPressRemoveAds}>
              <AppText style={[styles.purchaseButtonText, { color: removeAds ? colors.text : colors.bg }]}>
                {removeAds ? copy.purchased : purchaseLoading ? copy.processing : copy.buy}
              </AppText>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
      <BottomBanner hidden={loading || Boolean(loadError)} />

      <AchievementModal
        visible={achievementVisible}
        items={achievementItems}
        unlockedCount={unlockedCount}
        onClose={() => setAchievementVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    padding: 20,
    paddingTop: 8,
    gap: 14,
  },
  header: {
    gap: 10,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
  },
  copy: {
    fontWeight: '600',
  },
  progressTrack: {
    width: '100%',
    height: 12,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  todayCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  todayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  todayTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  todaySubtitle: {
    fontWeight: '600',
  },
  todayStreak: {
    fontWeight: '700',
    fontSize: 12,
  },
  todayBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  todayBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  todayDoneChip: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  todayDoneText: {
    fontSize: 11,
    fontWeight: '800',
  },
  cards: {
    gap: 12,
  },
  errorWrap: {
    gap: 10,
    alignItems: 'flex-start',
  },
  errorText: {
    color: '#dc2626',
    fontWeight: '700',
  },
  retryButton: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  retryText: {
    fontWeight: '700',
  },
  achievementCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  achievementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  achievementTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  achievementMeta: {
    fontSize: 12,
    fontWeight: '700',
  },
  achievementEmpty: {
    fontSize: 13,
    lineHeight: 20,
  },
  achievementList: {
    gap: 8,
  },
  achievementRow: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 2,
  },
  achievementRowTitle: {
    fontWeight: '800',
  },
  achievementRowDate: {
    fontSize: 12,
  },
  achievementButton: {
    borderWidth: 1,
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 10,
  },
  achievementButtonText: {
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryButton: {
    flex: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  primaryButtonText: {
    fontWeight: '800',
  },
  secondaryButton: {
    width: 112,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  secondaryButtonText: {
    fontWeight: '800',
  },
  purchaseCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  purchaseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  purchaseTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  purchasePrice: {
    fontWeight: '800',
  },
  purchaseDesc: {
    fontSize: 13,
    lineHeight: 20,
  },
  purchaseButton: {
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  purchaseButtonText: {
    fontWeight: '800',
  },
  pressed: {
    transform: [{ scale: 0.99 }],
  },
});
