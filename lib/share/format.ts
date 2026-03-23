import type { PuzzleCategory } from '@/types/puzzle';
import type { KordlePrefs } from '@/types/prefs';
import { toCompatJamo } from '@/utils/jamoDisplay';
import { STR } from '@/utils/strings';
import { normalizeKo } from '@/utils/text';

export interface DailyCategoryShareResult {
  category: PuzzleCategory;
  label: string;
  solved: boolean;
  attemptsUsed: number;
  maxAttempts: number;
}

const ORDER: PuzzleCategory[] = ['basic', 'trivia', 'initial', 'hard', 'idiom'];

function patternLine(item: DailyCategoryShareResult): string {
  const max = Math.max(1, item.maxAttempts);
  const used = Math.min(Math.max(item.attemptsUsed, 0), max);
  const solvedPattern = `${'O'.repeat(used)}${'-'.repeat(Math.max(0, max - used))}`;
  return toCompatJamo(normalizeKo(`${item.label} ${item.solved ? solvedPattern : 'X'.repeat(max)}`));
}

export function formatDailyShareText(
  todayISO: string,
  resultsByCategory: DailyCategoryShareResult[],
  options?: { prefs?: KordlePrefs; streak?: number; link?: string }
): string {
  const sorted = [...resultsByCategory].sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category));
  const solvedCount = sorted.filter((x) => x.solved).length;
  const totalAttempts = sorted.reduce((sum, x) => sum + x.attemptsUsed, 0);

  const lines = [
    toCompatJamo(normalizeKo(STR.share.dailyTitle(todayISO))),
    toCompatJamo(normalizeKo(STR.share.dailySummary(solvedCount, totalAttempts))),
    ...sorted.slice(0, 5).map(patternLine),
  ];

  if (options?.prefs?.includeStreak && typeof options.streak === 'number') {
    lines.push(toCompatJamo(normalizeKo(STR.share.streak(options.streak))));
  }

  if (options?.prefs?.includeLink && options.link) {
    lines.push(options.link);
  }

  lines.push(toCompatJamo(normalizeKo(STR.share.challenge)));

  return lines.slice(0, 10).join('\n');
}
