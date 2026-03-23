import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

interface IntroModalProps {
  visible: boolean;
  title: string;
  text: string;
  onClose: () => void;
  onHideForever: () => void;
}

export function IntroModal({ visible, title, text, onClose, onHideForever }: IntroModalProps) {
  const colors = useAppColors();

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
          <AppText style={[styles.title, { color: colors.text }]}>{title}</AppText>
          <AppText style={[styles.body, { color: colors.muted }]}>{text}</AppText>

          <View style={styles.actions}>
            <Pressable style={[styles.closeBtn, { borderColor: colors.border, backgroundColor: colors.bg }]} onPress={onClose}>
              <AppText style={[styles.closeText, { color: colors.text }]}>{STR.categoryIntroBanner.close}</AppText>
            </Pressable>
            <Pressable style={[styles.hideBtn, { backgroundColor: colors.primary }]} onPress={onHideForever}>
              <AppText style={[styles.hideText, { color: colors.bg }]}>{STR.categoryIntroBanner.hideForever}</AppText>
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
    backgroundColor: 'rgba(2, 6, 23, 0.6)',
  },
  sheet: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  body: {
    lineHeight: 22,
    fontWeight: '600',
  },
  actions: {
    marginTop: 4,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  closeBtn: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  closeText: {
    fontWeight: '700',
    fontSize: 12,
  },
  hideBtn: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  hideText: {
    fontWeight: '700',
    fontSize: 12,
  },
});
