import type { CellState, PuzzleRowState } from '@/types/puzzle';
import { STR } from '@/utils/strings';

type ShareCell = Extract<CellState, 'correct' | 'present' | 'absent' | 'empty' | 'filled'>;
type ResolvedCell = Extract<CellState, 'correct' | 'present' | 'absent'>;

export interface BuildShareTextParams {
  categoryLabel: string;
  dailyKey?: string;
  rows: PuzzleRowState[];
  attempts: number;
  solved: boolean;
  hintUsed: boolean;
  maxAttempts?: number;
}

const CELL_SYMBOL: Record<ShareCell, string> = {
  correct: '\uD83D\uDFE9',
  present: '\uD83D\uDFE8',
  absent: '\u2B1B',
  empty: '\u2B1B',
  filled: '\u2B1B',
};

function formatSeoulDate(dailyKey?: string): string {
  if (dailyKey && /^\d{8}$/.test(dailyKey)) {
    return `${dailyKey.slice(0, 4)}-${dailyKey.slice(4, 6)}-${dailyKey.slice(6, 8)}`;
  }

  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function normalizeKo(text: string): string {
  return text.normalize('NFC');
}

function isResolvedCell(cell: CellState): cell is ResolvedCell {
  return cell === 'correct' || cell === 'present' || cell === 'absent';
}

function isResolvedRow(row: PuzzleRowState): boolean {
  return row.submitted && row.cells.length > 0 && row.cells.every(isResolvedCell);
}

function getCellSymbol(cell: CellState): string {
  switch (cell) {
    case 'correct':
    case 'present':
    case 'absent':
    case 'empty':
    case 'filled':
      return CELL_SYMBOL[cell];
    case 'invalid':
    default:
      return '\u2B1B';
  }
}

export function buildShareText(params: BuildShareTextParams): string {
  const maxAttempts = params.maxAttempts ?? 6;
  const date = formatSeoulDate(params.dailyKey);
  const resultLine = params.solved ? `${Math.min(params.attempts, maxAttempts)}/${maxAttempts}` : `X/${maxAttempts}`;

  const gridLines = params.rows
    .filter(isResolvedRow)
    .slice(0, maxAttempts)
    .map((row) => row.cells.map((cell) => getCellSymbol(cell)).join(''));

  const lines = [
    STR.share.title(params.categoryLabel, date),
    resultLine,
    ...gridLines,
  ];

  if (params.hintUsed) {
    lines.push(STR.share.hintUsed);
  }

  lines.push(STR.share.hashtag);

  return normalizeKo(lines.join('\n'));
}
