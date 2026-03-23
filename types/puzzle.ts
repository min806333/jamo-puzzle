export type PuzzleCategory = 'basic' | 'trivia' | 'initial' | 'hard' | 'idiom';
export type PlayCategorySlug = PuzzleCategory | 'today';
export const COLS = 6;
export const ROWS = 6;

export type CellState = 'empty' | 'filled' | 'correct' | 'present' | 'absent' | 'invalid';
export type KeyState = 'unused' | 'absent' | 'present' | 'correct';
export type CardStatus = 'available' | 'in_progress' | 'completed' | 'failed' | 'locked';

export interface PuzzleRowState {
  guess: string;
  cells: CellState[];
  submitted: boolean;
}

export interface PuzzleState {
  status: 'unplayed' | 'in_progress' | 'solved' | 'failed';
  attemptsUsed: number;
  maxAttempts: number;
  solved: boolean;
  currentPuzzleId?: string;
  guesses: string[];
  hintUsed: boolean;
  hintRevealedIndex?: number;
  wrongAttempts: number;
  weakHintStep: 0 | 1 | 2;
  rewardHintUsed: boolean;
  usedHints: string[];
}

export interface DailyState {
  todayKey: string;
  categories: Record<PuzzleCategory, PuzzleState>;
}

export interface DailyPuzzleCardState {
  category: PuzzleCategory;
  title: string;
  subtitle: string;
  status: CardStatus;
  maxAttempts: number;
  attemptsUsed: number;
  solved: boolean;
  solvedQuestions: number;
  totalQuestions: number;
}

export interface WordEntry {
  id: string;
  word: string;
  allow: boolean;
  hint?: string;
  meaning?: string;
  topic?: string;
}

export interface DailyResultSummary {
  dateLabel: string;
  played: number;
  solved: number;
  totalAttempts: number;
  categories: Array<{
    category: PuzzleCategory;
    label: string;
    solved: boolean;
    attemptsUsed: number;
    maxAttempts: number;
  }>;
}

export interface CategorySuccessRate {
  category: PuzzleCategory;
  label: string;
  played: number;
  solved: number;
  successRate: number;
}

export interface OverallStats {
  streakDays: number;
  successRate: number;
  averageAttempts: number;
  totalPlayed: number;
  categoryRates: CategorySuccessRate[];
}

export interface BadgeState {
  badges: {
    streak7: boolean;
    streak14: boolean;
    streak30: boolean;
  };
  stampDays: string[];
}

export interface AppPreferences {
  themeMode: 'light' | 'dark';
  largeText: boolean;
  hapticsEnabled: boolean;
  notificationsEnabled: boolean;
  notificationTime: string;
  removeAds: boolean;
}





