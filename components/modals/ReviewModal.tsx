import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

interface ReviewModalProps {
  visible: boolean;
  onClose: () => void;
  onNeverAskAgain: () => void;
  onReview: () => void;
}

export function ReviewModal({ visible, onClose, onNeverAskAgain, onReview }: ReviewModalProps) {
  const colors = useAppColors();

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: 'rgba(2, 6, 23, 0.6)' }]} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
          <AppText style={[styles.title, { color: colors.text }]}>{STR.reviewModal.title}</AppText>
          <AppText style={[styles.body, { color: colors.muted }]}>{STR.reviewModal.body}</AppText>

          <Pressable style={[styles.primaryBtn, { backgroundColor: colors.text }]} onPress={onReview}>
            <AppText style={[styles.primaryText, { color: colors.bg }]}>{STR.reviewModal.review}</AppText>
          </Pressable>

          <View style={styles.actionsRow}>
            <Pressable style={[styles.secondaryBtn, { borderColor: colors.border, backgroundColor: colors.bg }]} onPress={onClose}>
              <AppText style={[styles.secondaryText, { color: colors.text }]}>{STR.reviewModal.skip}</AppText>
            </Pressable>
            <Pressable style={[styles.secondaryBtn, { borderColor: colors.border, backgroundColor: colors.bg }]} onPress={onNeverAskAgain}>
              <AppText style={[styles.secondaryText, { color: colors.text }]}>{STR.reviewModal.neverAsk}</AppText>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  sheet: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  body: {
    lineHeight: 20,
  },
  primaryBtn: {
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 12,
  },
  primaryText: {
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    paddingVertical: 10,
  },
  secondaryText: {
    fontWeight: '700',
    fontSize: 13,
  },
});
