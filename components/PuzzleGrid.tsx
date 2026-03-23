import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Tile } from '@/components/puzzle/Tile';
import { COLS, ROWS } from '@/types/puzzle';
import type { CellState, PuzzleRowState } from '@/types/puzzle';
import { toCompatJamo } from '@/utils/jamoDisplay';
import { useAppColors } from '@/utils/theme';

export interface PuzzleGridProps {
  rows: PuzzleRowState[];
  currentGuess: string;
  answerLength?: number;
  maxAttempts?: number;
  activeRowIndex: number;
  revealRowIndex?: number | null;
  revealTick?: number;
  invalidTick?: number;
  onRevealEnd?: () => void;
  shakeX?: Animated.AnimatedInterpolation<string | number>;
  gridHeight?: number;
  tileSize?: number;
  tileGap?: number;
}

const GRID_MAX_WIDTH = 360;
const DEFAULT_GRID_GAP = 4;
const MIN_TILE_SIZE = 14;
const MAX_TILE_SIZE = 56;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function PuzzleGrid({
  rows,
  currentGuess,
  answerLength = COLS,
  maxAttempts = ROWS,
  activeRowIndex,
  revealRowIndex,
  revealTick,
  invalidTick,
  onRevealEnd,
  shakeX,
  gridHeight,
  tileSize: fixedTileSize,
  tileGap: fixedTileGap,
}: PuzzleGridProps) {
  const colors = useAppColors();
  const [invalidFlash, setInvalidFlash] = useState(false);
  const [measuredWidth, setMeasuredWidth] = useState(0);

  useEffect(() => {
    if (!invalidTick) return;
    setInvalidFlash(true);
    const timer = setTimeout(() => setInvalidFlash(false), 500);
    return () => clearTimeout(timer);
  }, [invalidTick]);

  const rowsCount = maxAttempts;
  const colsCount = answerLength;

  const resolvedGap = fixedTileGap ?? DEFAULT_GRID_GAP;

  // ✅ grid container padding affects real rendered height,
  // so we must subtract it when computing tileSize from gridHeight.
  const containerPadding = Math.max(4, resolvedGap + 1);

  const rowGapTotal = resolvedGap * (rowsCount - 1);
  const colGapTotal = resolvedGap * Math.max(0, colsCount - 1);

  // If gridHeight is passed from the Play screen, treat it as the total container height available.
  // The content area is gridHeight - padding*2.
  const fallbackGridHeight = rowsCount * MAX_TILE_SIZE + rowGapTotal + containerPadding * 2;
  const effectiveGridHeight = gridHeight ?? fallbackGridHeight;

  const effectiveContentHeight = Math.max(
    MIN_TILE_SIZE * rowsCount + rowGapTotal, // minimum
    effectiveGridHeight - containerPadding * 2
  );

  const heightBasedSize = clamp(
    (effectiveContentHeight - rowGapTotal) / rowsCount,
    MIN_TILE_SIZE,
    MAX_TILE_SIZE
  );

  // Width constraint must use actual rendered width (not a fixed constant only).
  const effectiveGridWidth = measuredWidth > 0 ? Math.min(measuredWidth, GRID_MAX_WIDTH) : GRID_MAX_WIDTH;
  const contentWidth = Math.max(0, effectiveGridWidth - containerPadding * 2);
  const widthPerTile = colsCount > 0 ? Math.max(10, (contentWidth - colGapTotal) / colsCount) : MAX_TILE_SIZE;

  // Final tile size
  const preferredSize = fixedTileSize ?? heightBasedSize;
  const tileSize = clamp(Math.min(preferredSize, widthPerTile), MIN_TILE_SIZE, MAX_TILE_SIZE);

  const renderRows = Array.from({ length: rowsCount }, (_, rowIndex) => {
    if (rowIndex < rows.length) return rows[rowIndex];

    if (rowIndex === rows.length) {
      return {
        guess: currentGuess,
        submitted: false,
        cells: Array.from({ length: colsCount }, (_, i) => (i < currentGuess.length ? 'filled' : 'empty')),
      } as PuzzleRowState;
    }

    return {
      guess: '',
      submitted: false,
      cells: Array.from({ length: colsCount }, () => 'empty'),
    } as PuzzleRowState;
  });

  return (
    <View
      onLayout={(e) => {
        const nextWidth = e.nativeEvent.layout.width;
        if (nextWidth > 0 && Math.abs(nextWidth - measuredWidth) > 1) {
          setMeasuredWidth(nextWidth);
        }
      }}
      style={[
        styles.grid,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          gap: resolvedGap,
          padding: containerPadding,
        },
      ]}
    >
      {renderRows.map((row, rowIndex) => {
        const chars = Array.from(toCompatJamo(row.guess));
        const isShakingRow = rowIndex === activeRowIndex && !!shakeX;
        const rowKey = `row:${rowIndex}`;

        return (
          <Animated.View
            key={rowKey}
            style={[
              styles.row,
              { gap: resolvedGap },
              isShakingRow ? { transform: [{ translateX: shakeX! }] } : null,
            ]}
          >
            {Array.from({ length: colsCount }, (_, colIndex) => {
              let state = (row.cells[colIndex] ?? 'empty') as CellState;
              if (invalidFlash && rowIndex === activeRowIndex && !row.submitted && state === 'filled') {
                state = 'invalid';
              }
              const isRevealRow = rowIndex === revealRowIndex && row.submitted;
              const isLastRevealTile = isRevealRow && colIndex === colsCount - 1;
              const tileKey = `tile:${rowIndex}:${colIndex}`;

              return (
                <Tile
                  key={tileKey}
                  value={chars[colIndex] ?? ''}
                  state={state}
                  tileSize={tileSize}
                  delayMs={colIndex * 90}
                  revealKey={isRevealRow ? revealTick : undefined}
                  onFlipEnd={isLastRevealTile ? onRevealEnd : undefined}
                />
              );
            })}
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    width: '100%',
    maxWidth: GRID_MAX_WIDTH,
    alignSelf: 'center',
    borderWidth: 1,
    borderRadius: 12,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
});
