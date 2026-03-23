import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IS_EN_APP } from '@/lib/appLocale';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

interface PuzzleResultModalProps {
  visible: boolean;
  solved: boolean;
  answerWord: string;
  subtitle?: string;
  categoryCompleted?: boolean;
  actionLoading?: boolean;
  onQuit: () => void;
  onNext: () => void;
}

export function PuzzleResultModal({
  visible,
  solved,
  answerWord,
  subtitle,
  categoryCompleted = false,
  actionLoading = false,
  onQuit,
  onNext,
}: PuzzleResultModalProps) {
  const colors = useAppColors();

  const title = solved ? STR.play.solved : IS_EN_APP ? 'Not quite.' : '아쉽네요';
  const subcopy = subtitle ?? (solved ? (IS_EN_APP ? 'Ready for the next puzzle?' : '다음 문제에 도전할까요?') : STR.play.failedWithWord(answerWord));
  const completedLabel = IS_EN_APP ? 'Category Complete!' : '카테고리 완료!';
  const quitLabel = IS_EN_APP ? 'Quit' : '그만하기';
  const nextLabel = IS_EN_APP ? 'Next Puzzle' : '다음 문제';

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={() => undefined}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {categoryCompleted ? (
            <View style={[styles.completeChip, { backgroundColor: colors.primary }]}>
              <AppText style={[styles.completeChipText, { color: colors.bg }]}>{completedLabel}</AppText>
            </View>
          ) : null}

          <AppText style={[styles.title, { color: colors.text }]}>{title}</AppText>
          <AppText style={[styles.subcopy, { color: colors.muted }]}>{subcopy}</AppText>

          <View style={styles.actions}>
            <Pressable
              disabled={actionLoading}
              style={[styles.button, styles.secondaryButton, { borderColor: colors.border, backgroundColor: colors.surface }]}
              onPress={onQuit}>
              <AppText style={[styles.buttonText, { color: colors.text }]}>{quitLabel}</AppText>
            </Pressable>
            <Pressable disabled={actionLoading} style={[styles.button, { backgroundColor: colors.text }]} onPress={onNext}>
              <AppText style={[styles.buttonText, { color: colors.bg }]}>{nextLabel}</AppText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    gap: 8,
  },
  completeChip: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 2,
  },
  completeChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
  },
  subcopy: {
    fontSize: 14,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  button: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  secondaryButton: {
    borderWidth: 1,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
