import type { PlayCategorySlug, PuzzleCategory, WordEntry } from '@/types/puzzle';
import { COLS } from '@/types/puzzle';
import { getKoreaDailyKey } from '@/utils/daily';
import { normalizeEnglishGuess, normalizeEnglishWord, tokenizeEnglishWord } from '@/utils/english';
import { pickDailyIndex } from '@/utils/hash';

export type CategoryLengthWordBank = Record<PuzzleCategory, Record<number, WordEntry[]>>;

const DEFAULT_CONFIGURED_LENGTH = COLS;

export const BASIC_WORDS = [
  'APPLE',
  'BASKET',
  'BOTTLE',
  'BUTTON',
  'CANDLE',
  'CARPET',
  'CHAIR',
  'COOKIE',
  'FAUCET',
  'GARDEN',
  'HAMMER',
  'HANDLE',
  'ISLAND',
  'JACKET',
  'KETTLE',
  'LADDER',
  'MAGNET',
  'MARKET',
  'MIRROR',
  'NAPKIN',
  'NOODLE',
  'ORANGE',
  'PANTRY',
  'PENCIL',
  'PILLOW',
  'POCKET',
  'RABBIT',
  'RIVER',
  'ROCKET',
  'SADDLE',
  'SILVER',
  'TICKET',
  'TOMATO',
  'TUNNEL',
  'VELVET',
  'WALNUT',
  'WINDOW',
  'WINTER',
  'ZIPPER',
  'CLOSET',
];

export const ADVANCED_WORDS = [
  'ANCHOR',
  'BARLEY',
  'BEACON',
  'CANYON',
  'CIPHER',
  'FABRIC',
  'FOSSIL',
  'GUTTER',
  'HARBOR',
  'KERNEL',
  'LAGOON',
  'LEDGER',
  'MARBLE',
  'MEADOW',
  'MODULE',
  'MUSEUM',
  'NECTAR',
  'ORBIT',
  'OXYGEN',
  'PARCEL',
  'PEBBLE',
  'PLANET',
  'POLLEN',
  'PRISM',
  'QUARTZ',
  'CAVERN',
  'SIGNAL',
  'SOCKET',
  'STATUE',
  'SUBWAY',
  'SUMMIT',
  'TIMBER',
  'TRENCH',
  'VESSEL',
  'TEMPLE',
  'GALAXY',
  'NICKEL',
  'PLAZA',
  'CANVAS',
  'THRONE',
];

export const CHOSEONG_WORDS = [
  'ACORN',
  'BRANCH',
  'BREEZE',
  'CEDAR',
  'CLOUD',
  'CLOVER',
  'CORAL',
  'CANYON',
  'DAWN',
  'DESERT',
  'DUNE',
  'FERN',
  'FOREST',
  'GROVE',
  'HERON',
  'LAGOON',
  'MAPLE',
  'MEADOW',
  'MOSS',
  'ORCHID',
  'PEBBLE',
  'PETAL',
  'PINE',
  'POLLEN',
  'REEF',
  'RIPPLE',
  'ROBIN',
  'SPRUCE',
  'STREAM',
  'SUNSET',
  'TUNDRA',
  'VALLEY',
  'WILLOW',
  'BRIAR',
  'SHORE',
  'CREEK',
  'BLOOM',
  'SEED',
  'THORN',
  'BROOK',
];

export const HARD_WORDS = [
  'ASPECT',
  'AXIOM',
  'BURDEN',
  'CANON',
  'CLAUSE',
  'DOMAIN',
  'ETHICS',
  'ETHOS',
  'FACTOR',
  'FORMAT',
  'IMPACT',
  'INTENT',
  'LOGIC',
  'MARGIN',
  'MATRIX',
  'MAXIM',
  'METHOD',
  'MOTIVE',
  'NUANCE',
  'NOTION',
  'ORIGIN',
  'PARITY',
  'POLICY',
  'REASON',
  'RUBRIC',
  'SCHEMA',
  'SYMBOL',
  'SYSTEM',
  'TARGET',
  'TENET',
  'THEORY',
  'THESIS',
  'TROPE',
  'VECTOR',
  'VISION',
  'SYNTAX',
  'REFLEX',
  'STANCE',
  'SCHEME',
  'VORTEX',
];

export const DAILY_WORDS = [
  'APPLE',
  'BOTTLE',
  'CHAIR',
  'COOKIE',
  'GARDEN',
  'JACKET',
  'KETTLE',
  'MARKET',
  'MIRROR',
  'ORANGE',
  'PENCIL',
  'POCKET',
  'RABBIT',
  'RIVER',
  'ROCKET',
  'SILVER',
  'TICKET',
  'TOMATO',
  'WINDOW',
  'WINTER',
];

export const IDIOM_ENTRIES: WordEntry[] = [
  { id: 'idiom-1', word: 'ALIBI', allow: true, hint: 'An explanation meant to place someone elsewhere.' },
  { id: 'idiom-2', word: 'BYPASS', allow: true, hint: 'A route or method that goes around an obstacle.' },
  { id: 'idiom-3', word: 'CANDOR', allow: true, hint: 'Direct honesty that does not hide much.' },
  { id: 'idiom-4', word: 'CREDO', allow: true, hint: 'A short belief statement someone lives by.' },
  { id: 'idiom-5', word: 'DECODE', allow: true, hint: 'To pull hidden meaning out of a message.' },
  { id: 'idiom-6', word: 'ETHIC', allow: true, hint: 'A moral rule or value that guides conduct.' },
  { id: 'idiom-7', word: 'FACADE', allow: true, hint: 'An outward face that hides what is behind it.' },
  { id: 'idiom-8', word: 'GIST', allow: true, hint: 'The core point without all the detail.' },
  { id: 'idiom-9', word: 'HAZARD', allow: true, hint: 'A condition that raises the chance of harm.' },
  { id: 'idiom-10', word: 'JUGGLE', allow: true, hint: 'To keep several demands moving at once.' },
  { id: 'idiom-11', word: 'OFFSET', allow: true, hint: 'Something that balances part of a loss or cost.' },
  { id: 'idiom-12', word: 'PAYOFF', allow: true, hint: 'The return after effort finally pays.' },
  { id: 'idiom-13', word: 'RECKON', allow: true, hint: 'To judge or estimate after thinking it through.' },
  { id: 'idiom-14', word: 'RESCUE', allow: true, hint: 'An act of saving someone from danger.' },
  { id: 'idiom-15', word: 'TACTIC', allow: true, hint: 'A practical move chosen for immediate advantage.' },
  { id: 'idiom-16', word: 'TWIST', allow: true, hint: 'A sharp turn away from the expected.' },
  { id: 'idiom-17', word: 'UPSHOT', allow: true, hint: 'The end result after everything plays out.' },
  { id: 'idiom-18', word: 'VIRTUE', allow: true, hint: 'A character strength seen as morally good.' },
  { id: 'idiom-19', word: 'WISDOM', allow: true, hint: 'Sound judgment shaped by experience.' },
  { id: 'idiom-20', word: 'BEACON', allow: true, hint: 'A signal that guides or warns from a distance.' },
];

export const IDIOM_WORDS = IDIOM_ENTRIES.map((entry) => entry.word);

export const WORDS: Record<PlayCategorySlug, string[]> = {
  basic: BASIC_WORDS,
  trivia: ADVANCED_WORDS,
  initial: CHOSEONG_WORDS,
  hard: HARD_WORDS,
  idiom: IDIOM_WORDS,
  today: DAILY_WORDS,
};

const CATEGORY_ORDER: PuzzleCategory[] = ['basic', 'trivia', 'initial', 'hard', 'idiom'];

function resolveCategoryFromSlug(slug: PlayCategorySlug): PuzzleCategory {
  return slug === 'today' ? 'basic' : slug;
}

function getWordLengthForSlug(_slug: PlayCategorySlug, word: string): number {
  return tokenizeEnglishWord(word).length;
}

function toWordEntries(slug: PlayCategorySlug, words: string[]): WordEntry[] {
  return words.map((word, index) => ({
    id: `${slug}-${index + 1}`,
    word: normalizeEnglishWord(word),
    allow: true,
  }));
}

function getSlugPool(slug: PlayCategorySlug): WordEntry[] {
  if (slug === 'idiom') return IDIOM_ENTRIES.map((entry) => ({ ...entry, word: normalizeEnglishWord(entry.word) }));
  const source = WORDS[slug] ?? [];
  const fixed = toWordEntries(slug, source);
  if (fixed.length > 0) return fixed;
  return toWordEntries('basic', WORDS.basic);
}

export function getWordPoolBySlug(slug: PlayCategorySlug): WordEntry[] {
  return getSlugPool(slug);
}

function getCategoryPool(category: PuzzleCategory): WordEntry[] {
  return getSlugPool(category);
}

export const WORD_BANK_BY_CATEGORY_AND_LENGTH: CategoryLengthWordBank = CATEGORY_ORDER.reduce(
  (acc, category) => {
    const grouped = getCategoryPool(category).reduce(
      (lengthMap, entry) => {
        const length = getWordLengthForSlug(category, entry.word);
        if (!lengthMap[length]) lengthMap[length] = [];
        lengthMap[length].push(entry);
        return lengthMap;
      },
      {} as Record<number, WordEntry[]>
    );
    acc[category] = grouped;
    return acc;
  },
  {} as CategoryLengthWordBank
);

export function getAvailableLengths(category: PuzzleCategory): number[] {
  return Object.keys(WORD_BANK_BY_CATEGORY_AND_LENGTH[category] ?? {})
    .map((x) => Number(x))
    .filter((x) => Number.isFinite(x) && x > 0)
    .sort((a, b) => a - b);
}

export function getConfiguredAnswerLength(_categorySlug: PlayCategorySlug): number {
  return DEFAULT_CONFIGURED_LENGTH;
}

export function getDailyAnswerLength(_category: PuzzleCategory, _dailyKey = getKoreaDailyKey()): number {
  return DEFAULT_CONFIGURED_LENGTH;
}

export function getWordsByCategoryAndLength(category: PuzzleCategory, length: number): WordEntry[] {
  const pool = getCategoryPool(category).filter((entry) => getWordLengthForSlug(category, entry.word) === length);
  if (pool.length > 0) return pool;

  const fallback = getCategoryPool('basic').filter((entry) => getWordLengthForSlug('basic', entry.word) === length);
  if (fallback.length > 0) return fallback;

  return getCategoryPool(category);
}

export function getWordsBySlugAndLength(slug: PlayCategorySlug, length: number): WordEntry[] {
  const pool = getSlugPool(slug).filter((entry) => getWordLengthForSlug(slug, entry.word) === length);
  if (pool.length > 0) return pool;

  const fallback = getSlugPool('basic').filter((entry) => getWordLengthForSlug('basic', entry.word) === length);
  if (fallback.length > 0) return fallback;

  return getSlugPool(slug);
}

export function getDailyAnswer(category: PuzzleCategory, length: number, dailyKey = getKoreaDailyKey()): WordEntry {
  const pool = getWordsByCategoryAndLength(category, length);
  const index = pickDailyIndex(`${dailyKey}|${category}|${length}`, pool.length);
  return pool[index] ?? pool[0];
}

export function getDailyAnswerBySlug(slug: PlayCategorySlug, dailyKey = getKoreaDailyKey()): WordEntry {
  const pool = getSlugPool(slug);
  const index = pickDailyIndex(`${dailyKey}|${slug}|any`, pool.length);
  return pool[index] ?? pool[0] ?? { id: 'fallback-basic', word: 'APPLE', allow: true };
}

export function getDailyAnswerBySlugAndQuestion(
  slug: PlayCategorySlug,
  questionIndex: number,
  dailyKey = getKoreaDailyKey()
): WordEntry {
  const pool = getSlugPool(slug);
  if (pool.length === 0) {
    return { id: 'fallback-basic', word: 'APPLE', allow: true };
  }
  const baseIndex = pickDailyIndex(`${dailyKey}|${slug}|any`, pool.length);
  const safeQuestionIndex = Number.isFinite(questionIndex) && questionIndex > 0 ? Math.floor(questionIndex) : 1;
  const index = (baseIndex + (safeQuestionIndex - 1)) % pool.length;
  return pool[index] ?? pool[0];
}

export function normalizeAllowedGuess(word: string, cols: number): string {
  return normalizeEnglishGuess(word, cols);
}
