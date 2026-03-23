import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IS_EN_APP } from '@/lib/appLocale';
import type { AchievementDefinition } from '@/lib/achievements/definitions';
import { useAppColors } from '@/utils/theme';

interface AchievementUnlockedModalProps {
  visible: boolean;
  achievement: AchievementDefinition | null;
  onClose: () => void;
  autoCloseMs?: number;
}

export function AchievementUnlockedModal({
  visible,
  achievement,
  onClose,
  autoCloseMs = 1500,
}: AchievementUnlockedModalProps) {
  const colors = useAppColors();

  useEffect(() => {
    if (!visible || !achievement) return;
    const timer = setTimeout(() => onClose(), autoCloseMs);
    return () => clearTimeout(timer);
  }, [achievement, autoCloseMs, onClose, visible]);

  if (!achievement) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.icon, { backgroundColor: colors.bg, borderColor: colors.border }]}>
            <AppText style={{ color: colors.text }}>T</AppText>
          </View>
          <AppText style={[styles.badge, { color: colors.muted }]}>
            {IS_EN_APP ? 'ACHIEVEMENT UNLOCKED' : '업적 달성'}
          </AppText>
          <AppText style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {achievement.title}
          </AppText>
          <AppText style={[styles.description, { color: colors.muted }]}>{achievement.description}</AppText>
          <Pressable onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.bg, borderColor: colors.border }]}>
            <AppText style={[styles.closeText, { color: colors.text }]}>{IS_EN_APP ? 'OK' : '확인'}</AppText>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(2, 6, 23, 0.6)',
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 6,
    maxWidth: 360,
    width: '100%',
    alignSelf: 'center',
  },
  icon: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
  },
  closeBtn: {
    marginTop: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  closeText: {
    fontWeight: '800',
  },
});
