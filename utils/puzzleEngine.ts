import AsyncStorage from '@react-native-async-storage/async-storage';

import { COLS, ROWS } from '@/types/puzzle';
import type { CellState, PuzzleState } from '@/types/puzzle';
import { normalizeGameGuess } from '@/utils/guessNormalize';

export interface GridCell {
  value: string;
  state: CellState;
}

export type GridRows = GridCell[][];

export function createEmptyRows(cols = COLS): GridRows {
  return Array.from({ length: ROWS }, () =>
    Array.from({ length: cols }, () => ({
      value: '',
      state: 'empty' as CellState,
    }))
  );
}

function hasValidRowsShape(rows: unknown): rows is GridRows {
  if (!Array.isArray(rows) || rows.length !== ROWS) return false;

  return rows.every((row) => {
    if (!Array.isArray(row) || row.length !== COLS) return false;
    return row.every((cell) => {
      if (typeof cell !== 'object' || cell === null) return false;
      const maybeCell = cell as { value?: unknown; state?: unknown };
      return typeof maybeCell.value === 'string' && typeof maybeCell.state === 'string';
    });
  });
}

function hasFilledFirstRow(rows: GridRows): boolean {
  return rows[0].some((cell) => cell.value !== '');
}

function normalizeGuesses(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((guess) => (typeof guess === 'string' ? normalizeGameGuess(guess) : ''))
    .filter((guess) => guess.length > 0);
}

function hasValidDynamicGuessLength(guesses: string[]): boolean {
  if (guesses.length === 0) return true;
  const lengths = new Set(guesses.map((guess) => Array.from(guess).length));
  if (lengths.size !== 1) return false;
  const [length] = Array.from(lengths);
  return length > 0 && length <= 24;
}

export function validateSavedState(raw: unknown, fallback: PuzzleState): PuzzleState | null {
  if (typeof raw !== 'object' || raw === null) return null;

  const value = raw as Partial<PuzzleState> & { rows?: unknown };
  const guesses = normalizeGuesses(value.guesses);
  const usedHints = Array.isArray(value.usedHints)
    ? value.usedHints.filter((hint): hint is string => typeof hint === 'string')
    : [];

  const normalized: PuzzleState = {
    status:
      value.status === 'unplayed' || value.status === 'in_progress' || value.status === 'solved' || value.status === 'failed'
        ? value.status
        : fallback.status,
    attemptsUsed: typeof value.attemptsUsed === 'number' ? value.attemptsUsed : guesses.length,
    maxAttempts: ROWS,
    solved: typeof value.solved === 'boolean' ? value.solved : false,
    currentPuzzleId: typeof value.currentPuzzleId === 'string' ? value.currentPuzzleId : undefined,
    guesses,
    hintUsed: typeof value.hintUsed === 'boolean' ? value.hintUsed : false,
    hintRevealedIndex: typeof value.hintRevealedIndex === 'number' ? value.hintRevealedIndex : undefined,
    wrongAttempts:
      typeof value.wrongAttempts === 'number' && value.wrongAttempts >= 0
        ? Math.floor(value.wrongAttempts)
        : Math.max(0, guesses.length - ((value.solved ?? false) ? 1 : 0)),
    weakHintStep: value.weakHintStep === 1 || value.weakHintStep === 2 ? value.weakHintStep : 0,
    rewardHintUsed: typeof value.rewardHintUsed === 'boolean' ? value.rewardHintUsed : false,
    usedHints,
  };

  const guessLength = normalized.guesses.length > 0 ? Array.from(normalized.guesses[0]).length : undefined;
  const hasInvalidGuessLength = !hasValidDynamicGuessLength(normalized.guesses);
  const hasInvalidAttempts = normalized.attemptsUsed !== normalized.guesses.length;
  const hasInvalidHintIndex =
    typeof normalized.hintRevealedIndex === 'number' &&
    (normalized.hintRevealedIndex < 0 || (typeof guessLength === 'number' && normalized.hintRevealedIndex >= guessLength));
  const hasInvalidWrongAttempts = normalized.wrongAttempts > normalized.guesses.length;
  if (hasInvalidGuessLength || hasInvalidAttempts || hasInvalidHintIndex || hasInvalidWrongAttempts) return null;

  if (normalized.status === 'unplayed' && normalized.guesses.length > 0) return null;

  if (value.rows !== undefined) {
    if (!hasValidRowsShape(value.rows)) return null;
    if (hasFilledFirstRow(value.rows)) return null;
  }

  return normalized;
}

export async function safeLoadState(
  storageKey: string,
  fallback: PuzzleState,
  validate: (raw: unknown, fallbackState: PuzzleState) => PuzzleState | null = validateSavedState
): Promise<PuzzleState> {
  const raw = await AsyncStorage.getItem(storageKey);

  if (!raw) {
    await AsyncStorage.setItem(storageKey, JSON.stringify(fallback));
    return fallback;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    const validated = validate(parsed, fallback);

    if (!validated) {
      await AsyncStorage.removeItem(storageKey);
      await AsyncStorage.setItem(storageKey, JSON.stringify(fallback));
      return fallback;
    }

    return validated;
  } catch {
    await AsyncStorage.removeItem(storageKey);
    await AsyncStorage.setItem(storageKey, JSON.stringify(fallback));
    return fallback;
  }
}
