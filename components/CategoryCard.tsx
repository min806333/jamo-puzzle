import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IS_EN_APP } from '@/lib/appLocale';
import type { CardStatus, DailyPuzzleCardState } from '@/types/puzzle';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

export interface CategoryCardProps {
  state: DailyPuzzleCardState;
  onPress: (category: DailyPuzzleCardState['category']) => void;
}

const BADGE_TEXT: Record<CardStatus, string> = {
  available: STR.categoryCard.badge.available,
  in_progress: STR.categoryCard.badge.in_progress,
  completed: STR.categoryCard.badge.completed,
  failed: STR.categoryCard.badge.failed,
  locked: STR.categoryCard.badge.locked,
};

const CATEGORY_ACCENT = {
  basic: '#3b82f6',
  trivia: '#14b8a6',
  initial: '#f59e0b',
  hard: '#64748b',
  idiom: '#8b5cf6',
} as const;

export function CategoryCard({ state, onPress }: CategoryCardProps) {
  const accent = CATEGORY_ACCENT[state.category];
  const colors = useAppColors();
  const completionText = STR.categoryCard.progress(state.solvedQuestions, state.totalQuestions);
  const doneLabel = IS_EN_APP ? 'Done' : '완료';

  return (
    <Pressable
      disabled={state.status === 'locked'}
      onPress={() => onPress(state.category)}
      style={({ pressed }) => [
        styles.card,
        { borderLeftColor: accent, borderLeftWidth: 4, borderColor: colors.border, backgroundColor: colors.surface },
        state.status === 'completed' && { borderColor: colors.primary },
        state.status === 'failed' && { borderColor: colors.muted },
        state.status === 'locked' && styles.lockedCard,
        pressed && state.status !== 'locked' && styles.pressed,
      ]}>
      <View style={styles.headerRow}>
        <AppText style={[styles.title, { color: colors.text }]}>{state.title}</AppText>
        <View style={[styles.badge, { backgroundColor: colors.border }]}>
          <AppText style={[styles.badgeText, { color: colors.text }]}>{BADGE_TEXT[state.status]}</AppText>
        </View>
      </View>

      <AppText style={[styles.subtitle, { color: colors.muted }]}>{state.subtitle}</AppText>
      <View style={styles.progressRow}>
        <AppText style={[styles.progress, { color: colors.text }]}>{completionText}</AppText>
        {state.solved ? (
          <View style={[styles.doneChip, { backgroundColor: colors.primary }]}>
            <AppText style={[styles.doneChipText, { color: colors.bg }]}>{doneLabel}</AppText>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  lockedCard: {
    opacity: 0.55,
  },
  pressed: {
    transform: [{ scale: 0.99 }],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {},
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  progress: {
    fontWeight: '700',
  },
  doneChip: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  doneChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  badge: {
    borderRadius: 999,
    minHeight: 28,
    paddingHorizontal: 10,
    paddingVertical: 5,
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
  },
});
