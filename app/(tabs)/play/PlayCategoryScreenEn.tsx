import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { LetterKeyboard } from '@/components/LetterKeyboard';
import { AchievementUnlockedModal } from '@/components/modals/AchievementUnlockedModal';
import { HelpModal } from '@/components/modals/HelpModal';
import { IntroModal } from '@/components/modals/IntroModal';
import { OnboardingModal } from '@/components/modals/OnboardingModal';
import { PlaySettingsModal } from '@/components/modals/PlaySettingsModal';
import { PuzzleResultModal } from '@/components/modals/PuzzleResultModal';
import { usePreferences } from '@/components/providers/preferences-provider';
import { useAppTheme } from '@/components/providers/theme-provider';
import { useToast } from '@/components/providers/toast-provider';
import { PuzzleGrid } from '@/components/PuzzleGrid';
import { useBilling } from '@/hooks/useBilling';
import { createInterstitialAd, type InterstitialAdController } from '@/lib/ads/interstitial';
import { maybeShowInterstitialAfterPuzzle } from '@/lib/ads/interstitialPolicy';
import { createRewardedHintAd, type RewardedHintAdController } from '@/lib/ads/rewarded';
import { ACHIEVEMENTS, type AchievementDefinition, type AchievementKey } from '@/lib/achievements/definitions';
import { evaluateAchievements } from '@/lib/achievements/evaluate';
import { getWordPoolBySlug } from '@/data/words';
import { getTodayKeyLocal, getTodayKeySeoul } from '@/lib/daily/seed';
import { judgeJamo } from '@/lib/hangul/judge';
import { buildPuzzleMetaFromEntry, getDailyPuzzleBySlugAndQuestion } from '@/lib/puzzle/game';
import * as PlayGames from '@/lib/playgames/index';
import { increment, unlock } from '@/lib/achievements/localStore';
import { loadDailyState, saveDailyState } from '@/lib/storage/dailyState';
import { updateStreakOnDailySuccess, type DailyStreakState } from '@/lib/storage/dailyStreak';
import { loadKordlePrefs, loadKordleStats, patchKordlePrefs, saveKordleStats } from '@/lib/storage/prefs';
import type { KordlePrefs, KordleStats } from '@/types/prefs';
import { COLS, ROWS } from '@/types/puzzle';
import type { CellState, DailyState, KeyState, PlayCategorySlug, PuzzleCategory, PuzzleRowState, PuzzleState } from '@/types/puzzle';
import { normalizeEnglishGuess } from '@/utils/english';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

const INTRO_TEXT_BY_SLUG: Partial<Record<PlayCategorySlug, string>> = {
  today: 'The daily puzzle refreshes when the date changes.',
  basic: 'A friendly set of familiar words to warm up your session.',
  trivia: 'A slightly broader vocabulary set with light topic guidance.',
  initial: 'A nature themed set with clear, readable words.',
  hard: 'Hard mode removes hints and uses tougher abstract words.',
  idiom: 'Expert mode uses sharper vocabulary and clue-first solving.',
};

const SUBTITLE_BY_SLUG: Partial<Record<PlayCategorySlug, string>> = {
  today: 'A fresh puzzle for today',
};

const NORMAL_HINT_MIN_WRONG_ATTEMPTS = 2;
const REWARD_HINT_MIN_WRONG_ATTEMPTS = 3;
const QUESTIONS_PER_CATEGORY = 3;
const CONFETTI_COLORS = ['#22c55e', '#38bdf8', '#f59e0b', '#ef4444', '#a855f7', '#10b981'];
const CONFETTI_COUNT = 18;

const DEFAULT_PREFS: KordlePrefs = {
  hardMode: false,
  highContrast: false,
  includeLink: false,
  includeStreak: false,
  stealthMode: false,
  onboardingSeen: false,
  reviewAsked: false,
  reviewNeverAskAgain: false,
  firstSolveNotifPrompted: false,
};

const DEFAULT_STATS: KordleStats = {
  totalPlayed: 0,
  totalSolved: 0,
  currentStreak: 0,
  maxStreak: 0,
  perCategory: {},
};

const KEY_PRIORITY: Record<KeyState, number> = { unused: 0, absent: 1, present: 2, correct: 3 };
const HINT_IDS = ['A', 'B', 'C', 'D', 'E'] as const;

type HintId = (typeof HINT_IDS)[number];
type FinishAction = 'quit' | 'next';

type HintCandidate = {
  id: HintId;
  message: string;
  revealIndex?: number;
  kind?: 'meaning' | 'first' | 'include' | 'last' | 'meta';
};

type ConfettiPiece = {
  id: number;
  x: number;
  y: number;
  rotate: number;
  size: number;
  color: string;
};

function isCategory(value: string | undefined): value is PlayCategorySlug {
  return value === 'today' || value === 'basic' || value === 'trivia' || value === 'initial' || value === 'hard' || value === 'idiom';
}

function resolvePuzzleCategory(category: PlayCategorySlug): PuzzleCategory {
  return category === 'today' ? 'basic' : category;
}

function getIntroHiddenStorageKey(categorySlug: PlayCategorySlug): string {
  return `intro:hidden:${categorySlug}`;
}

function parseQuestionParam(value: string | undefined, categorySlug: PlayCategorySlug): number {
  if (categorySlug === 'today') return 1;
  const parsed = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > QUESTIONS_PER_CATEGORY) return 1;
  return parsed;
}

function createDefaultPuzzleState(): PuzzleState {
  return {
    status: 'unplayed',
    attemptsUsed: 0,
    maxAttempts: ROWS,
    solved: false,
    currentPuzzleId: undefined,
    guesses: [],
    hintUsed: false,
    hintRevealedIndex: undefined,
    wrongAttempts: 0,
    weakHintStep: 0,
    rewardHintUsed: false,
    usedHints: [],
  };
}

function hasInvalidLoadedState(state: PuzzleState, answerLength: number): boolean {
  const invalidGuessLength = state.guesses.some((guess) => normalizeEnglishGuess(guess, answerLength) !== guess);
  const invalidAttempts = state.attemptsUsed !== state.guesses.length;
  const ghostGuess = state.status === 'unplayed' && state.guesses.length > 0;
  const invalidHintIndex = typeof state.hintRevealedIndex === 'number' && (state.hintRevealedIndex < 0 || state.hintRevealedIndex >= answerLength);
  const invalidWrongAttempts = state.wrongAttempts < 0 || state.wrongAttempts > state.guesses.length;
  const invalidWeakHintStep = state.weakHintStep !== 0 && state.weakHintStep !== 1 && state.weakHintStep !== 2;
  const invalidRewardHintUsed = typeof state.rewardHintUsed !== 'boolean';
  const invalidUsedHints = !Array.isArray(state.usedHints) || state.usedHints.some((hint) => !HINT_IDS.includes(hint as HintId));
  const staleHint = state.status === 'unplayed' && (state.hintUsed || typeof state.hintRevealedIndex === 'number');

  return invalidGuessLength || invalidAttempts || ghostGuess || invalidHintIndex || invalidWrongAttempts || invalidWeakHintStep || invalidRewardHintUsed || invalidUsedHints || staleHint;
}

function getCategoryStateBySelected(state: DailyState, selected: PlayCategorySlug): PuzzleState {
  const key = resolvePuzzleCategory(selected);
  return state.categories[key] ?? createDefaultPuzzleState();
}

function setCategoryStateBySelected(state: DailyState, selected: PlayCategorySlug, next: PuzzleState): DailyState {
  const key = resolvePuzzleCategory(selected);
  return {
    ...state,
    categories: {
      ...state.categories,
      [key]: next,
    },
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function makeConfettiPieces(): ConfettiPiece[] {
  return Array.from({ length: CONFETTI_COUNT }, (_, index) => ({
    id: index,
    x: (Math.random() - 0.5) * 280,
    y: 80 + Math.random() * 260,
    rotate: (Math.random() - 0.5) * 540,
    size: 6 + Math.round(Math.random() * 5),
    color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
  }));
}

function makeSlots(length: number, answer: string[], revealIndexes: number[] = []): string[] {
  const slots = Array.from({ length }, () => '');
  revealIndexes.forEach((index) => {
    if (index >= 0 && index < length && answer[index]) {
      slots[index] = answer[index];
    }
  });
  return slots;
}

function mergeKeyStateMap(prev: Record<string, KeyState>, guess: string, cells: CellState[]): Record<string, KeyState> {
  const next = { ...prev };
  Array.from(guess).forEach((char, idx) => {
    const cell = cells[idx];
    const candidate: KeyState = cell === 'correct' ? 'correct' : cell === 'present' ? 'present' : cell === 'absent' ? 'absent' : 'unused';
    if (candidate === 'unused') return;

    const current = next[char] ?? 'unused';
    if (KEY_PRIORITY[candidate] > KEY_PRIORITY[current]) next[char] = candidate;
  });
  return next;
}

function isSubmittedRow(row: PuzzleRowState): boolean {
  if (row.submitted) return true;
  return row.cells.some((c) => c === 'correct' || c === 'present' || c === 'absent');
}

function normalizeUsedHints(usedHints: string[] | undefined): HintId[] {
  if (!Array.isArray(usedHints)) return [];
  return usedHints.filter((hint): hint is HintId => HINT_IDS.includes(hint as HintId));
}

function getRevealIndexesByUsedHints(params: {
  usedHints: HintId[];
  answerLength: number;
  legacyHintIndex?: number;
  category?: PuzzleCategory;
}): number[] {
  const indexes = new Set<number>();

  if (typeof params.legacyHintIndex === 'number') {
    indexes.add(params.legacyHintIndex);
  }

  if (params.category === 'idiom') {
    if (params.usedHints.includes('B')) indexes.add(0);
    if (params.usedHints.includes('D')) indexes.add(Math.max(0, params.answerLength - 1));
  } else {
    if (params.usedHints.includes('A')) indexes.add(0);
    if (params.usedHints.includes('B')) indexes.add(Math.max(0, params.answerLength - 1));
  }

  return Array.from(indexes).filter((index) => index >= 0 && index < params.answerLength);
}

function pickRandomEntry<T>(items: T[]): T | undefined {
  if (items.length === 0) return undefined;
  return items[Math.floor(Math.random() * items.length)];
}

function countVowels(word: string): number {
  return Array.from(word).filter((char) => 'AEIOU'.includes(char)).length;
}
export default function PlayCategoryScreenEn() {
  const router = useRouter();
  const { showToast } = useToast();
  const { mode, setThemeMode } = useAppTheme();
  const { prefs: appPrefs, setHapticsEnabled } = usePreferences();
  const { removeAds, ready: billingReady } = useBilling();
  const insets = useSafeAreaInsets();
  const colors = useAppColors();

  const { category, question } = useLocalSearchParams<{ category?: string; question?: string }>();
  const selectedCategory: PlayCategorySlug = isCategory(category) ? category : 'basic';
  const isTodayMode = selectedCategory === 'today';
  const questionIndex = parseQuestionParam(question, selectedCategory);
  const isLastQuestion = isTodayMode || questionIndex >= QUESTIONS_PER_CATEGORY;
  const puzzleCategory = resolvePuzzleCategory(selectedCategory);

  const [todayKey, setTodayKey] = useState('');
  const [dailyState, setDailyState] = useState<DailyState | null>(null);
  const [prefs, setPrefs] = useState<KordlePrefs>(DEFAULT_PREFS);
  const [stats, setStats] = useState<KordleStats>(DEFAULT_STATS);

  const [answerJamo, setAnswerJamo] = useState<string[]>([]);
  const [answerWord, setAnswerWord] = useState('');
  const [allowJamoSet, setAllowJamoSet] = useState<Set<string>>(new Set());
  const [label, setLabel] = useState('');
  const [topic, setTopic] = useState<string | undefined>(undefined);
  const [expertMeaningHint, setExpertMeaningHint] = useState<string | undefined>(undefined);

  const [rows, setRows] = useState<PuzzleRowState[]>([]);
  const [slots, setSlots] = useState<string[]>([]);
  const [keyStateMap, setKeyStateMap] = useState<Record<string, KeyState>>({});

  const [loading, setLoading] = useState(true);
  const [currentHintText, setCurrentHintText] = useState('');
  const [revealRowIndex, setRevealRowIndex] = useState<number | null>(null);
  const [revealTick, setRevealTick] = useState(0);
  const [invalidTick, setInvalidTick] = useState(0);
  const [isRevealing, setIsRevealing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [introModalVisible, setIntroModalVisible] = useState(false);
  const [helpVisible, setHelpVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [onboardingVisible, setOnboardingVisible] = useState(false);
  const [achievementQueue, setAchievementQueue] = useState<AchievementDefinition[]>([]);
  const [currentAchievement, setCurrentAchievement] = useState<AchievementDefinition | null>(null);
  const [resultModalVisible, setResultModalVisible] = useState(false);
  const [finishActionLoading, setFinishActionLoading] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [dailyStreakState, setDailyStreakState] = useState<DailyStreakState | null>(null);
  const [dailyBestUpdated, setDailyBestUpdated] = useState(false);

  const [middleHeight, setMiddleHeight] = useState(0);
  const [bottomHeight, setBottomHeight] = useState(0);
  const [hintAreaHeight, setHintAreaHeight] = useState(0);

  const shake = useMemo(() => new Animated.Value(0), []);
  const pendingRevealRef = useRef<{ guess: string; cells: CellState[] } | null>(null);
  const revealUnlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAchievementRunRef = useRef<string | null>(null);
  const rewardedHintAdRef = useRef<RewardedHintAdController | null>(null);
  const interstitialAdRef = useRef<InterstitialAdController | null>(null);
  const rewardHintInFlightRef = useRef(false);
  const finishActionInFlightRef = useRef(false);
  const finishModalShownRef = useRef(false);
  const isMountedRef = useRef(true);
  const dailyStateRef = useRef<DailyState | null>(null);
  const confettiAnim = useRef(new Animated.Value(0)).current;
  const confettiPieces = useMemo(() => makeConfettiPieces(), []);

  const introText = INTRO_TEXT_BY_SLUG[selectedCategory];
  const storageScopeMap = useMemo(() => (isTodayMode ? ({ basic: 'today' } as const) : undefined), [isTodayMode]);

  const enqueueAchievements = useCallback(
    (items: AchievementDefinition[]) => {
      if (items.length === 0) return;
      setAchievementQueue((prev) => [...prev, ...items]);
      items.forEach((item) => showToast(`Achievement unlocked: ${item.title}`));
    },
    [showToast]
  );

  const handleCloseAchievementModal = useCallback(() => {
    setCurrentAchievement(null);
  }, []);

  useEffect(() => {
    dailyStateRef.current = dailyState;
  }, [dailyState]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (revealUnlockTimerRef.current) {
        clearTimeout(revealUnlockTimerRef.current);
        revealUnlockTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const rewarded = createRewardedHintAd({
      onLoaded: () => {
        if (__DEV__) console.log('[rewarded-ad] loaded');
      },
      onLoadFailed: (error) => {
        if (__DEV__) console.warn('[rewarded-ad] load/show failed:', error);
      },
      onEarnedReward: () => {
        if (__DEV__) console.log('[rewarded-ad] earned reward');
      },
      onClosed: (earned) => {
        if (__DEV__) console.log(`[rewarded-ad] closed (earned=${earned})`);
      },
    });

    rewardedHintAdRef.current = rewarded;
    rewarded.preload();

    return () => {
      if (rewardedHintAdRef.current === rewarded) rewardedHintAdRef.current = null;
      rewarded.destroy();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const interstitial = createInterstitialAd({
      onLoaded: () => {
        if (__DEV__) console.log('[interstitial-ad] loaded');
      },
      onLoadFailed: (error) => {
        if (__DEV__) console.warn('[interstitial-ad] load/show failed:', error);
      },
      onClosed: () => {
        if (__DEV__) console.log('[interstitial-ad] closed');
      },
    });

    interstitialAdRef.current = interstitial;
    interstitial.preload();

    return () => {
      if (interstitialAdRef.current === interstitial) interstitialAdRef.current = null;
      interstitial.destroy();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;

      const load = async () => {
        setLoading(true);
        setRows([]);
        setSlots([]);
        setKeyStateMap({});
        setRevealRowIndex(null);
        setRevealTick(0);
        setIsRevealing(false);
        setIsSubmitting(false);
        setCurrentHintText('');
        setResultModalVisible(false);
        setFinishActionLoading(false);
        setShowConfetti(false);
        setDailyStreakState(null);
        setDailyBestUpdated(false);
        confettiAnim.stopAnimation();
        confettiAnim.setValue(0);
        pendingRevealRef.current = null;
        if (revealUnlockTimerRef.current) {
          clearTimeout(revealUnlockTimerRef.current);
          revealUnlockTimerRef.current = null;
        }
        lastAchievementRunRef.current = null;
        rewardHintInFlightRef.current = false;
        finishModalShownRef.current = false;

        const key = isTodayMode ? getTodayKeyLocal() : getTodayKeySeoul();
        const categoryQuestionIndexes = isTodayMode ? [1] : Array.from({ length: QUESTIONS_PER_CATEGORY }, (_, index) => index + 1);
        const [statesByQuestion, loadedPrefs, loadedStats] = await Promise.all([
          Promise.all(categoryQuestionIndexes.map((idx) => loadDailyState(key, storageScopeMap, idx))),
          loadKordlePrefs(),
          loadKordleStats(),
        ]);

        const currentQuestionPos = Math.max(0, categoryQuestionIndexes.indexOf(questionIndex));
        const state = statesByQuestion[currentQuestionPos] ?? (await loadDailyState(key, storageScopeMap, questionIndex));

        let normalizedState = state;
        let activePuzzleState = getCategoryStateBySelected(normalizedState, selectedCategory);
        let puzzle = getDailyPuzzleBySlugAndQuestion(selectedCategory, questionIndex, key);

        if (!isTodayMode) {
          const pool = getWordPoolBySlug(selectedCategory);
          const occupiedPuzzleIds = new Set<string>();
          statesByQuestion.forEach((daily, index) => {
            if (index === currentQuestionPos) return;
            const categoryState = getCategoryStateBySelected(daily, selectedCategory);
            if (categoryState.currentPuzzleId) occupiedPuzzleIds.add(categoryState.currentPuzzleId);
          });

          let selectedEntry = activePuzzleState.currentPuzzleId ? pool.find((entry) => entry.id === activePuzzleState.currentPuzzleId) : undefined;
          if (!selectedEntry) {
            const unsolvedPool = pool.filter((entry) => !occupiedPuzzleIds.has(entry.id));
            selectedEntry = pickRandomEntry(unsolvedPool.length > 0 ? unsolvedPool : pool) ?? { id: 'fallback-basic', word: 'APPLE', allow: true };
            activePuzzleState = {
              ...activePuzzleState,
              currentPuzzleId: selectedEntry.id,
            };
            normalizedState = setCategoryStateBySelected(normalizedState, selectedCategory, activePuzzleState);
            await saveDailyState(key, normalizedState, storageScopeMap, questionIndex);
          }

          puzzle = buildPuzzleMetaFromEntry(selectedCategory, selectedEntry);
        }

        if (hasInvalidLoadedState(activePuzzleState, puzzle.answerJamo.length)) {
          const reset: PuzzleState = {
            ...createDefaultPuzzleState(),
            currentPuzzleId: activePuzzleState.currentPuzzleId,
          };
          normalizedState = setCategoryStateBySelected(normalizedState, selectedCategory, reset);
          activePuzzleState = reset;
          await saveDailyState(key, normalizedState, storageScopeMap, questionIndex);
        }

        const guessedRows: PuzzleRowState[] = activePuzzleState.guesses.map((guess) => ({
          guess,
          cells: judgeJamo(Array.from(guess), puzzle.answerJamo),
          submitted: true,
        }));

        const attemptsDerived = guessedRows.filter(isSubmittedRow).length;
        const correctedWrongAttempts = Math.min(activePuzzleState.wrongAttempts, attemptsDerived);
        if (attemptsDerived !== activePuzzleState.attemptsUsed || correctedWrongAttempts !== activePuzzleState.wrongAttempts) {
          const corrected: PuzzleState = {
            ...activePuzzleState,
            attemptsUsed: attemptsDerived,
            wrongAttempts: correctedWrongAttempts,
          };
          normalizedState = setCategoryStateBySelected(normalizedState, selectedCategory, corrected);
          activePuzzleState = corrected;
          await saveDailyState(key, normalizedState, storageScopeMap, questionIndex);
        }

        if (!mounted) return;

        setTodayKey(key);
        setDailyState(normalizedState);
        setPrefs(loadedPrefs);
        setStats(loadedStats);
        setAnswerJamo(puzzle.answerJamo);
        setAnswerWord(puzzle.word);
        setAllowJamoSet(puzzle.allowJamoSet);
        setLabel(puzzle.label);
        setTopic(puzzle.topic);
        setExpertMeaningHint(puzzleCategory === 'idiom' ? puzzle.hint : undefined);
        setRows(guessedRows);
        setKeyStateMap(guessedRows.reduce<Record<string, KeyState>>((acc, row) => mergeKeyStateMap(acc, row.guess, row.cells), {}));

        const usedHints = normalizeUsedHints(activePuzzleState.usedHints);
        const revealIndexes =
          activePuzzleState.status !== 'unplayed'
            ? getRevealIndexesByUsedHints({
                usedHints,
                answerLength: puzzle.answerJamo.length,
                legacyHintIndex: activePuzzleState.hintRevealedIndex,
                category: puzzleCategory,
              })
            : [];
        setSlots(makeSlots(puzzle.answerJamo.length, puzzle.answerJamo, revealIndexes));

        if (!loadedPrefs.onboardingSeen) setOnboardingVisible(true);
        setLoading(false);
      };

      void load();

      return () => {
        mounted = false;
      };
    }, [confettiAnim, isTodayMode, puzzleCategory, questionIndex, selectedCategory, storageScopeMap])
  );

  useEffect(() => {
    if (currentAchievement || achievementQueue.length === 0) return;
    setCurrentAchievement(achievementQueue[0]);
    setAchievementQueue((prev) => prev.slice(1));
  }, [achievementQueue, currentAchievement]);

  const attempts = rows.filter(isSubmittedRow).length;
  const solved = rows.some((r) => r.cells.every((c) => c === 'correct'));
  const failed = !solved && attempts >= ROWS;
  const finished = solved || failed;
  const categoryCompleted = solved && isLastQuestion && !isTodayMode;
  const activeRowIndex = Math.min(attempts, ROWS - 1);
  const inputLocked = loading || finished || isRevealing || isSubmitting;
  const answerLength = answerJamo.length > 0 ? answerJamo.length : COLS;
  const currentPuzzleState = dailyState ? getCategoryStateBySelected(dailyState, selectedCategory) : createDefaultPuzzleState();
  const lockedRevealIndexes = useMemo(() => {
    const usedHints = normalizeUsedHints(currentPuzzleState.usedHints);
    const revealIndexes = getRevealIndexesByUsedHints({
      usedHints,
      answerLength,
      legacyHintIndex: currentPuzzleState.hintRevealedIndex,
      category: puzzleCategory,
    });
    return new Set<number>(revealIndexes);
  }, [answerLength, currentPuzzleState.hintRevealedIndex, currentPuzzleState.usedHints, puzzleCategory]);

  const currentGuess = slots.join('');
  const hasEmptySlot = slots.length !== answerLength || slots.includes('');

  useEffect(() => {
    if (!finished) {
      finishModalShownRef.current = false;
      setResultModalVisible(false);
      return;
    }
    if (finishModalShownRef.current) return;

    finishModalShownRef.current = true;
    setResultModalVisible(true);

    if (solved) {
      setShowConfetti(true);
      confettiAnim.stopAnimation();
      confettiAnim.setValue(0);
      Animated.timing(confettiAnim, {
        toValue: 1,
        duration: 900,
        useNativeDriver: true,
      }).start(() => setShowConfetti(false));
    }
    if (isTodayMode && solved) {
      void (async () => {
        const streakUpdate = await updateStreakOnDailySuccess();
        if (!isMountedRef.current) return;
        setDailyStreakState(streakUpdate.state);
        setDailyBestUpdated(streakUpdate.isBestUpdated);

        if (!streakUpdate.changed) return;

        if (streakUpdate.isBestUpdated) {
          showToast(`New best streak! ${streakUpdate.state.bestStreak} days in a row`);
        } else {
          showToast(`${streakUpdate.state.currentStreak} day streak active`);
        }
      })();
    } else if (categoryCompleted) {
      showToast('Category complete!');
    }
  }, [categoryCompleted, confettiAnim, finished, isTodayMode, showToast, solved]);

  const bottomSafePadding = insets.bottom + 8;
  const minGrid = ROWS * 32 + 3 * (ROWS - 1);
  const middleVerticalPadding = 16;
  const gridReservedHeights = hintAreaHeight + middleVerticalPadding + 16;
  const availableGridHeight = Math.max(minGrid, middleHeight - gridReservedHeights);
  const provisionalTile = clamp((availableGridHeight - 5 * (ROWS - 1)) / ROWS, 24, 56);
  const dynamicGap = provisionalTile >= 50 ? 6 : provisionalTile >= 42 ? 5 : 4;
  const dynamicTileSize = clamp((availableGridHeight - dynamicGap * (ROWS - 1)) / ROWS, 24, 56);

  const shakeGrid = () => {
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: 1, duration: 45, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -1, duration: 45, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 1, duration: 45, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 45, useNativeDriver: true }),
    ]).start();
  };
  const persist = async (
    nextRows: PuzzleRowState[],
    options?: {
      hintUsed?: boolean;
      hintIndex?: number;
      finishedState?: 'solved' | 'failed' | 'in_progress';
      wrongAttempts?: number;
      weakHintStep?: 0 | 1 | 2;
      rewardHintUsed?: boolean;
      usedHints?: HintId[];
    }
  ) => {
    const baseState = dailyStateRef.current;
    if (!baseState || !todayKey) return;

    const nextAttempts = nextRows.filter(isSubmittedRow).length;
    const nextSolved = nextRows.some((r) => r.cells.every((c) => c === 'correct'));
    const nextFailed = !nextSolved && nextAttempts >= ROWS;

    const prev = getCategoryStateBySelected(baseState, selectedCategory);
    const status =
      options?.finishedState ??
      (nextSolved ? 'solved' : nextFailed ? 'failed' : nextAttempts > 0 ? 'in_progress' : 'unplayed');

    const nextPuzzleState: PuzzleState = {
      ...prev,
      status,
      attemptsUsed: nextAttempts,
      solved: status === 'solved',
      guesses: nextRows.map((x) => x.guess),
      hintUsed: options?.hintUsed ?? prev.hintUsed,
      hintRevealedIndex: options?.hintIndex ?? prev.hintRevealedIndex,
      wrongAttempts: options?.wrongAttempts ?? prev.wrongAttempts,
      weakHintStep: options?.weakHintStep ?? prev.weakHintStep,
      rewardHintUsed: options?.rewardHintUsed ?? prev.rewardHintUsed,
      usedHints: options?.usedHints ?? prev.usedHints,
    };

    const nextState = setCategoryStateBySelected(baseState, selectedCategory, nextPuzzleState);

    setDailyState(nextState);
    dailyStateRef.current = nextState;
    await saveDailyState(todayKey, nextState, storageScopeMap, questionIndex);

    const effectiveHintUsed = options?.hintUsed ?? prev.hintUsed;
    const effectiveRewardHintUsed = options?.rewardHintUsed ?? prev.rewardHintUsed;

    if (status === 'solved' || status === 'failed') {
      const nextStats: KordleStats = {
        ...stats,
        totalPlayed: stats.totalPlayed + 1,
        totalSolved: status === 'solved' ? stats.totalSolved + 1 : stats.totalSolved,
        currentStreak: status === 'solved' ? stats.currentStreak + 1 : 0,
        maxStreak: status === 'solved' ? Math.max(stats.maxStreak, stats.currentStreak + 1) : stats.maxStreak,
        perCategory: {
          ...stats.perCategory,
          [selectedCategory]: {
            played: (stats.perCategory[selectedCategory]?.played ?? 0) + 1,
            solved: (stats.perCategory[selectedCategory]?.solved ?? 0) + (status === 'solved' ? 1 : 0),
          },
        },
      };
      setStats(nextStats);
      await saveKordleStats(nextStats);

      const runKey = `${todayKey}:${selectedCategory}:${questionIndex}:${status}:${nextAttempts}`;
      if (lastAchievementRunRef.current === runKey) return;
      lastAchievementRunRef.current = runKey;

      const evaluated = evaluateAchievements({
        didWin: status === 'solved',
        didFinish: true,
        attemptsUsed: nextAttempts,
        hintUsed: effectiveHintUsed,
        rewardHintUsed: effectiveRewardHintUsed,
        category: selectedCategory,
        streak: nextStats.currentStreak,
        totalClearsBefore: stats.totalSolved,
      });

      const newlyUnlocked = new Set<AchievementKey>();
      const signInResult = await PlayGames.signIn();
      const canSyncPlayGames = Platform.OS === 'android' && signInResult.authenticated;

      for (const key of evaluated.newlyUnlockedKeys) {
        const changed = await unlock(key);
        if (changed) {
          newlyUnlocked.add(key);
          const playGamesId = ACHIEVEMENTS[key].playGamesId;
          if (canSyncPlayGames && playGamesId) {
            await PlayGames.unlock(playGamesId);
          }
        }
      }

      for (const key of evaluated.newlyProgressedKeys) {
        const result = await increment(key, 1);
        const playGamesId = ACHIEVEMENTS[key].playGamesId;
        if (canSyncPlayGames && playGamesId && result.progressed) {
          await PlayGames.increment(playGamesId, 1);
        }
        if (result.unlockedNow) {
          newlyUnlocked.add(key);
          if (canSyncPlayGames && playGamesId) {
            await PlayGames.unlock(playGamesId);
          }
        }
      }

      enqueueAchievements(Array.from(newlyUnlocked).map((key) => ACHIEVEMENTS[key]));
    }
  };

  const handleKeyPress = (key: string) => {
    if (inputLocked) return;

    setSlots((prev) => {
      const nextKey = key.toUpperCase();
      if (!/^[A-Z]$/.test(nextKey)) return prev;

      const firstEmptyIndex = prev.findIndex((value) => value === '');
      if (firstEmptyIndex < 0) return prev;

      const next = [...prev];
      next[firstEmptyIndex] = nextKey;
      return next;
    });
  };

  const handleDelete = () => {
    if (inputLocked) return;

    setSlots((prev) => {
      let lastIndex = -1;
      for (let index = prev.length - 1; index >= 0; index -= 1) {
        if (prev[index] === '' || lockedRevealIndexes.has(index)) continue;
        lastIndex = index;
        break;
      }
      if (lastIndex < 0) return prev;
      const next = [...prev];
      next[lastIndex] = '';
      return next;
    });
  };

  const handleEnter = async () => {
    if (inputLocked) return;
    if (hasEmptySlot) {
      shakeGrid();
      setInvalidTick((value) => value + 1);
      showToast(STR.play.toastNeedMoreLetters);
      return;
    }

    const guessCanon = normalizeEnglishGuess(slots.join(''), answerLength);
    if (!guessCanon) {
      shakeGrid();
      setInvalidTick((value) => value + 1);
      return;
    }

    if (allowJamoSet.size > 0 && !allowJamoSet.has(guessCanon)) {
      shakeGrid();
      setInvalidTick((value) => value + 1);
      showToast(STR.play.toastNotInDictionary);
      return;
    }

    const submitGuess = async () => {
      const cells = judgeJamo(Array.from(guessCanon), answerJamo);
      const nextRows = [...rows, { guess: guessCanon, cells, submitted: true }];
      const didWin = cells.every((cell) => cell === 'correct');
      const prevWrongAttempts = currentPuzzleState.wrongAttempts;
      const nextWrongAttempts = didWin ? prevWrongAttempts : prevWrongAttempts + 1;

      setRows(nextRows);
      setIsRevealing(true);
      if (revealUnlockTimerRef.current) clearTimeout(revealUnlockTimerRef.current);
      revealUnlockTimerRef.current = setTimeout(() => {
        setIsRevealing(false);
        revealUnlockTimerRef.current = null;
      }, 1200);
      setRevealRowIndex(nextRows.length - 1);
      setRevealTick((value) => value + 1);
      pendingRevealRef.current = { guess: guessCanon, cells };

      const currentState = dailyState ? getCategoryStateBySelected(dailyState, selectedCategory) : createDefaultPuzzleState();
      const revealIndexes = getRevealIndexesByUsedHints({
        usedHints: normalizeUsedHints(currentState.usedHints),
        answerLength,
        legacyHintIndex: currentState.hintRevealedIndex,
        category: puzzleCategory,
      });
      setSlots(makeSlots(answerLength, answerJamo, revealIndexes));

      if (didWin) {
        await persist(nextRows, { finishedState: 'solved', wrongAttempts: nextWrongAttempts });
      } else if (nextRows.filter(isSubmittedRow).length >= ROWS) {
        await persist(nextRows, { finishedState: 'failed', wrongAttempts: nextWrongAttempts });
      } else {
        await persist(nextRows, { finishedState: 'in_progress', wrongAttempts: nextWrongAttempts });
      }
    };

    setIsSubmitting(true);
    try {
      await submitGuess();
    } finally {
      setIsSubmitting(false);
    }
  };

  const onRevealEnd = useCallback(() => {
    const pending = pendingRevealRef.current;
    if (pending) {
      setKeyStateMap((prev) => mergeKeyStateMap(prev, pending.guess, pending.cells));
      pendingRevealRef.current = null;
    }
    if (revealUnlockTimerRef.current) {
      clearTimeout(revealUnlockTimerRef.current);
      revealUnlockTimerRef.current = null;
    }
    setIsRevealing(false);
  }, []);

  const buildHintCandidates = useCallback((): HintCandidate[] => {
    const firstChar = answerJamo[0] ?? '';
    const lastChar = answerJamo[answerJamo.length - 1] ?? '';
    const includeChar = answerJamo[Math.min(1, Math.max(0, answerJamo.length - 1))] ?? firstChar;
    const vowelCount = countVowels(answerWord);

    if (puzzleCategory === 'idiom') {
      return [
        {
          id: 'A',
          kind: 'meaning',
          message: `Meaning hint: ${expertMeaningHint ?? 'No meaning clue is available for this word.'}`,
        },
        {
          id: 'B',
          kind: 'first',
          revealIndex: 0,
          message: `Opening letter hint: The word begins with ${firstChar}.`,
        },
        {
          id: 'C',
          kind: 'include',
          message: `Contains hint: One of the inner letters is ${includeChar}.`,
        },
        {
          id: 'D',
          kind: 'last',
          revealIndex: Math.max(0, answerLength - 1),
          message: `Ending letter hint: The word closes with ${lastChar}.`,
        },
        {
          id: 'E',
          kind: 'meta',
          message: `Length hint: This word has ${answerLength} letters.`,
        },
      ];
    }

    return [
      {
        id: 'A',
        revealIndex: 0,
        message: `Hint A: The first letter is ${firstChar}.`,
      },
      {
        id: 'B',
        revealIndex: Math.max(0, answerLength - 1),
        message: `Hint B: The last letter is ${lastChar}.`,
      },
      {
        id: 'C',
        message: `Hint C: The word includes ${includeChar}.`,
      },
      {
        id: 'D',
        message: `Hint D: The word has ${answerLength} letters.`,
      },
      {
        id: 'E',
        message: `Hint E: It contains ${vowelCount} vowel${vowelCount === 1 ? '' : 's'}.`,
      },
    ];
  }, [answerJamo, answerLength, answerWord, expertMeaningHint, puzzleCategory]);

  async function grantRandomHint(mode: 'normal' | 'reward'): Promise<boolean> {
    if (inputLocked || !dailyState || puzzleCategory === 'hard') return false;

    const current = getCategoryStateBySelected(dailyState, selectedCategory);
    const usedHints = normalizeUsedHints(current.usedHints);
    const usedSet = new Set<HintId>(usedHints);
    const available = buildHintCandidates().filter((hint) => !usedSet.has(hint.id));

    if (available.length === 0) {
      Alert.alert('Hint', 'There are no hints left for this puzzle.', [{ text: STR.play.alertConfirm }]);
      return false;
    }

    let picked: HintCandidate;
    if (puzzleCategory === 'idiom') {
      if (mode === 'normal') {
        picked = available.find((hint) => hint.kind === 'meaning') ?? available.find((hint) => hint.kind === 'first') ?? available[0];
      } else {
        picked = available.find((hint) => hint.kind === 'meta') ?? available.find((hint) => hint.kind === 'include') ?? available[0];
      }
    } else if (mode === 'normal') {
      picked = available.find((hint) => hint.id === 'A') ?? available.find((hint) => hint.id === 'B') ?? available[0];
    } else {
      picked = available.find((hint) => hint.id === 'C') ?? available.find((hint) => hint.id === 'D') ?? available.find((hint) => hint.id === 'E') ?? available[0];
    }

    const nextUsedHints = [...usedHints, picked.id];
    const revealIndexes = getRevealIndexesByUsedHints({
      usedHints: nextUsedHints,
      answerLength,
      legacyHintIndex: current.hintRevealedIndex,
      category: puzzleCategory,
    });

    setSlots(makeSlots(answerLength, answerJamo, revealIndexes));
    setCurrentHintText(picked.message);

    await persist(rows, {
      finishedState: 'in_progress',
      hintUsed: mode === 'normal' ? true : current.hintUsed,
      rewardHintUsed: mode === 'reward' ? true : current.rewardHintUsed,
      hintIndex: revealIndexes[0],
      usedHints: nextUsedHints,
    });

    const justUnlockedKeys: AchievementKey[] = [];
    if (mode === 'normal') {
      const changed = await unlock('FIRST_HINT_USE');
      if (changed) justUnlockedKeys.push('FIRST_HINT_USE');
    }
    if (mode === 'reward') {
      const changed = await unlock('FIRST_REWARD_HINT_USE');
      if (changed) justUnlockedKeys.push('FIRST_REWARD_HINT_USE');
    }
    if (justUnlockedKeys.length > 0) {
      enqueueAchievements(justUnlockedKeys.map((key) => ACHIEVEMENTS[key]));
    }

    return true;
  }

  const onUseHint = async () => {
    if (inputLocked || !dailyState || puzzleCategory === 'hard') return;

    const current = getCategoryStateBySelected(dailyState, selectedCategory);
    if (current.wrongAttempts < NORMAL_HINT_MIN_WRONG_ATTEMPTS) {
      Alert.alert('Hint', `Normal hints unlock after ${NORMAL_HINT_MIN_WRONG_ATTEMPTS} wrong guesses.`, [{ text: STR.play.alertConfirm }]);
      return;
    }
    if (current.hintUsed) {
      Alert.alert('Hint', 'You already used the normal hint for this puzzle.', [{ text: STR.play.alertConfirm }]);
      return;
    }

    const granted = await grantRandomHint('normal');
    if (!granted) return;
    Alert.alert('Hint', 'A normal hint has been revealed.', [{ text: STR.play.alertConfirm }]);
  };
  const handleRewardHintPress = async () => {
    if (inputLocked || !dailyState || puzzleCategory === 'hard') return;

    const current = getCategoryStateBySelected(dailyState, selectedCategory);
    if (current.wrongAttempts < REWARD_HINT_MIN_WRONG_ATTEMPTS) {
      Alert.alert('Reward Hint', `Reward hints unlock after ${REWARD_HINT_MIN_WRONG_ATTEMPTS} wrong guesses.`, [{ text: STR.play.alertConfirm }]);
      return;
    }
    if (current.rewardHintUsed) {
      Alert.alert('Reward Hint', 'You already used the reward hint for this puzzle.', [{ text: STR.play.alertConfirm }]);
      return;
    }

    if (rewardHintInFlightRef.current) return;
    rewardHintInFlightRef.current = true;

    try {
      const rewarded = rewardedHintAdRef.current;
      if (!rewarded) {
        Alert.alert('Ad loading', 'The rewarded ad is not ready yet. Please try again in a moment.', [{ text: STR.play.alertConfirm }]);
        return;
      }

      const result = await rewarded.show();
      if (!isMountedRef.current) return;

      if (result === 'rewarded') {
        const granted = await grantRandomHint('reward');
        if (!granted) {
          Alert.alert('Reward Hint', 'The game will continue without a new hint.', [{ text: STR.play.alertConfirm }]);
        } else {
          Alert.alert('Reward Hint', 'A reward hint has been revealed.', [{ text: STR.play.alertConfirm }]);
        }
        return;
      }

      if (result === 'not_ready') {
        Alert.alert('Ad loading', 'The rewarded ad is not ready yet. Please try again in a moment.', [{ text: STR.play.alertConfirm }]);
        return;
      }

      if (result === 'closed') {
        Alert.alert('Reward Hint', 'Watch the rewarded ad through the end to unlock the hint.', [{ text: STR.play.alertConfirm }]);
        return;
      }

      Alert.alert('Ad error', 'The rewarded ad could not be loaded. The game will continue.', [{ text: STR.play.alertConfirm }]);
    } finally {
      rewardHintInFlightRef.current = false;
    }
  };

  const handleHintPress = () => {
    if (inputLocked) return;
    Alert.alert('Use hint', 'Would you like to use the normal hint?', [
      { text: STR.play.alertCancel, style: 'cancel' },
      { text: STR.play.alertUse, onPress: () => void onUseHint() },
    ]);
  };

  const runFinishAction = useCallback(
    async (action: FinishAction) => {
      if (!finished || finishActionInFlightRef.current) return;
      finishActionInFlightRef.current = true;
      setFinishActionLoading(true);
      setResultModalVisible(false);

      try {
        const interstitial = interstitialAdRef.current;
        await maybeShowInterstitialAfterPuzzle({
          removeAds: removeAds || !billingReady,
          showInterstitial: async () => {
            if (!interstitial) return 'not_ready';
            const result = await interstitial.show();
            if (result === 'failed') interstitial.preload();
            return result;
          },
        });
      } catch (error) {
        if (__DEV__) console.warn('[interstitial-ad] post-finish flow failed:', error);
      } finally {
        finishActionInFlightRef.current = false;
        setFinishActionLoading(false);
        if (action === 'quit' || isLastQuestion) {
          router.push('/(tabs)');
          return;
        }
        router.replace({
          pathname: '/(tabs)/play/[category]',
          params: { category: selectedCategory, question: String(questionIndex + 1) },
        });
      }
    },
    [billingReady, finished, isLastQuestion, questionIndex, removeAds, router, selectedCategory]
  );

  const handleQuit = useCallback(() => {
    void runFinishAction('quit');
  }, [runFinishAction]);

  const handleNextQuestion = useCallback(() => {
    void runFinishAction('next');
  }, [runFinishAction]);

  const finishOnboarding = async () => {
    const next = await patchKordlePrefs({ onboardingSeen: true });
    setPrefs(next);
    setOnboardingVisible(false);
  };

  const onHideIntroForever = async () => {
    await AsyncStorage.setItem(getIntroHiddenStorageKey(selectedCategory), 'true');
    setIntroModalVisible(false);
  };

  const shakeX = shake.interpolate({ inputRange: [-1, 0, 1], outputRange: [-8, 0, 8] });
  const categoryTitle = isTodayMode ? STR.todayPuzzle.title : label || STR.categoryTitle[puzzleCategory];
  const categoryDesc = isTodayMode ? SUBTITLE_BY_SLUG.today ?? STR.todayPuzzle.subtitle : STR.categoryDesc[puzzleCategory];
  const headerTitle = isTodayMode ? categoryTitle : `${categoryTitle} ${STR.play.puzzleTitleSuffix}`;
  const failedAnswerText = failed && answerWord ? `Answer: ${answerWord}` : '';
  const resultSubtitle = solved
    ? isTodayMode
      ? [
          STR.todayPuzzle.clearSubtitle,
          dailyStreakState ? `${dailyStreakState.currentStreak} day streak active` : null,
          dailyBestUpdated && dailyStreakState ? `New best: ${dailyStreakState.bestStreak} days` : null,
        ]
          .filter(Boolean)
          .join('\n')
      : categoryCompleted
        ? `You completed every puzzle in ${categoryTitle}.`
        : 'Ready for the next puzzle?'
    : `Answer: ${answerWord}`;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      <View style={styles.headerRow}>
        <Pressable style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => router.push('/(tabs)')}>
          <AppText style={[styles.iconText, { color: colors.text }]}>Back</AppText>
        </Pressable>
        <View style={styles.headerActions}>
          <Pressable style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => setIntroModalVisible(true)}>
            <AppText style={[styles.iconText, { color: colors.text }]}>Info</AppText>
          </Pressable>
          <Pressable style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => setHelpVisible(true)}>
            <AppText style={[styles.iconText, { color: colors.text }]}>Help</AppText>
          </Pressable>
          {puzzleCategory !== 'hard' ? (
            <Pressable style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={handleHintPress}>
              <AppText style={[styles.iconText, { color: colors.text }]}>Hint</AppText>
            </Pressable>
          ) : null}
          {puzzleCategory !== 'hard' ? (
            <Pressable
              style={[styles.iconBtn, styles.iconBtnReward, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => void handleRewardHintPress()}>
              <AppText style={[styles.iconText, { color: colors.text }]}>Reward</AppText>
            </Pressable>
          ) : null}
          <Pressable style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => setSettingsVisible(true)}>
            <AppText style={[styles.iconText, { color: colors.text }]}>Settings</AppText>
          </Pressable>
        </View>
      </View>

      <View style={[styles.titleArea, { backgroundColor: colors.bg }]}> 
        <AppText style={[styles.title, { color: colors.text }]}>{headerTitle}</AppText>
        <AppText style={[styles.desc, { color: colors.muted }]}>{categoryDesc}</AppText>
        {puzzleCategory === 'trivia' && topic ? <AppText style={[styles.desc, { color: colors.muted }]}>{STR.play.topicHint(topic)}</AppText> : null}
        <AppText style={[styles.attempts, { color: colors.text }]}>{STR.play.attempt(attempts, ROWS)}</AppText>
      </View>

      <ScrollView
        style={[styles.gridArea, { backgroundColor: colors.bg }]}
        contentContainerStyle={[styles.gridAreaContent, { paddingBottom: bottomHeight + bottomSafePadding }]}
        onLayout={(e) => setMiddleHeight(e.nativeEvent.layout.height)}
        removeClippedSubviews={false}
        keyboardShouldPersistTaps="handled">
        <View style={styles.hintArea} onLayout={(e) => setHintAreaHeight(e.nativeEvent.layout.height)}>
          {loading ? <AppText style={{ color: colors.text }}>{STR.play.loadingPuzzle}</AppText> : null}
          {!loading && currentHintText ? (
            <View style={[styles.hintCard, { backgroundColor: colors.surface, borderColor: colors.primary }]}> 
              <AppText style={[styles.hintText, { color: colors.text }]}>{currentHintText}</AppText>
            </View>
          ) : null}
          {!loading && failedAnswerText ? <AppText style={[styles.answerText, { color: colors.text }]}>{failedAnswerText}</AppText> : null}
        </View>

        <PuzzleGrid
          rows={rows}
          currentGuess={prefs.stealthMode ? ''.padEnd(currentGuess.length, '*') : currentGuess}
          activeRowIndex={activeRowIndex}
          revealRowIndex={revealRowIndex}
          revealTick={revealTick}
          invalidTick={invalidTick}
          onRevealEnd={onRevealEnd}
          shakeX={shakeX}
          answerLength={answerLength}
          maxAttempts={ROWS}
          tileSize={dynamicTileSize}
          tileGap={dynamicGap}
          gridHeight={availableGridHeight}
        />
      </ScrollView>

      <View style={[styles.bottomArea, { backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: bottomSafePadding }]} onLayout={(e) => setBottomHeight(e.nativeEvent.layout.height)}>
        <LetterKeyboard
          keyStates={keyStateMap}
          disabled={inputLocked}
          submitDisabled={hasEmptySlot || inputLocked}
          highContrast={prefs.highContrast}
          onKeyPress={handleKeyPress}
          onBackspace={handleDelete}
          onSubmit={() => void handleEnter()}
        />
      </View>

      {loading ? (
        <View style={[styles.loadingOverlay, { backgroundColor: colors.bg }]}> 
          <ActivityIndicator size="small" color={colors.text} />
          <AppText style={[styles.loadingOverlayText, { color: colors.text }]}>{STR.play.loadingPuzzle}</AppText>
        </View>
      ) : null}

      {showConfetti ? (
        <View pointerEvents="none" style={styles.confettiOverlay}>
          {confettiPieces.map((piece) => (
            <Animated.View
              key={piece.id}
              style={[
                styles.confettiPiece,
                {
                  width: piece.size,
                  height: piece.size * 1.35,
                  backgroundColor: piece.color,
                  opacity: confettiAnim.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
                  transform: [
                    { translateX: confettiAnim.interpolate({ inputRange: [0, 1], outputRange: [0, piece.x] }) },
                    { translateY: confettiAnim.interpolate({ inputRange: [0, 1], outputRange: [-16, piece.y] }) },
                    { rotate: confettiAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${piece.rotate}deg`] }) },
                  ],
                },
              ]}
            />
          ))}
        </View>
      ) : null}

      <PuzzleResultModal
        visible={resultModalVisible && finished}
        solved={solved}
        answerWord={answerWord}
        subtitle={resultSubtitle}
        categoryCompleted={categoryCompleted}
        actionLoading={finishActionLoading}
        onQuit={handleQuit}
        onNext={handleNextQuestion}
      />

      <OnboardingModal visible={onboardingVisible} onComplete={() => void finishOnboarding()} onSkip={() => void finishOnboarding()} />
      <IntroModal visible={introModalVisible} title={`${categoryTitle} Guide`} text={introText ?? STR.play.loadingPuzzle} onClose={() => setIntroModalVisible(false)} onHideForever={() => void onHideIntroForever()} />
      <HelpModal visible={helpVisible} onClose={() => setHelpVisible(false)} />
      <PlaySettingsModal
        visible={settingsVisible}
        darkMode={mode === 'dark'}
        hapticsEnabled={appPrefs.hapticsEnabled}
        highContrast={prefs.highContrast}
        stealthMode={prefs.stealthMode}
        onClose={() => setSettingsVisible(false)}
        onToggleDarkMode={(next) => setThemeMode(next ? 'dark' : 'light')}
        onToggleHaptics={setHapticsEnabled}
        onToggleHighContrast={(next) => {
          void (async () => {
            const patched = await patchKordlePrefs({ highContrast: next });
            setPrefs(patched);
          })();
        }}
        onToggleStealthMode={(next) => {
          void (async () => {
            const patched = await patchKordlePrefs({ stealthMode: next });
            setPrefs(patched);
          })();
        }}
      />
      <AchievementUnlockedModal visible={Boolean(currentAchievement)} achievement={currentAchievement} onClose={handleCloseAchievementModal} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  headerRow: {
    paddingHorizontal: 16,
    paddingTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    flex: 1,
  },
  backBtn: {
    minHeight: 34,
    minWidth: 56,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    minHeight: 34,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnReward: {
    minWidth: 74,
  },
  iconText: {
    fontSize: 12,
    fontWeight: '700',
  },
  titleArea: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
    gap: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
  },
  desc: {
    fontSize: 13,
    lineHeight: 20,
  },
  attempts: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '700',
  },
  gridArea: {
    flex: 1,
  },
  gridAreaContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    gap: 12,
  },
  hintArea: {
    gap: 8,
  },
  hintCard: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  hintText: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '600',
  },
  answerText: {
    fontWeight: '700',
  },
  bottomArea: {
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingOverlayText: {
    fontWeight: '600',
  },
  confettiOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
  },
  confettiPiece: {
    position: 'absolute',
    top: 72,
    left: '50%',
    borderRadius: 2,
  },
});
