import {
  getDailyAnswerBySlugAndQuestion,
  getWordsBySlugAndLength,
  normalizeAllowedGuess,
  WORD_BANK_BY_CATEGORY_AND_LENGTH,
} from '@/data/words';
import { getTodayKeySeoul } from '@/lib/daily/seed';
import type { PlayCategorySlug, PuzzleCategory, WordEntry } from '@/types/puzzle';
import { STR } from '@/utils/strings';
import { normalizeEnglishGuess, normalizeEnglishWord, tokenizeEnglishWord } from '@/utils/english';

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
  basic: 'APPLE',
  trivia: 'PLANET',
  initial: 'FOREST',
  hard: 'THEORY',
  idiom: 'TACTIC',
};

const DEV_TEST_MODE = process.env.EXPO_PUBLIC_DEV_TEST === '1';

function toAnswerTokens(word: string): string[] {
  return tokenizeEnglishWord(word);
}

function toGuessSignature(word: string): string {
  return normalizeEnglishGuess(word);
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

  let normalizedWord = normalizeEnglishWord(selected.word);
  let answerJamo = toAnswerTokens(normalizedWord);
  if (answerJamo.length === 0) {
    const fallback = getFlattenedAllowedWords('basic')[0];
    normalizedWord = normalizeEnglishWord(fallback?.word ?? 'APPLE');
    answerJamo = toAnswerTokens(normalizedWord);
  }
  const answerLength = answerJamo.length;

  const allowWords = DEV_TEST_MODE
    ? getFlattenedAllowedWords(category)
    : getWordsBySlugAndLength(categorySlug, answerLength);

  const allowJamoSet = new Set(
    allowWords
      .map((word) => normalizeAllowedGuess(toGuessSignature(word.word), answerLength))
      .filter((guess): guess is string => guess.length > 0)
  );

  return {
    category,
    label: categorySlug === 'today' ? STR.todayPuzzle.title : getCategoryLabel(category),
    word: normalizedWord,
    answerJamo,
    answerLength,
    allowJamoSet,
    hint: selected.hint,
    meaning: selected.meaning,
    topic: selected.topic,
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
        label: meta.title,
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
