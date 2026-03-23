import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { usePuzzleTheme } from '@/lib/theme/puzzleTheme';
import type { CellState } from '@/types/puzzle';
import { toCompatJamo } from '@/utils/jamoDisplay';

export interface TileProps {
  value: string;
  state: CellState;
  tileSize?: number;
  delayMs?: number;
  revealKey?: number;
  onFlipEnd?: () => void;
}

function resolveTileBackground(state: CellState, theme: ReturnType<typeof usePuzzleTheme>): string {
  switch (state) {
    case 'correct':
      return theme.tile.correctBg;
    case 'present':
      return theme.tile.presentBg;
    case 'absent':
      return theme.tile.absentBg;
    case 'invalid':
      return theme.scheme === 'dark' ? '#7f1d1d' : '#fecaca';
    case 'filled':
      return theme.tile.frontFilledBg;
    default:
      return theme.tile.frontEmptyBg;
  }
}

function resolveFrontBackground(state: CellState, theme: ReturnType<typeof usePuzzleTheme>): string {
  if (state === 'correct' || state === 'present' || state === 'absent') return resolveTileBackground(state, theme);
  return resolveTileBackground(state, theme);
}

function resolveTileTextColor(state: CellState, theme: ReturnType<typeof usePuzzleTheme>): string {
  if (state === 'invalid') return theme.scheme === 'dark' ? '#fee2e2' : '#991b1b';
  return state === 'correct' || state === 'present' || state === 'absent' ? '#ffffff' : theme.tile.frontText;
}

function resolveTileBorderColor(state: CellState, theme: ReturnType<typeof usePuzzleTheme>): string {
  if (state === 'correct' || state === 'present' || state === 'absent') {
    return resolveTileBackground(state, theme);
  }
  return theme.tile.border;
}

export const Tile = memo(function Tile({ value, state, tileSize = 48, delayMs = 0, revealKey, onFlipEnd }: TileProps) {
  const theme = usePuzzleTheme();
  const previousValueRef = useRef(value);
  const lastRevealKeyRef = useRef<number | undefined>(revealKey);
  const popScale = useRef(new Animated.Value(1)).current;
  const flipProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const prev = previousValueRef.current;
    const next = value;
    previousValueRef.current = next;

    if (prev === '' && next !== '') {
      popScale.stopAnimation();
      popScale.setValue(1);
      Animated.sequence([
        Animated.timing(popScale, {
          toValue: 1.12,
          duration: 85,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(popScale, {
          toValue: 1,
          duration: 85,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [value, popScale]);

  useEffect(() => {
    const canFlip = state === 'correct' || state === 'present' || state === 'absent';
    if (!canFlip) return;
    if (revealKey == null || lastRevealKeyRef.current === revealKey) return;
    lastRevealKeyRef.current = revealKey;

    flipProgress.stopAnimation();
    flipProgress.setValue(0);

    Animated.sequence([
      Animated.delay(delayMs),
      Animated.timing(flipProgress, {
        toValue: 1,
        duration: 500,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) onFlipEnd?.();
    });
  }, [delayMs, flipProgress, onFlipEnd, revealKey, state]);

  const textSize = Math.max(14, Math.min(21, Math.floor(tileSize * 0.44)));
  const borderRadius = Math.max(8, Math.round(tileSize * 0.2));
  const rotateY = flipProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const textOpacity = flipProgress.interpolate({
    inputRange: [0, 0.45, 0.55, 1],
    outputRange: [1, 0, 0, 1],
  });

  const frontBg = resolveFrontBackground(state, theme);
  const backBg = resolveTileBackground(state, theme);
  const textColor = resolveTileTextColor(state, theme);
  const compatValue = toCompatJamo(value);

  return (
    <View
      style={[
        styles.container,
        {
          width: tileSize,
          height: tileSize,
          borderRadius,
          borderColor: resolveTileBorderColor(state, theme),
        },
      ]}>
      <Animated.View
        style={[
          styles.flipCard,
          {
            transform: [{ scale: popScale }, { perspective: 900 }, { rotateY }],
          },
        ]}>
        <View style={[styles.face, styles.frontFace, { backgroundColor: frontBg }]} />
        <View style={[styles.face, styles.backFace, { backgroundColor: backBg }]} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.textOverlay, { opacity: textOpacity }]}>
        <AppText style={[styles.text, { color: textColor, fontSize: textSize }]}>{compatValue}</AppText>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  flipCard: {
    flex: 1,
  },
  face: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backfaceVisibility: 'hidden',
  },
  frontFace: {
    transform: [{ rotateY: '0deg' }],
  },
  backFace: {
    transform: [{ rotateY: '180deg' }],
  },
  textOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontFamily: 'NotoSansKR',
    fontWeight: '800',
  },
});
