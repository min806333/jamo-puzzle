import { pickDailyIndex } from '@/utils/hash';

export interface BaseWordEntry {
  allow: boolean;
}

export function pickDailyWord<T extends BaseWordEntry>(
  category: string,
  words: T[],
  todayKey: string
): T {
  const allowedWords = words.filter((word) => word.allow);

  if (allowedWords.length === 0) {
    throw new Error(`No allowed words for category: ${category}`);
  }

  const seed = `${todayKey}:${category}`;
  const index = pickDailyIndex(seed, allowedWords.length);

  return allowedWords[index];
}
