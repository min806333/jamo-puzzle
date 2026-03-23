import { getTodayKeySeoul } from '@/lib/daily/seed';
import type { DailyState, PuzzleCategory } from '@/types/puzzle';

export interface ComputedCategoryStats {
  category: PuzzleCategory;
  played: number;
  solved: number;
  successRate: number;
}

export interface ComputedStats {
  successRate: number;
  averageAttempts: number;
  categoryRates: ComputedCategoryStats[];
}

const CATEGORY_ORDER: PuzzleCategory[] = ['basic', 'trivia', 'initial', 'hard', 'idiom'];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function parseKey(key: string): Date {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(4, 6));
  const d = Number(key.slice(6, 8));
  return new Date(Date.UTC(y, m - 1, d));
}

function keyFromDateUTC(date: Date): string {
  const y = date.getUTCFullYear().toString().padStart(4, '0');
  const m = (date.getUTCMonth() + 1).toString().padStart(2, '0');
  const d = date.getUTCDate().toString().padStart(2, '0');
  return `${y}${m}${d}`;
}

function toStates(input: Record<string, DailyState> | DailyState[]): DailyState[] {
  return Array.isArray(input) ? input : Object.values(input);
}

export function updateStreak(historyKeysSortedAsc: string[], solvedToday: boolean): number {
  if (!solvedToday) return 0;

  const solvedKeys = new Set(historyKeysSortedAsc);
  const today = getTodayKeySeoul();
  solvedKeys.add(today);

  let streak = 0;
  let cursor = parseKey(today);

  while (solvedKeys.has(keyFromDateUTC(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return streak;
}

export function computeStats(allHistoryStates: Record<string, DailyState> | DailyState[]): ComputedStats {
  const states = toStates(allHistoryStates);

  let totalPlayed = 0;
  let totalSolved = 0;
  let totalAttempts = 0;

  const categoryCounter = new Map<PuzzleCategory, { played: number; solved: number }>(
    CATEGORY_ORDER.map((c) => [c, { played: 0, solved: 0 }])
  );

  for (const day of states) {
    for (const category of CATEGORY_ORDER) {
      const p = day.categories[category];
      const played = p.attemptsUsed > 0 || p.status === 'solved' || p.status === 'failed';
      if (!played) continue;

      totalPlayed += 1;
      totalAttempts += p.attemptsUsed;

      const current = categoryCounter.get(category);
      if (!current) continue;
      current.played += 1;

      if (p.solved || p.status === 'solved') {
        totalSolved += 1;
        current.solved += 1;
      }
    }
  }

  const successRate = totalPlayed === 0 ? 0 : round1((totalSolved / totalPlayed) * 100);
  const averageAttempts = totalPlayed === 0 ? 0 : round1(totalAttempts / totalPlayed);

  const categoryRates = CATEGORY_ORDER.map((category) => {
    const current = categoryCounter.get(category) ?? { played: 0, solved: 0 };
    return {
      category,
      played: current.played,
      solved: current.solved,
      successRate: current.played === 0 ? 0 : round1((current.solved / current.played) * 100),
    };
  });

  return {
    successRate,
    averageAttempts,
    categoryRates,
  };
}
