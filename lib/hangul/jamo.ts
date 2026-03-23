export interface DecomposedSyllable {
  cho: string;
  jung: string;
  jong?: string;
}

export interface DecomposedWord {
  syllables: DecomposedSyllable[];
  jamoFlat: string[];
}

const CHO = [
  'ㄱ',
  'ㄲ',
  'ㄴ',
  'ㄷ',
  'ㄸ',
  'ㄹ',
  'ㅁ',
  'ㅂ',
  'ㅃ',
  'ㅅ',
  'ㅆ',
  'ㅇ',
  'ㅈ',
  'ㅉ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
] as const;

const JUNG = [
  'ㅏ',
  'ㅐ',
  'ㅑ',
  'ㅒ',
  'ㅓ',
  'ㅔ',
  'ㅕ',
  'ㅖ',
  'ㅗ',
  'ㅘ',
  'ㅙ',
  'ㅚ',
  'ㅛ',
  'ㅜ',
  'ㅝ',
  'ㅞ',
  'ㅟ',
  'ㅠ',
  'ㅡ',
  'ㅢ',
  'ㅣ',
] as const;

const JONG = [
  '',
  'ㄱ',
  'ㄲ',
  'ㄳ',
  'ㄴ',
  'ㄵ',
  'ㄶ',
  'ㄷ',
  'ㄹ',
  'ㄺ',
  'ㄻ',
  'ㄼ',
  'ㄽ',
  'ㄾ',
  'ㄿ',
  'ㅀ',
  'ㅁ',
  'ㅂ',
  'ㅄ',
  'ㅅ',
  'ㅆ',
  'ㅇ',
  'ㅈ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
] as const;

const HANGUL_BASE = 0xac00;
const HANGUL_LAST = 0xd7a3;
const JUNG_COUNT = 21;
const JONG_COUNT = 28;

function isCompleteHangulSyllable(ch: string): boolean {
  if (ch.length !== 1) return false;
  const code = ch.charCodeAt(0);
  return code >= HANGUL_BASE && code <= HANGUL_LAST;
}

export function decomposeSyllable(ch: string): DecomposedSyllable {
  if (!isCompleteHangulSyllable(ch)) {
    throw new RangeError(`decomposeSyllable expects a complete Hangul syllable: "${ch}"`);
  }

  const offset = ch.charCodeAt(0) - HANGUL_BASE;
  const choIndex = Math.floor(offset / (JUNG_COUNT * JONG_COUNT));
  const jungIndex = Math.floor((offset % (JUNG_COUNT * JONG_COUNT)) / JONG_COUNT);
  const jongIndex = offset % JONG_COUNT;

  const cho = CHO[choIndex];
  const jung = JUNG[jungIndex];
  const jong = JONG[jongIndex];

  return jong ? { cho, jung, jong } : { cho, jung };
}

export function decomposeWord(word: string): DecomposedWord {
  const chars = Array.from(word);
  const syllables = chars.map((ch) => decomposeSyllable(ch));

  const jamoFlat = syllables.flatMap((syllable) =>
    syllable.jong ? [syllable.cho, syllable.jung, syllable.jong] : [syllable.cho, syllable.jung]
  );

  return { syllables, jamoFlat };
}

export function getInitials(word: string): string {
  return decomposeWord(word)
    .syllables.map((syllable) => syllable.cho)
    .join('');
}

