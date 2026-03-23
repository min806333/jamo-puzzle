import type { AchievementKey } from '@/lib/achievements/definitions';

export interface AchievementEvaluationInput {
  didWin: boolean;
  didFinish: boolean;
  attemptsUsed: number;
  hintUsed: boolean;
  rewardHintUsed: boolean;
  category: string;
  streak?: number;
  totalClearsBefore: number;
}

export interface AchievementEvaluationResult {
  newlyUnlockedKeys: AchievementKey[];
  newlyProgressedKeys: AchievementKey[];
}

export function evaluateAchievements(input: AchievementEvaluationInput): AchievementEvaluationResult {
  const newlyUnlockedKeys: AchievementKey[] = [];
  const newlyProgressedKeys: AchievementKey[] = [];

  if (input.didFinish && input.category === 'trivia') {
    newlyProgressedKeys.push('TRIVIA_PLAY_10');
  }

  if (input.didFinish && input.category === 'today') {
    newlyUnlockedKeys.push('TODAY_FIRST_PLAY');
  }

  if (!input.didWin) {
    return { newlyUnlockedKeys, newlyProgressedKeys };
  }

  if (input.totalClearsBefore === 0) newlyUnlockedKeys.push('FIRST_CLEAR');
  if (input.attemptsUsed === 1) newlyUnlockedKeys.push('ONE_TRY');
  if (!input.hintUsed) newlyUnlockedKeys.push('NO_HINT');
  if (input.hintUsed) newlyUnlockedKeys.push('FIRST_HINT_USE');
  if (input.rewardHintUsed) newlyUnlockedKeys.push('FIRST_REWARD_HINT_USE');
  if (input.category === 'today') newlyUnlockedKeys.push('TODAY_FIRST_CLEAR');

  const streak = input.streak ?? 0;
  if (streak >= 3) newlyUnlockedKeys.push('STREAK_3');

  newlyProgressedKeys.push('CLEAR_10', 'CLEAR_50');

  return { newlyUnlockedKeys, newlyProgressedKeys };
}
