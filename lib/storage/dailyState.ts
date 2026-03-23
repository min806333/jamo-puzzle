import AsyncStorage from '@react-native-async-storage/async-storage';

import { getConfiguredAnswerLength } from '@/data/words';
import { ROWS } from '@/types/puzzle';
import type { DailyState, PlayCategorySlug, PuzzleCategory, PuzzleState } from '@/types/puzzle';
import { normalizeGameGuess } from '@/utils/guessNormalize';
import { safeLoadState, validateSavedState } from '@/utils/puzzleEngine';

const STORAGE_HISTORY_KEY = 'jamo.dailyHistoryKeys';
const LEGACY_STORAGE_DAILY_PREFIX = 'jamo.dailyState';

// ✅ 새 스토리지 버전(키 충돌/오염 방지용)
const STORAGE_VERSION = 'v2';
const PUZZLE_PREFIX_V2 = `jamo.${STORAGE_VERSION}.puzzle`;
const PUZZLE_PREFIX_V1 = 'puzzle'; // 기존: puzzle:${scope}:${dailyKey}

const CATEGORY_ORDER: PuzzleCategory[] = ['basic', 'trivia', 'initial', 'hard', 'idiom'];
const ALLOWED_HINT_IDS = new Set(['A', 'B', 'C', 'D', 'E']);

type StorageScopeMap = Partial<Record<PuzzleCategory, PlayCategorySlug>>;
const DEFAULT_QUESTION_INDEX = 1;

function normalizeQuestionIndex(questionIndex: number | undefined): number {
  if (typeof questionIndex !== 'number' || !Number.isFinite(questionIndex)) return DEFAULT_QUESTION_INDEX;
  const integer = Math.floor(questionIndex);
  return integer > 0 ? integer : DEFAULT_QUESTION_INDEX;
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

export function createInitialDailyState(todayKey: string): DailyState {
  return {
    todayKey,
    categories: {
      basic: createDefaultPuzzleState(),
      trivia: createDefaultPuzzleState(),
      initial: createDefaultPuzzleState(),
      hard: createDefaultPuzzleState(),
      idiom: createDefaultPuzzleState(),
    },
  };
}

function normalizePuzzleState(raw: Partial<PuzzleState> | undefined): PuzzleState {
  const initial = createDefaultPuzzleState();
  if (!raw) return initial;

  const normalizedGuesses = Array.isArray(raw.guesses)
    ? raw.guesses.map((g) => (typeof g === 'string' ? normalizeGameGuess(g) : '')).filter((g) => g.length > 0)
    : initial.guesses;

  const hasValidDynamicGuessLength = (guesses: string[]): boolean => {
    if (guesses.length === 0) return true;
    const lengths = new Set(guesses.map((guess) => Array.from(guess).length));
    if (lengths.size !== 1) return false;
    const [length] = Array.from(lengths);
    return length > 0 && length <= 24;
  };

  const guessLength = normalizedGuesses.length > 0 ? Array.from(normalizedGuesses[0]).length : undefined;
  const normalized: PuzzleState = {
    status: raw.status ?? initial.status,
    attemptsUsed: normalizedGuesses.length,
    maxAttempts: ROWS,
    solved: typeof raw.solved === 'boolean' ? raw.solved : initial.solved,
    currentPuzzleId: typeof raw.currentPuzzleId === 'string' ? raw.currentPuzzleId : initial.currentPuzzleId,
    guesses: normalizedGuesses,
    hintUsed: typeof raw.hintUsed === 'boolean' ? raw.hintUsed : initial.hintUsed,
    hintRevealedIndex: typeof raw.hintRevealedIndex === 'number' ? raw.hintRevealedIndex : initial.hintRevealedIndex,
    wrongAttempts:
      typeof raw.wrongAttempts === 'number' && raw.wrongAttempts >= 0
        ? Math.floor(raw.wrongAttempts)
        : Math.max(0, normalizedGuesses.length - ((raw.solved ?? false) ? 1 : 0)),
    weakHintStep: raw.weakHintStep === 1 || raw.weakHintStep === 2 ? raw.weakHintStep : 0,
    rewardHintUsed: typeof raw.rewardHintUsed === 'boolean' ? raw.rewardHintUsed : initial.rewardHintUsed,
    usedHints: Array.isArray(raw.usedHints)
      ? raw.usedHints.filter((hint): hint is string => typeof hint === 'string' && ALLOWED_HINT_IDS.has(hint))
      : initial.usedHints,
  };

  const hasInvalidGuessLength = !hasValidDynamicGuessLength(normalized.guesses);
  const hasInvalidAttempts = normalized.attemptsUsed !== normalized.guesses.length;
  const hasInvalidHintIndex =
    typeof normalized.hintRevealedIndex === 'number' &&
    (normalized.hintRevealedIndex < 0 || (typeof guessLength === 'number' && normalized.hintRevealedIndex >= guessLength));
  const hasInvalidWrongAttempts = normalized.wrongAttempts > normalized.guesses.length;

  // stale/ghost hint state 방지(힌트가 있는데 unplayed면 이상한 상태)
  const staleHint =
    normalized.status === 'unplayed' && (normalized.hintUsed || typeof normalized.hintRevealedIndex === 'number');

  return hasInvalidGuessLength || hasInvalidAttempts || hasInvalidHintIndex || hasInvalidWrongAttempts || staleHint
    ? initial
    : normalized;
}

function getLegacyDailyStorageKey(todayKey: string): string {
  return `${LEGACY_STORAGE_DAILY_PREFIX}:${todayKey}`;
}

function getStorageScope(category: PuzzleCategory, scopeMap?: StorageScopeMap): PlayCategorySlug {
  return scopeMap?.[category] ?? category;
}

/**
 * ✅ v2 키: 버전 + scope + dailyKey + length 포함
 * - 과거 데이터/오염 데이터와 완전히 분리
 * - length 포함으로 답 길이 변경/설정 변경에도 충돌 방지
 */
function getPuzzleStorageKeyV2(scope: PlayCategorySlug, length: number, dailyKey: string, questionIndex: number): string {
  return `${PUZZLE_PREFIX_V2}:${scope}:${dailyKey}:${length}:q${questionIndex}`;
}

/**
 * ✅ v1 키(레거시): puzzle:${scope}:${dailyKey}
 */
function getPuzzleStorageKeyV1(scope: PlayCategorySlug, dailyKey: string): string {
  return `${PUZZLE_PREFIX_V1}:${scope}:${dailyKey}`;
}

function getCategoryDailyLengthMap(todayKey: string, scopeMap?: StorageScopeMap): Record<PuzzleCategory, number> {
  void todayKey;
  return Object.fromEntries(
    CATEGORY_ORDER.map((category) => {
      const scope = getStorageScope(category, scopeMap);
      return [category, getConfiguredAnswerLength(scope)] as const;
    })
  ) as Record<PuzzleCategory, number>;
}

async function loadFromLegacyStorage(todayKey: string): Promise<DailyState | null> {
  const raw = await AsyncStorage.getItem(getLegacyDailyStorageKey(todayKey));
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<DailyState>;
    const initial = createInitialDailyState(todayKey);

    for (const category of CATEGORY_ORDER) {
      initial.categories[category] = normalizePuzzleState(parsed.categories?.[category]);
    }

    return initial;
  } catch {
    return null;
  }
}

async function loadOneCategoryState(params: {
  category: PuzzleCategory;
  todayKey: string;
  scopeMap?: StorageScopeMap;
  length: number;
  questionIndex: number;
}): Promise<PuzzleState> {
  const { category, todayKey, scopeMap, length, questionIndex } = params;

  const scope = getStorageScope(category, scopeMap);
  const keyV2 = getPuzzleStorageKeyV2(scope, length, todayKey, questionIndex);
  const keyV1 = getPuzzleStorageKeyV1(scope, todayKey);

  const fallback = createDefaultPuzzleState();

  // 1) v2 우선 로드
  const loadedV2 = await safeLoadState(keyV2, fallback, validateSavedState);
  const normalizedV2 = normalizePuzzleState(loadedV2);
  if (normalizedV2 !== fallback || (loadedV2 && JSON.stringify(loadedV2) !== JSON.stringify(fallback))) {
    // v2에 뭔가 있었으면 그대로 사용(정상화 결과 반환)
    // (normalizedV2가 fallback일 수도 있는데, 그건 invalid/empty 처리)
    return normalizedV2;
  }

  // 2) v2가 비어있으면 v1 시도 (마이그레이션)
  const rawV1 = await AsyncStorage.getItem(keyV1);
  if (rawV1) {
    try {
      const parsedV1 = JSON.parse(rawV1) as Partial<PuzzleState>;
      const normalizedV1 = normalizePuzzleState(parsedV1);

      // v1이 정상 데이터면 v2로 마이그레이션
      await AsyncStorage.setItem(keyV2, JSON.stringify(normalizedV1));

      // v1은 제거(충돌 방지)
      await AsyncStorage.removeItem(keyV1);

      return normalizedV1;
    } catch {
      // v1이 깨졌으면 제거하고 fallback
      await AsyncStorage.removeItem(keyV1);
      await AsyncStorage.setItem(keyV2, JSON.stringify(fallback));
      return fallback;
    }
  }

  // 3) 둘 다 없으면 v2에 fallback 저장(초기화)
  await AsyncStorage.setItem(keyV2, JSON.stringify(fallback));
  return fallback;
}

export async function loadDailyState(todayKey: string, scopeMap?: StorageScopeMap, questionIndex?: number): Promise<DailyState> {
  const resolvedQuestionIndex = normalizeQuestionIndex(questionIndex);
  const lengthMap = getCategoryDailyLengthMap(todayKey, scopeMap);

  const entries = await Promise.all(
    CATEGORY_ORDER.map(async (category) => {
      const length = lengthMap[category];
      const state = await loadOneCategoryState({ category, todayKey, scopeMap, length, questionIndex: resolvedQuestionIndex });
      return [category, state] as const;
    })
  );

  const hasAnyState = entries.some(([, state]) => state.attemptsUsed > 0 || state.solved || state.hintUsed || state.rewardHintUsed);

  // 아무 기록이 없으면 레거시 전체 DailyState(jamo.dailyState:YYYYMMDD)도 한 번만 마이그레이션
  if (!hasAnyState && resolvedQuestionIndex === DEFAULT_QUESTION_INDEX) {
    const legacy = await loadFromLegacyStorage(todayKey);
    if (legacy) {
      await saveDailyState(todayKey, legacy, scopeMap, resolvedQuestionIndex);
      return legacy;
    }
  }

  const nextState: DailyState = {
    todayKey,
    categories: Object.fromEntries(entries) as Record<PuzzleCategory, PuzzleState>,
  };

  return nextState;
}

export async function saveDailyState(
  todayKey: string,
  state: DailyState,
  scopeMap?: StorageScopeMap,
  questionIndex?: number
): Promise<void> {
  const resolvedQuestionIndex = normalizeQuestionIndex(questionIndex);
  const lengthMap = getCategoryDailyLengthMap(todayKey, scopeMap);

  await Promise.all(
    CATEGORY_ORDER.map(async (category) => {
      const length = lengthMap[category];
      const scope = getStorageScope(category, scopeMap);
      const normalized = normalizePuzzleState(state.categories[category]);
      const keyV2 = getPuzzleStorageKeyV2(scope, length, todayKey, resolvedQuestionIndex);

      await AsyncStorage.setItem(keyV2, JSON.stringify(normalized));

      // ✅ 혹시 남아있을 v1 키 제거(중복/오염 방지)
      const keyV1 = getPuzzleStorageKeyV1(scope, todayKey);
      await AsyncStorage.removeItem(keyV1);
    })
  );

  const keys = await loadHistoryKeys();
  if (!keys.includes(todayKey)) {
    const updated = [...keys, todayKey].sort();
    await AsyncStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(updated));
  }
}

export async function loadHistoryKeys(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(STORAGE_HISTORY_KEY);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed.filter((x) => /^\d{8}$/.test(x)).sort() : [];
  } catch {
    return [];
  }
}

export async function loadHistoryStates(): Promise<Record<string, DailyState>> {
  const keys = await loadHistoryKeys();
  const entries = await Promise.all(
    keys.map(async (key) => {
      const state = await loadDailyState(key);
      return [key, state] as const;
    })
  );

  return Object.fromEntries(entries);
}
