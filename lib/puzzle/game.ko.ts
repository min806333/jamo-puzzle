import {
  getDailyAnswerBySlugAndQuestion,
  getWordsBySlugAndLength,
  WORD_BANK_BY_CATEGORY_AND_LENGTH,
} from '@/data/words';
import { getTodayKeySeoul } from '@/lib/daily/seed';
import { decomposeWord, getInitials } from '@/lib/hangul/jamo';
import type { PlayCategorySlug, PuzzleCategory, WordEntry } from '@/types/puzzle';
import { normalizeGuess, toCompat } from '@/utils/jamoNormalize';
import { STR } from '@/utils/strings';
import { normalizeKo } from '@/utils/text';

export interface CategoryMeta {
  category: PuzzleCategory;
  title: string;
  subtitle: string;
}

export interface DailyPuzzleMeta {
  category: PuzzleCategory;
  label: string;
  word: string;
  answerJamo: string[];
  answerLength: number;
  allowJamoSet: Set<string>;
  hint?: string;
  meaning?: string;
  topic?: string;
}

const CATEGORY_META: CategoryMeta[] = [
  { category: 'basic', title: STR.categoryTitle.basic, subtitle: STR.categoryDesc.basic },
  { category: 'trivia', title: STR.categoryTitle.trivia, subtitle: STR.categoryDesc.trivia },
  { category: 'initial', title: STR.categoryTitle.initial, subtitle: STR.categoryDesc.initial },
  { category: 'hard', title: STR.categoryTitle.hard, subtitle: STR.categoryDesc.hard },
  { category: 'idiom', title: STR.categoryTitle.idiom, subtitle: STR.categoryDesc.idiom },
];

const DEV_FIXED_ANSWER: Record<PuzzleCategory, string> = {
  basic: '\uAC15\uC544\uC9C0',
  trivia: '\uC778\uC290\uB9B0',
  initial: '\uC11C\uC6B8\uC232',
  hard: '\uAD11\uD569\uC131',
  idiom: '\uC77C\uC11D\uC774\uC870',
};

const DEV_TEST_MODE = process.env.EXPO_PUBLIC_DEV_TEST === '1';

function toAnswerJamo(category: PuzzleCategory, word: string): string[] {
  const raw = category === 'initial' ? getInitials(word) : decomposeWord(word).jamoFlat.join('');
  return Array.from(toCompat(raw));
}

function toGuessSignature(category: PuzzleCategory, word: string): string {
  return toAnswerJamo(category, word).join('');
}

function getFlattenedAllowedWords(category: PuzzleCategory): WordEntry[] {
  const lengthMap = WORD_BANK_BY_CATEGORY_AND_LENGTH[category];
  return Object.values(lengthMap).flat();
}

function resolvePuzzleCategoryFromSlug(categorySlug: PlayCategorySlug): PuzzleCategory {
  return categorySlug === 'today' ? 'basic' : categorySlug;
}

export function buildPuzzleMetaFromEntry(categorySlug: PlayCategorySlug, selected: WordEntry): DailyPuzzleMeta {
  const category = resolvePuzzleCategoryFromSlug(categorySlug);

  let normalizedWord = normalizeKo(selected.word);
  let answerJamo = toAnswerJamo(category, normalizedWord);
  if (answerJamo.length === 0) {
    const fallback = getFlattenedAllowedWords('basic')[0];
    normalizedWord = normalizeKo(fallback?.word ?? '강물');
    answerJamo = toAnswerJamo('basic', normalizedWord);
  }
  const answerLength = answerJamo.length;

  const allowWords = DEV_TEST_MODE
    ? getFlattenedAllowedWords(category)
    : getWordsBySlugAndLength(categorySlug, answerLength);

  const allowJamoSet = new Set(
    allowWords
      .map((word) => normalizeGuess(toGuessSignature(category, normalizeKo(word.word)), { cols: answerLength }))
      .filter((guess): guess is string => guess.length > 0)
  );

  return {
    category,
    label: normalizeKo(categorySlug === 'today' ? STR.todayPuzzle.title : getCategoryLabel(category)),
    word: normalizedWord,
    answerJamo,
    answerLength,
    allowJamoSet,
    hint: selected.hint ? normalizeKo(selected.hint) : undefined,
    meaning: selected.meaning ? normalizeKo(selected.meaning) : undefined,
    topic: selected.topic ? normalizeKo(selected.topic) : undefined,
  };
}

function buildDailyPuzzleMeta(categorySlug: PlayCategorySlug, todayKey: string, questionIndex = 1): DailyPuzzleMeta {
  const category = resolvePuzzleCategoryFromSlug(categorySlug);
  const devCandidate = { id: `dev-${categorySlug}`, word: DEV_FIXED_ANSWER[category], allow: true } as WordEntry;
  const selected = DEV_TEST_MODE ? devCandidate : getDailyAnswerBySlugAndQuestion(categorySlug, questionIndex, todayKey);
  return buildPuzzleMetaFromEntry(categorySlug, selected);
}

export function getCategoryMeta(): CategoryMeta[] {
  return CATEGORY_META;
}

export function getCategoryLabel(category: PuzzleCategory): string {
  return CATEGORY_META.find((x) => x.category === category)?.title ?? category;
}

export function getDailyPuzzleMap(todayKey = getTodayKeySeoul()): Record<PuzzleCategory, DailyPuzzleMeta> {
  const entries = CATEGORY_META.map((meta) => {
    const puzzleMeta = buildDailyPuzzleMeta(meta.category, todayKey);

    return [
      meta.category,
      {
        ...puzzleMeta,
        label: normalizeKo(meta.title),
      },
    ] as const;
  });

  return Object.fromEntries(entries) as Record<PuzzleCategory, DailyPuzzleMeta>;
}

export function getDailyPuzzleBySlug(categorySlug: PlayCategorySlug, todayKey = getTodayKeySeoul()): DailyPuzzleMeta {
  return buildDailyPuzzleMeta(categorySlug, todayKey, 1);
}

export function getDailyPuzzleBySlugAndQuestion(
  categorySlug: PlayCategorySlug,
  questionIndex: number,
  todayKey = getTodayKeySeoul()
): DailyPuzzleMeta {
  return buildDailyPuzzleMeta(categorySlug, todayKey, questionIndex);
}
