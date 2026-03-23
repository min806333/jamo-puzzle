import { IS_EN_APP } from '@/lib/appLocale';

export type AchievementType = 'standard' | 'incremental';

export type AchievementKey =
  | 'FIRST_CLEAR'
  | 'ONE_TRY'
  | 'NO_HINT'
  | 'FIRST_HINT_USE'
  | 'FIRST_REWARD_HINT_USE'
  | 'STREAK_3'
  | 'TODAY_FIRST_PLAY'
  | 'TODAY_FIRST_CLEAR'
  | 'TRIVIA_PLAY_10'
  | 'CLEAR_10'
  | 'CLEAR_50';

export interface AchievementDefinition {
  key: AchievementKey;
  title: string;
  description: string;
  type: AchievementType;
  maxSteps?: number;
  playGamesId?: string;
}

function text(ko: string, en: string): string {
  return IS_EN_APP ? en : ko;
}

export const ACHIEVEMENTS: Record<AchievementKey, AchievementDefinition> = {
  FIRST_CLEAR: {
    key: 'FIRST_CLEAR',
    title: text('첫 클리어', 'First Clear'),
    description: text('처음으로 퍼즐을 클리어했어요.', 'Clear a puzzle for the first time.'),
    type: 'standard',
  },
  ONE_TRY: {
    key: 'ONE_TRY',
    title: text('한 번에 정답', 'One Try'),
    description: text('한 번의 시도로 퍼즐을 클리어했어요.', 'Clear a puzzle in a single guess.'),
    type: 'standard',
  },
  NO_HINT: {
    key: 'NO_HINT',
    title: text('힌트 없이 클리어', 'No Hint Clear'),
    description: text('힌트를 사용하지 않고 퍼즐을 클리어했어요.', 'Clear a puzzle without using hints.'),
    type: 'standard',
  },
  FIRST_HINT_USE: {
    key: 'FIRST_HINT_USE',
    title: text('첫 힌트 사용', 'First Hint'),
    description: text('일반 힌트를 처음 사용했어요.', 'Use a normal hint for the first time.'),
    type: 'standard',
  },
  FIRST_REWARD_HINT_USE: {
    key: 'FIRST_REWARD_HINT_USE',
    title: text('보상 힌트 첫 사용', 'Reward Hint'),
    description: text('보상 힌트를 처음 사용했어요.', 'Use a reward hint for the first time.'),
    type: 'standard',
  },
  STREAK_3: {
    key: 'STREAK_3',
    title: text('3연속 클리어', '3 Clear Streak'),
    description: text('세 번 연속으로 퍼즐을 클리어했어요.', 'Clear puzzles three times in a row.'),
    type: 'standard',
  },
  TODAY_FIRST_PLAY: {
    key: 'TODAY_FIRST_PLAY',
    title: text('오늘의 퍼즐 첫 도전', 'First Daily Attempt'),
    description: text('오늘의 퍼즐에 처음 도전했어요.', 'Play the daily puzzle for the first time.'),
    type: 'standard',
  },
  TODAY_FIRST_CLEAR: {
    key: 'TODAY_FIRST_CLEAR',
    title: text('오늘의 퍼즐 첫 클리어', 'First Daily Clear'),
    description: text('오늘의 퍼즐을 처음 클리어했어요.', 'Clear the daily puzzle for the first time.'),
    type: 'standard',
  },
  TRIVIA_PLAY_10: {
    key: 'TRIVIA_PLAY_10',
    title: text('심화 퍼즐 10회', 'Advanced x10'),
    description: text('심화 퍼즐을 10번 플레이했어요.', 'Play the Advanced category 10 times.'),
    type: 'incremental',
    maxSteps: 10,
  },
  CLEAR_10: {
    key: 'CLEAR_10',
    title: text('10회 클리어', '10 Clears'),
    description: text('퍼즐을 10번 클리어했어요.', 'Clear 10 puzzles.'),
    type: 'incremental',
    maxSteps: 10,
  },
  CLEAR_50: {
    key: 'CLEAR_50',
    title: text('50회 클리어', '50 Clears'),
    description: text('퍼즐을 50번 클리어했어요.', 'Clear 50 puzzles.'),
    type: 'incremental',
    maxSteps: 50,
  },
};

export const ACHIEVEMENT_LIST: AchievementDefinition[] = Object.values(ACHIEVEMENTS);
