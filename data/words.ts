import { IS_EN_APP } from '@/lib/appLocale';
import { normalizeGuess as normalizeKoGuess } from '@/utils/jamoNormalize';
import type { PlayCategorySlug, PuzzleCategory, WordEntry } from '@/types/puzzle';

import * as EN from '@/data/words.en';
import * as KO from '@/data/words.ko';

type WordsModule = typeof KO;

const WORDS_IMPL: WordsModule = (IS_EN_APP ? (EN as unknown as WordsModule) : KO) as WordsModule;

export type CategoryLengthWordBank = KO.CategoryLengthWordBank;

export const BASIC_WORDS = WORDS_IMPL.BASIC_WORDS;
export const ADVANCED_WORDS = WORDS_IMPL.ADVANCED_WORDS;
export const CHOSEONG_WORDS = WORDS_IMPL.CHOSEONG_WORDS;
export const HARD_WORDS = WORDS_IMPL.HARD_WORDS;
export const DAILY_WORDS = WORDS_IMPL.DAILY_WORDS;
export const IDIOM_ENTRIES = WORDS_IMPL.IDIOM_ENTRIES;
export const IDIOM_WORDS = WORDS_IMPL.IDIOM_WORDS;
export const WORDS = WORDS_IMPL.WORDS;
export const WORD_BANK_BY_CATEGORY_AND_LENGTH = WORDS_IMPL.WORD_BANK_BY_CATEGORY_AND_LENGTH;

export const getAvailableLengths = WORDS_IMPL.getAvailableLengths;
export const getConfiguredAnswerLength = WORDS_IMPL.getConfiguredAnswerLength;
export const getDailyAnswerLength = WORDS_IMPL.getDailyAnswerLength;
export const getWordsByCategoryAndLength = WORDS_IMPL.getWordsByCategoryAndLength;
export const getWordsBySlugAndLength = WORDS_IMPL.getWordsBySlugAndLength;
export const getDailyAnswer = WORDS_IMPL.getDailyAnswer;
export const getDailyAnswerBySlug = WORDS_IMPL.getDailyAnswerBySlug;
export const getDailyAnswerBySlugAndQuestion = WORDS_IMPL.getDailyAnswerBySlugAndQuestion;
export const getWordPoolBySlug = WORDS_IMPL.getWordPoolBySlug;

export function normalizeAllowedGuess(word: string, cols: number): string {
  if (IS_EN_APP && typeof EN.normalizeAllowedGuess === 'function') {
    return EN.normalizeAllowedGuess(word, cols);
  }

  return normalizeKoGuess(word, { cols });
}

export function getWordPool(categorySlug: PlayCategorySlug): WordEntry[] {
  return getWordPoolBySlug(categorySlug);
}

export function getCategoryWordBank(category: PuzzleCategory): Record<number, WordEntry[]> {
  return WORD_BANK_BY_CATEGORY_AND_LENGTH[category] ?? {};
}
