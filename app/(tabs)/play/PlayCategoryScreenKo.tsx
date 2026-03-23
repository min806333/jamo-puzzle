import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { JamoKeyboard } from '@/components/JamoKeyboard';
import { AchievementUnlockedModal } from '@/components/modals/AchievementUnlockedModal';
import { IntroModal } from '@/components/modals/IntroModal';
import { PuzzleResultModal } from '@/components/modals/PuzzleResultModal';
import { PuzzleGrid } from '@/components/PuzzleGrid';
import { HelpModal } from '@/components/modals/HelpModal';
import { OnboardingModal } from '@/components/modals/OnboardingModal';
import { PlaySettingsModal } from '@/components/modals/PlaySettingsModal';
import { usePreferences } from '@/components/providers/preferences-provider';
import { useAppTheme } from '@/components/providers/theme-provider';
import { useToast } from '@/components/providers/toast-provider';
import { useBilling } from '@/hooks/useBilling';
import { createInterstitialAd, type InterstitialAdController } from '@/lib/ads/interstitial';
import { maybeShowInterstitialAfterPuzzle } from '@/lib/ads/interstitialPolicy';
import { createRewardedHintAd, type RewardedHintAdController } from '@/lib/ads/rewarded';
import { getWordPoolBySlug } from '@/data/words';
import { getTodayKeyLocal, getTodayKeySeoul } from '@/lib/daily/seed';
import { decomposeWord } from '@/lib/hangul/jamo';
import { judgeJamo } from '@/lib/hangul/judge';
import { buildPuzzleMetaFromEntry, getDailyPuzzleBySlugAndQuestion } from '@/lib/puzzle/game';
import { loadDailyState, saveDailyState } from '@/lib/storage/dailyState';
import { updateStreakOnDailySuccess, type DailyStreakState } from '@/lib/storage/dailyStreak';
import { loadKordlePrefs, loadKordleStats, patchKordlePrefs, saveKordleStats } from '@/lib/storage/prefs';
import { ACHIEVEMENTS, type AchievementDefinition, type AchievementKey } from '@/lib/achievements/definitions';
import { evaluateAchievements } from '@/lib/achievements/evaluate';
import { increment, unlock } from '@/lib/achievements/localStore';
import * as PlayGames from '@/lib/playgames/index';
import type { KordlePrefs, KordleStats } from '@/types/prefs';
import type {
  CellState,
  DailyState,
  KeyState,
  PlayCategorySlug,
  PuzzleCategory,
  PuzzleRowState,
  PuzzleState,
} from '@/types/puzzle';
import { COLS, ROWS } from '@/types/puzzle';
import { composeJamo } from '@/utils/compose';
import {
  isCompatJamoChar,
  isConsonantCompat,
  isVowelCompat,
  normalizeGuess,
  toCompat,
  type JamoSlotType,
} from '@/utils/jamoNormalize';
import { toCompatJamo } from '@/utils/jamoDisplay';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

type SlotType = JamoSlotType;

const INTRO_TEXT_BY_SLUG: Partial<Record<PlayCategorySlug, string>> = {
  today: '오늘의 퍼즐은 날짜가 바뀌면 새 문제로 갱신됩니다.',
  basic: '기본 단어 퍼즐입니다. 자모 단위로 정답을 맞혀보세요.',
  trivia: '심화 카테고리 퍼즐입니다. 단서를 참고해 정답을 추리해보세요.',
  initial: '초성 중심 퍼즐입니다. 초성 단서를 활용해 정답을 추리해보세요.',
  hard: '하드 모드입니다. 힌트 없이 정답에 도전합니다.',
  idiom: '최고 난이도 모드입니다. 익숙한 사자성어 위주로 출제되며 뜻 힌트로 부담을 낮췄습니다.',
};
const SUBTITLE_BY_SLUG: Partial<Record<PlayCategorySlug, string>> = {
  today: '매일 바뀌는 오늘의 문제',
};
const NORMAL_HINT_MIN_WRONG_ATTEMPTS = 2;
const REWARD_HINT_MIN_WRONG_ATTEMPTS = 3;
const QUESTIONS_PER_CATEGORY = 3;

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

function isCategory(value: string | undefined): value is PlayCategorySlug {
  return (
    value === 'today' ||
    value === 'basic' ||
    value === 'trivia' ||
    value === 'initial' ||
    value === 'hard' ||
    value === 'idiom'
  );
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

function normalizeKo(text: string): string {
  return text.normalize('NFC');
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

function getSlotTypes(category: PuzzleCategory, answerLength: number, word: string): SlotType[] {
  if (category === 'initial') return Array.from({ length: answerLength }, () => 'cho');

  const decomposed = decomposeWord(word);
  const roles: SlotType[] = [];
  decomposed.syllables.forEach((s) => {
    roles.push('cho');
    roles.push('jung');
    if (s.jong) roles.push('jong');
  });
  if (roles.length === answerLength) return roles;
  return Array.from({ length: answerLength }, () => 'cho');
}

function slotAccepts(slotType: SlotType | null | undefined, ch: string): boolean {
  if (!slotType) return false;
  if (slotType === 'jung') return isVowelCompat(ch);
  return isConsonantCompat(ch);
}

function mergeKeyStateMap(prev: Record<string, KeyState>, guess: string, cells: CellState[]): Record<string, KeyState> {
  const next = { ...prev };
  Array.from(guess).forEach((char, idx) => {
    const cell = cells[idx];
    const candidate: KeyState =
      cell === 'correct' ? 'correct' : cell === 'present' ? 'present' : cell === 'absent' ? 'absent' : 'unused';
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

function hasInvalidLoadedState(state: PuzzleState, answerLength: number): boolean {
  const invalidGuessLength = state.guesses.some((guess) => normalizeGuess(guess, { cols: answerLength }) !== guess);
  const invalidAttempts = state.attemptsUsed !== state.guesses.length;
  const ghostGuess = state.status === 'unplayed' && state.guesses.length > 0;
  const invalidHintIndex =
    typeof state.hintRevealedIndex === 'number' &&
    (state.hintRevealedIndex < 0 || state.hintRevealedIndex >= answerLength);
  const invalidWrongAttempts = state.wrongAttempts < 0 || state.wrongAttempts > state.guesses.length;
  const invalidWeakHintStep = state.weakHintStep !== 0 && state.weakHintStep !== 1 && state.weakHintStep !== 2;
  const invalidRewardHintUsed = typeof state.rewardHintUsed !== 'boolean';
  const invalidUsedHints =
    !Array.isArray(state.usedHints) || state.usedHints.some((hint) => !HINT_IDS.includes(hint as HintId));
  const staleHint = state.status === 'unplayed' && (state.hintUsed || typeof state.hintRevealedIndex === 'number');

  return (
    invalidGuessLength ||
    invalidAttempts ||
    ghostGuess ||
    invalidHintIndex ||
    invalidWrongAttempts ||
    invalidWeakHintStep ||
    invalidRewardHintUsed ||
    invalidUsedHints ||
    staleHint
  );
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

/**
 * selectedCategory slug를 기준으로 상태를 조회/저장한다.
 */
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

type WeakHintAnalysis = {
  hasBatchim: boolean;
  hasRepeatedCho: boolean;
  hasRepeatedJung: boolean;
  hasRepeatedJong: boolean;
  hasTenseConsonant: boolean;
  hasCompoundVowel: boolean;
};

type HintId = 'A' | 'B' | 'C' | 'D' | 'E';
type HintCandidate = {
  id: HintId;
  message: string;
  revealIndex?: number;
  kind?: 'meaning' | 'first' | 'include' | 'last' | 'meta';
};

const HINT_IDS: HintId[] = ['A', 'B', 'C', 'D', 'E'];
const TENSE_CONSONANTS = new Set(['\u3132', '\u3138', '\u3143', '\u3146', '\u3149']);
const COMPOUND_VOWELS = new Set(['\u3158', '\u3159', '\u315a', '\u315d', '\u315e', '\u315f', '\u3162']);
const CONFETTI_COLORS = ['#22c55e', '#38bdf8', '#f59e0b', '#ef4444', '#a855f7', '#10b981'];
const CONFETTI_COUNT = 18;

type FinishAction = 'quit' | 'next';
type ConfettiPiece = {
  id: number;
  x: number;
  y: number;
  rotate: number;
  size: number;
  color: string;
};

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

function getRepeatScore(values: string[]): number {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }

  let score = 0;
  for (const count of counts.values()) {
    if (count > 1) score += count - 1;
  }
  return score;
}

function analyzeWeakHint(word: string): WeakHintAnalysis {
  const syllables = decomposeWord(word).syllables;
  const chos = syllables.map((s) => s.cho);
  const jungs = syllables.map((s) => s.jung);
  const jongs = syllables.map((s) => s.jong ?? '');

  const choScore = getRepeatScore(chos);
  const jungScore = getRepeatScore(jungs);
  const jongScore = getRepeatScore(jongs.filter((x) => x.length > 0));

  const hasBatchim = syllables.some((s) => Boolean(s.jong));
  const hasTenseConsonant = syllables.some((s) => TENSE_CONSONANTS.has(s.cho) || (s.jong ? TENSE_CONSONANTS.has(s.jong) : false));
  const hasCompoundVowel = syllables.some((s) => COMPOUND_VOWELS.has(s.jung));

  return {
    hasBatchim,
    hasRepeatedCho: choScore > 0,
    hasRepeatedJung: jungScore > 0,
    hasRepeatedJong: jongScore > 0,
    hasTenseConsonant,
    hasCompoundVowel,
  };
}

function getChoIndexBySyllable(word: string, syllableIndex: number): number {
  const syllables = decomposeWord(word).syllables;
  if (syllables.length === 0) return 0;

  let jamoIndex = 0;
  for (let i = 0; i < syllables.length; i += 1) {
    if (i === syllableIndex) return jamoIndex;
    jamoIndex += syllables[i].jong ? 3 : 2;
  }
  return 0;
}

function normalizeUsedHints(usedHints: string[] | undefined): HintId[] {
  if (!Array.isArray(usedHints)) return [];
  return usedHints.filter((hint): hint is HintId => HINT_IDS.includes(hint as HintId));
}

function getRevealIndexesByUsedHints(params: {
  usedHints: HintId[];
  answerWord: string;
  answerLength: number;
  legacyHintIndex?: number;
  category?: PuzzleCategory;
}): number[] {
  const indexes = new Set<number>();

  if (typeof params.legacyHintIndex === 'number') {
    indexes.add(params.legacyHintIndex);
  }

  if (params.category === 'idiom') {
    if (params.usedHints.includes('B')) {
      indexes.add(getChoIndexBySyllable(params.answerWord, 0));
    }
    if (params.usedHints.includes('D')) {
      const syllableCount = decomposeWord(params.answerWord).syllables.length;
      indexes.add(getChoIndexBySyllable(params.answerWord, Math.max(0, syllableCount - 1)));
    }
  } else {
    if (params.usedHints.includes('A')) {
      indexes.add(getChoIndexBySyllable(params.answerWord, 0));
    }
    if (params.usedHints.includes('B')) {
      const syllableCount = decomposeWord(params.answerWord).syllables.length;
      indexes.add(getChoIndexBySyllable(params.answerWord, Math.max(0, syllableCount - 1)));
    }
  }

  return Array.from(indexes).filter((index) => index >= 0 && index < params.answerLength);
}

function pickRandomEntry<T>(items: T[]): T | undefined {
  if (items.length === 0) return undefined;
  const index = Math.floor(Math.random() * items.length);
  return items[index];
}

export default function PlayCategoryScreen() {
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
  const [idiomMeaningHint, setIdiomMeaningHint] = useState<string | undefined>(undefined);

  const [rows, setRows] = useState<PuzzleRowState[]>([]);
  const [slots, setSlots] = useState<string[]>([]);
  const [slotTypes, setSlotTypes] = useState<SlotType[]>([]);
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
  const storageScopeMap = useMemo(
    () => (isTodayMode ? ({ basic: 'today' } as const) : undefined),
    [isTodayMode]
  );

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
        if (__DEV__) {
          console.log('[rewarded-ad] loaded');
        }
      },
      onLoadFailed: (error) => {
        if (__DEV__) {
          console.warn('[rewarded-ad] load/show failed:', error);
        }
      },
      onEarnedReward: () => {
        if (__DEV__) {
          console.log('[rewarded-ad] earned reward');
        }
      },
      onClosed: (earned) => {
        if (__DEV__) {
          console.log(`[rewarded-ad] closed (earned=${earned})`);
        }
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
        if (__DEV__) {
          console.log('[interstitial-ad] loaded');
        }
      },
      onLoadFailed: (error) => {
        if (__DEV__) {
          console.warn('[interstitial-ad] load/show failed:', error);
        }
      },
      onClosed: () => {
        if (__DEV__) {
          console.log('[interstitial-ad] closed');
        }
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
        setSlotTypes([]);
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

          let selectedEntry = activePuzzleState.currentPuzzleId
            ? pool.find((entry) => entry.id === activePuzzleState.currentPuzzleId)
            : undefined;

          if (!selectedEntry) {
            const unsolvedPool = pool.filter((entry) => !occupiedPuzzleIds.has(entry.id));
            selectedEntry =
              pickRandomEntry(unsolvedPool.length > 0 ? unsolvedPool : pool) ??
              { id: 'fallback-basic', word: '바나나', allow: true };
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

        const normalizedAnswerWord = puzzle.word;
        const normalizedAnswerJamo = puzzle.answerJamo;

        setAnswerJamo(normalizedAnswerJamo);
        setAnswerWord(normalizedAnswerWord);
        setAllowJamoSet(puzzle.allowJamoSet);
        setLabel(puzzle.label);
        setTopic(puzzle.topic);
        setIdiomMeaningHint(puzzleCategory === 'idiom' ? puzzle.hint : undefined);

        setRows(guessedRows);
        setSlotTypes(getSlotTypes(puzzleCategory, normalizedAnswerJamo.length, puzzle.word));

        const loadedKeyState = guessedRows.reduce<Record<string, KeyState>>(
          (acc, row) => mergeKeyStateMap(acc, row.guess, row.cells),
          {}
        );
        setKeyStateMap(loadedKeyState);

        const usedHints = normalizeUsedHints(activePuzzleState.usedHints);
        const revealIndexes =
          activePuzzleState.status !== 'unplayed'
            ? getRevealIndexesByUsedHints({
                usedHints,
                answerWord: puzzle.word,
                answerLength: normalizedAnswerJamo.length,
                legacyHintIndex: activePuzzleState.hintRevealedIndex,
                category: puzzleCategory,
              })
            : [];
        setSlots(makeSlots(normalizedAnswerJamo.length, puzzle.answerJamo, revealIndexes));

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
      answerWord,
      answerLength,
      legacyHintIndex: currentPuzzleState.hintRevealedIndex,
      category: puzzleCategory,
    });
    return new Set<number>(revealIndexes);
  }, [answerLength, answerWord, currentPuzzleState.hintRevealedIndex, currentPuzzleState.usedHints, puzzleCategory]);

  const currentGuess = slots.join('');
  const hasEmptySlot = slots.length !== answerLength || slots.includes('');
  const currentSlotIndex = slots.findIndex((slot) => slot === '');
  const currentSlotType: SlotType | null = currentSlotIndex < 0 ? null : (slotTypes[currentSlotIndex] ?? null);

  const weakHintAnalysis = useMemo<WeakHintAnalysis>(() => {
    if (!answerWord) {
      return {
        hasBatchim: false,
        hasRepeatedCho: false,
        hasRepeatedJung: false,
        hasRepeatedJong: false,
        hasTenseConsonant: false,
        hasCompoundVowel: false,
      };
    }
    return analyzeWeakHint(answerWord);
  }, [answerWord]);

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
          showToast(normalizeKo(`최고 기록 경신! 최고 ${streakUpdate.state.bestStreak}일 연속 성공`));
        } else {
          showToast(normalizeKo(`${streakUpdate.state.currentStreak}일 연속 성공 중`));
        }
      })();
    } else if (categoryCompleted) {
      showToast(normalizeKo('카테고리 완료!'));
    }
  }, [categoryCompleted, confettiAnim, finished, isTodayMode, showToast, solved]);

  useEffect(() => {
    if (!loading && puzzleCategory !== 'hard') return;
    setCurrentHintText('');
  }, [loading, puzzleCategory]);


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

    const nextState: DailyState = setCategoryStateBySelected(baseState, selectedCategory, nextPuzzleState);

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

      const unlockedDefs = Array.from(newlyUnlocked).map((key) => ACHIEVEMENTS[key]);
      enqueueAchievements(unlockedDefs);
    }
  };


  const handleKeyPress = (key: string) => {
    if (inputLocked) return;

    setSlots((prev) => {
      const compatKey = toCompat(key);
      const keyChars = Array.from(compatKey);
      if (keyChars.length !== 1) return prev;
      const nextChar = keyChars[0];
      if (!isCompatJamoChar(nextChar)) return prev;

      const firstEmptyIndex = prev.findIndex((v) => v === '');

      let previousEditableFilledIndex = -1;
      const composeSearchStart = firstEmptyIndex >= 0 ? firstEmptyIndex - 1 : prev.length - 1;
      for (let index = composeSearchStart; index >= 0; index -= 1) {
        if (!prev[index] || lockedRevealIndexes.has(index)) continue;
        previousEditableFilledIndex = index;
        break;
      }

      if (previousEditableFilledIndex >= 0) {
        const previousSlotType = slotTypes[previousEditableFilledIndex] ?? null;
        const composed = slotAccepts(previousSlotType, nextChar)
          ? composeJamo(prev[previousEditableFilledIndex], nextChar)
          : null;
        if (composed && slotAccepts(previousSlotType, composed)) {
          const next = [...prev];
          next[previousEditableFilledIndex] = composed;
          return next;
        }
      }

      if (firstEmptyIndex < 0) return prev;

      const emptySlotType = slotTypes[firstEmptyIndex] ?? null;
      const strictAccept = slotAccepts(emptySlotType, nextChar);
      const relaxedAccept = firstEmptyIndex >= 3;
      if (!strictAccept && !relaxedAccept) return prev;

      const next = [...prev];
      next[firstEmptyIndex] = nextChar;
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

    const submitGuess = async (guessCanon: string) => {
      if (__DEV__) {
        console.log('[submit:before]', {
          puzzleType: selectedCategory,
          currentRow: rows.filter(isSubmittedRow).length,
          activeRow: activeRowIndex,
          currentGuess,
          isSubmitting,
          inputLocked,
          'guesses.length': rows.length,
          wrongAttempts: currentPuzzleState.wrongAttempts,
        });
      }
      const cells = judgeJamo(Array.from(guessCanon), answerJamo);
      const nextRows = [...rows, { guess: guessCanon, cells, submitted: true }];
      const didWin = cells.every((c) => c === 'correct');
      const prevWrongAttempts = currentPuzzleState.wrongAttempts;
      const nextWrongAttempts = didWin ? prevWrongAttempts : prevWrongAttempts + 1;

      setRows(nextRows);
      setIsRevealing(true);
      if (revealUnlockTimerRef.current) {
        clearTimeout(revealUnlockTimerRef.current);
      }
      revealUnlockTimerRef.current = setTimeout(() => {
        setIsRevealing(false);
        revealUnlockTimerRef.current = null;
      }, 1200);
      setRevealRowIndex(nextRows.length - 1);
      setRevealTick((v) => v + 1);
      pendingRevealRef.current = { guess: guessCanon, cells };

      const currentState = dailyState ? getCategoryStateBySelected(dailyState, selectedCategory) : createDefaultPuzzleState();
      const revealIndexes = getRevealIndexesByUsedHints({
        usedHints: normalizeUsedHints(currentState.usedHints),
        answerWord,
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
        await persist(nextRows, {
          finishedState: 'in_progress',
          wrongAttempts: nextWrongAttempts,
        });
      }
      if (__DEV__) {
        console.log('[submit:after]', {
          puzzleType: selectedCategory,
          currentRow: nextRows.filter(isSubmittedRow).length,
          activeRow: Math.min(nextRows.filter(isSubmittedRow).length, ROWS - 1),
          currentGuess: '',
          isSubmitting: false,
          inputLocked: false,
          'guesses.length': nextRows.length,
          wrongAttempts: nextWrongAttempts,
        });
      }
    };

    if (hasEmptySlot) {
      shakeGrid();
      setInvalidTick((v) => v + 1);
      return;
    }

    const rawGuess = slots.join('');
    const strictGuessCanon = normalizeGuess(rawGuess, { cols: answerLength, slotTypes });
    const guessCanon = strictGuessCanon || normalizeGuess(rawGuess, { cols: answerLength });
    if (!guessCanon) {
      shakeGrid();
      setInvalidTick((v) => v + 1);
      return;
    }

    if (allowJamoSet.size > 0 && !allowJamoSet.has(guessCanon)) {
      shakeGrid();
      setInvalidTick((v) => v + 1);
      showToast(STR.play.toastNotInDictionary);
      return;
    }

    setIsSubmitting(true);
    try {
      await submitGuess(guessCanon);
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
    if (puzzleCategory === 'idiom') {
      const syllables = Array.from(answerWord);
      const firstChar = syllables[0] ?? '';
      const lastChar = syllables[syllables.length - 1] ?? '';
      const includeChar = syllables[1] ?? syllables[0] ?? '';
      const firstChoIndex = getChoIndexBySyllable(answerWord, 0);
      const lastChoIndex = getChoIndexBySyllable(answerWord, Math.max(0, decomposeWord(answerWord).syllables.length - 1));

      return [
        {
          id: 'A',
          kind: 'meaning',
          message: normalizeKo(`뜻 힌트: ${idiomMeaningHint ?? '의미 단서가 준비되지 않았습니다.'}`),
        },
        {
          id: 'B',
          kind: 'first',
          revealIndex: firstChoIndex,
          message: normalizeKo(`첫 글자 힌트: 첫 글자는 ${firstChar}입니다.`),
        },
        {
          id: 'C',
          kind: 'include',
          message: normalizeKo(`포함 힌트: 이 표현에는 "${includeChar}"이(가) 포함됩니다.`),
        },
        {
          id: 'D',
          kind: 'last',
          revealIndex: lastChoIndex,
          message: normalizeKo(`마지막 글자 힌트: 마지막 글자는 ${lastChar}입니다.`),
        },
        {
          id: 'E',
          kind: 'meta',
          message: normalizeKo('의미 힌트를 떠올리며 네 글자 표현을 완성해보세요.'),
        },
      ];
    }

    const firstChoIndex = getChoIndexBySyllable(answerWord, 0);
    const syllableCount = decomposeWord(answerWord).syllables.length;
    const lastChoIndex = getChoIndexBySyllable(answerWord, Math.max(0, syllableCount - 1));
    const firstCho = answerJamo[firstChoIndex] ?? '';
    const lastCho = answerJamo[lastChoIndex] ?? '';

    return [
      {
        id: 'A',
        revealIndex: firstChoIndex,
        message: normalizeKo(`힌트 A: 첫 글자 초성은 ${firstCho}입니다. (위치 힌트)`),
      },
      {
        id: 'B',
        revealIndex: lastChoIndex,
        message: normalizeKo(`힌트 B: 마지막 글자 초성은 ${lastCho}입니다. (위치 힌트)`),
      },
      {
        id: 'C',
        message: normalizeKo(`힌트 C: 정답에는 복모음이 ${weakHintAnalysis.hasCompoundVowel ? '있습니다' : '없습니다'}. (포함 힌트)`),
      },
      {
        id: 'D',
        message: normalizeKo(
          `힌트 D: 정답에는 된소리 계열 자음이 ${weakHintAnalysis.hasTenseConsonant ? '포함됩니다' : '포함되지 않습니다'}. (포함 힌트)`
        ),
      },
      {
        id: 'E',
        message: normalizeKo(`힌트 E: 정답에는 받침이 ${weakHintAnalysis.hasBatchim ? '있습니다' : '없습니다'}. (포함 힌트)`),
      },
    ];
  }, [answerJamo, answerWord, idiomMeaningHint, puzzleCategory, weakHintAnalysis]);

  async function grantRandomHint(mode: 'normal' | 'reward'): Promise<boolean> {
    if (inputLocked || !dailyState || puzzleCategory === 'hard') return false;

    const current = getCategoryStateBySelected(dailyState, selectedCategory);
    const usedHints = normalizeUsedHints(current.usedHints);
    const usedSet = new Set<HintId>(usedHints);
    const available = buildHintCandidates().filter((hint) => !usedSet.has(hint.id));

    if (available.length === 0) {
      Alert.alert(normalizeKo('힌트'), normalizeKo('사용 가능한 힌트가 더 이상 없습니다.'), [{ text: STR.play.alertConfirm }]);
      return false;
    }

    let picked: HintCandidate;
    if (puzzleCategory === 'idiom') {
      if (mode === 'normal') {
        picked =
          available.find((hint) => hint.kind === 'meaning') ??
          available.find((hint) => hint.kind === 'first') ??
          available[0];
      } else {
        picked =
          available.find((hint) => hint.kind === 'include') ??
          available.find((hint) => hint.kind === 'last') ??
          available[0];
      }
    } else {
      if (mode === 'normal') {
        picked =
          available.find((hint) => hint.id === 'A') ??
          available.find((hint) => hint.id === 'B') ??
          available[0];
      } else {
        picked =
          available.find((hint) => hint.id === 'C') ??
          available.find((hint) => hint.id === 'D') ??
          available.find((hint) => hint.id === 'E') ??
          available[0];
      }
    }
    const nextUsedHints = [...usedHints, picked.id];
    const revealIndexes = getRevealIndexesByUsedHints({
      usedHints: nextUsedHints,
      answerWord,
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
      Alert.alert(
        normalizeKo('힌트'),
        normalizeKo(`일반 힌트는 오답 ${NORMAL_HINT_MIN_WRONG_ATTEMPTS}회 이후 사용할 수 있어요.`),
        [{ text: STR.play.alertConfirm }]
      );
      return;
    }
    if (current.hintUsed) {
      Alert.alert(normalizeKo('힌트'), normalizeKo('일반 힌트는 이미 사용했어요.'), [{ text: STR.play.alertConfirm }]);
      return;
    }

    const granted = await grantRandomHint('normal');
    if (!granted) return;
    Alert.alert(normalizeKo('힌트'), normalizeKo('일반 힌트를 제공했어요.'), [{ text: STR.play.alertConfirm }]);
  };

  const handleRewardHintPress = async () => {
    if (inputLocked || !dailyState || puzzleCategory === 'hard') return;

    const current = getCategoryStateBySelected(dailyState, selectedCategory);
    if (current.wrongAttempts < REWARD_HINT_MIN_WRONG_ATTEMPTS) {
      Alert.alert(
        normalizeKo('보상 힌트'),
        normalizeKo(`보상 힌트는 오답 ${REWARD_HINT_MIN_WRONG_ATTEMPTS}회 이후 사용할 수 있어요.`),
        [{ text: STR.play.alertConfirm }]
      );
      return;
    }
    if (current.rewardHintUsed) {
      Alert.alert(normalizeKo('보상 힌트'), normalizeKo('이 판에서는 보상 힌트를 이미 사용했어요.'), [{ text: STR.play.alertConfirm }]);
      return;
    }

    if (rewardHintInFlightRef.current) return;
    rewardHintInFlightRef.current = true;

    try {
      const rewarded = rewardedHintAdRef.current;
      if (!rewarded) {
        Alert.alert(normalizeKo('광고 준비 중'), normalizeKo('광고가 아직 준비되지 않았어요. 잠시 후 다시 시도해주세요.'), [
          { text: STR.play.alertConfirm },
        ]);
        return;
      }

      const result = await rewarded.show();
      if (!isMountedRef.current) return;

      if (result === 'rewarded') {
        const granted = await grantRandomHint('reward');
        if (!granted) {
          Alert.alert(normalizeKo('보상 힌트'), normalizeKo('지금은 힌트를 제공할 수 없어요. 게임은 계속 진행됩니다.'), [
            { text: STR.play.alertConfirm },
          ]);
        } else {
          Alert.alert(normalizeKo('보상 힌트'), normalizeKo('보상 힌트를 제공했어요.'), [{ text: STR.play.alertConfirm }]);
        }
        return;
      }

      if (result === 'not_ready') {
        Alert.alert(normalizeKo('광고 준비 중'), normalizeKo('광고가 아직 준비되지 않았어요. 잠시 후 다시 시도해주세요.'), [
          { text: STR.play.alertConfirm },
        ]);
        return;
      }

      if (result === 'closed') {
        Alert.alert(normalizeKo('보상 힌트'), normalizeKo('광고를 끝까지 시청하면 보상 힌트를 받을 수 있어요.'), [
          { text: STR.play.alertConfirm },
        ]);
        return;
      }

      Alert.alert(normalizeKo('광고 오류'), normalizeKo('광고를 불러오지 못했어요. 게임은 계속 진행됩니다.'), [{ text: STR.play.alertConfirm }]);
    } finally {
      rewardHintInFlightRef.current = false;
    }
  };

  const handleHintPress = () => {
    if (inputLocked) return;
    Alert.alert(normalizeKo('힌트 사용'), normalizeKo('일반 힌트를 사용하시겠어요?'), [
      { text: normalizeKo('취소'), style: 'cancel' },
      { text: normalizeKo('사용'), onPress: () => void onUseHint() },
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
        if (__DEV__) {
          console.warn('[interstitial-ad] post-finish flow failed:', error);
        }
      } finally {
        finishActionInFlightRef.current = false;
        setFinishActionLoading(false);
        if (action === 'quit') {
          router.push('/(tabs)');
          return;
        }
        if (isLastQuestion) {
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


  const handleOpenSettings = () => {
    setSettingsVisible(true);
  };

  const finishOnboarding = async () => {
    const next = await patchKordlePrefs({ onboardingSeen: true });
    setPrefs(next);
    setOnboardingVisible(false);
  };

  const onHideIntroForever = async () => {
    const keys = [getIntroHiddenStorageKey(selectedCategory)];
    await Promise.all(keys.map((storageKey) => AsyncStorage.setItem(storageKey, 'true')));
    setIntroModalVisible(false);
  };

  const shakeX = shake.interpolate({ inputRange: [-1, 0, 1], outputRange: [-8, 0, 8] });
  const categoryTitle = isTodayMode ? STR.todayPuzzle.title : label || STR.categoryTitle[puzzleCategory];
  const categoryDesc = isTodayMode ? SUBTITLE_BY_SLUG.today ?? STR.todayPuzzle.subtitle : STR.categoryDesc[puzzleCategory];
  const headerTitle = isTodayMode ? categoryTitle : `${categoryTitle} ${STR.play.puzzleTitleSuffix}`;
  const failedAnswerText = failed && answerWord ? normalizeKo(`정답: ${answerWord}`) : '';
  const resultSubtitle = solved
    ? isTodayMode
      ? normalizeKo(
          [
            STR.todayPuzzle.clearSubtitle,
            dailyStreakState ? `${dailyStreakState.currentStreak}일 연속 성공 중` : null,
            dailyBestUpdated && dailyStreakState ? `최고 ${dailyStreakState.bestStreak}일 연속 기록 경신!` : null,
          ]
            .filter(Boolean)
            .join('\n')
        )
      : categoryCompleted
      ? normalizeKo(`${categoryTitle} 카테고리를 모두 완료했어요.`)
      : normalizeKo('다음 문제에 도전할까요?')
    : normalizeKo(`정답: ${answerWord}`);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right', 'bottom']}>
      <View style={[styles.headerRow, { backgroundColor: colors.bg }]}>
        <Pressable
          style={[styles.iconBtn, styles.iconBtnWide, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => router.back()}
          accessibilityLabel="뒤로">
          <AppText style={[styles.iconText, { color: colors.text }]}>뒤로</AppText>
        </Pressable>
        <View style={styles.headerActions}>
          <Pressable
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => setIntroModalVisible(true)}
            accessibilityLabel="설명">
            <AppText style={[styles.iconText, { color: colors.text }]}>설명</AppText>
          </Pressable>
          <Pressable
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => setHelpVisible(true)}
            accessibilityLabel="도움말">
            <AppText style={[styles.iconText, { color: colors.text }]}>도움말</AppText>
          </Pressable>
          {puzzleCategory !== 'hard' && (
            <Pressable
              style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={handleHintPress}
              accessibilityLabel="힌트">
              <AppText style={[styles.iconText, { color: colors.text }]}>힌트</AppText>
            </Pressable>
          )}
          {puzzleCategory !== 'hard' && (
            <Pressable
              style={[styles.iconBtn, styles.iconBtnReward, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => void handleRewardHintPress()}
              accessibilityLabel="보상 힌트">
              <AppText style={[styles.iconText, { color: colors.text }]}>보상 힌트</AppText>
            </Pressable>
          )}
          <Pressable
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={handleOpenSettings}
            accessibilityLabel="설정">
            <AppText style={[styles.iconText, { color: colors.text }]}>설정</AppText>
          </Pressable>
        </View>
      </View>

      <View style={[styles.titleArea, { backgroundColor: colors.bg }]}>
        <AppText style={[styles.title, { color: colors.text }]}>{toCompatJamo(headerTitle)}</AppText>
        <AppText style={[styles.desc, { color: colors.muted }]}>{toCompatJamo(categoryDesc)}</AppText>
        {puzzleCategory === 'trivia' && topic ? <AppText style={[styles.desc, { color: colors.muted }]}>{toCompatJamo(STR.play.topicHint(topic))}</AppText> : null}
        <AppText style={[styles.attempts, { color: colors.text }]}>{toCompatJamo(STR.play.attempt(attempts, ROWS))}</AppText>
      </View>

      <ScrollView
        style={[
          styles.gridArea,
          {
            backgroundColor: colors.bg,
          },
        ]}
        contentContainerStyle={[styles.gridAreaContent, { paddingBottom: bottomHeight + bottomSafePadding }]}
        onLayout={(e) => setMiddleHeight(e.nativeEvent.layout.height)}
        removeClippedSubviews={false}
        keyboardShouldPersistTaps="handled"
      >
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
          currentGuess={prefs.stealthMode ? ''.padEnd(currentGuess.length, '*') : toCompatJamo(currentGuess)}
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

      <View
        style={[
          styles.bottomArea,
          { backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: bottomSafePadding },
        ]}
        onLayout={(e) => setBottomHeight(e.nativeEvent.layout.height)}>
        <JamoKeyboard
          keyStates={keyStateMap}
          disabled={inputLocked}
          submitDisabled={hasEmptySlot || inputLocked}
          currentSlotType={currentSlotType}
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
                  opacity: confettiAnim.interpolate({
                    inputRange: [0, 0.8, 1],
                    outputRange: [1, 1, 0],
                  }),
                  transform: [
                    {
                      translateX: confettiAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, piece.x],
                      }),
                    },
                    {
                      translateY: confettiAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-16, piece.y],
                      }),
                    },
                    {
                      rotate: confettiAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', `${piece.rotate}deg`],
                      }),
                    },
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
      <IntroModal
        visible={introModalVisible}
        title={normalizeKo(`${categoryTitle} 설명`)}
        text={introText ?? STR.play.loadingPuzzle}
        onClose={() => setIntroModalVisible(false)}
        onHideForever={() => void onHideIntroForever()}
      />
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
      <AchievementUnlockedModal
        visible={Boolean(currentAchievement)}
        achievement={currentAchievement}
        onClose={handleCloseAchievementModal}
      />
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
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    minWidth: 38,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  iconText: {
    fontSize: 10,
    fontWeight: '800',
  },
  iconBtnWide: {
    minWidth: 48,
  },
  iconBtnReward: {
    minWidth: 72,
  },
  titleArea: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  desc: {
    fontSize: 12,
  },
  attempts: {
    marginTop: 2,
    fontWeight: '700',
  },
  gridArea: {
    flex: 1,
  },
  gridAreaContent: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 8,
  },
  hintArea: {
    minHeight: 20,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  hintCard: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  hintText: {
    fontWeight: '700',
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
  },
  answerText: {
    marginTop: 4,
    fontWeight: '800',
    textAlign: 'center',
  },
  bottomArea: {
    flexShrink: 0,
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  confettiOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 88,
    zIndex: 26,
  },
  confettiPiece: {
    position: 'absolute',
    borderRadius: 2,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    zIndex: 20,
  },
  loadingOverlayText: {
    fontWeight: '700',
  },
});







